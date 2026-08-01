<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Str;

class ProductDetailContentService
{
    /**
     * Chuẩn hóa dữ liệu chi tiết sản phẩm theo ngôn ngữ hiện tại.
     *
     * Ưu tiên các cột riêng trong database. Nếu dữ liệu cũ vẫn đang lưu chung
     * trong description/description_en, service sẽ tách nội dung theo tiêu đề
     * Thành phần và Hướng dẫn sử dụng để giao diện không dùng dữ liệu viết cứng.
     */
    public function forProduct(Product $product, string $locale = 'vi'): array
    {
        $isEnglish = Str::startsWith(Str::lower($locale), 'en');

        $sourceDescription = $isEnglish
            ? $this->firstNotBlank(
                $product->getAttribute('description_en'),
                $product->getAttribute('description')
            )
            : $this->firstNotBlank(
                $product->getAttribute('description'),
                $product->getAttribute('description_en')
            );

        $parsed = $this->parseRawContent((string) $sourceDescription);

        $shortDescription = $isEnglish
            ? $this->firstNotBlank(
                $product->getAttribute('short_description_en'),
                $product->getAttribute('short_description'),
                $parsed['short_description']
            )
            : $this->firstNotBlank(
                $product->getAttribute('short_description'),
                $product->getAttribute('short_description_en'),
                $parsed['short_description']
            );

        $ingredients = $isEnglish
            ? $this->firstNotBlank(
                $product->getAttribute('ingredients_en'),
                $product->getAttribute('ingredients'),
                $parsed['ingredients']
            )
            : $this->firstNotBlank(
                $product->getAttribute('ingredients'),
                $product->getAttribute('ingredients_en'),
                $parsed['ingredients']
            );

        $usage = $isEnglish
            ? $this->firstNotBlank(
                $product->getAttribute('usage_en'),
                $product->getAttribute('usage'),
                $parsed['usage']
            )
            : $this->firstNotBlank(
                $product->getAttribute('usage'),
                $product->getAttribute('usage_en'),
                $parsed['usage']
            );

        $description = $parsed['description'];

        if (
            $this->nullableString($description) === null
            && $this->nullableString($parsed['ingredients']) === null
            && $this->nullableString($parsed['usage']) === null
        ) {
            $description = $sourceDescription;
        }

        return [
            'short_description' => $this->nullableString($shortDescription),
            'description' => $this->nullableString($description),
            'ingredients' => $this->nullableString($ingredients),
            'usage' => $this->nullableString($usage),
        ];
    }

    /**
     * Tách nội dung cũ đang được lưu chung trong một cột text.
     */
    public function parseRawContent(?string $content): array
    {
        $text = $this->toPlainText((string) $content);

        if ($text === '') {
            return [
                'short_description' => null,
                'description' => null,
                'ingredients' => null,
                'usage' => null,
            ];
        }

        $sections = [
            'description' => [],
            'ingredients' => [],
            'usage' => [],
        ];

        $currentSection = 'description';
        $lines = preg_split('/\R/u', $text) ?: [];

        foreach ($lines as $line) {
            $line = trim((string) $line);

            if ($line === '') {
                $this->appendBlankLine($sections[$currentSection]);
                continue;
            }

            $heading = $this->detectSectionHeading($line);

            if ($heading !== null) {
                $currentSection = $heading['section'];

                if ($heading['remaining'] !== '') {
                    $sections[$currentSection][] = $heading['remaining'];
                }

                continue;
            }

            $sections[$currentSection][] = $line;
        }

        $description = $this->cleanSection($sections['description']);
        $ingredients = $this->cleanSection($sections['ingredients']);
        $usage = $this->cleanSection($sections['usage']);

        return [
            'short_description' => $this->makeShortDescription($description),
            'description' => $this->nullableString($description),
            'ingredients' => $this->nullableString($ingredients),
            'usage' => $this->nullableString($usage),
        ];
    }

    private function detectSectionHeading(string $line): ?array
    {
        $line = preg_replace('/^[\-–—+•●▪◦]+\s*/u', '', trim($line)) ?? trim($line);

        [$candidate, $remaining] = $this->splitHeadingAndContent($line);
        $normalized = Str::lower(Str::squish($candidate));

        $ingredientsPatterns = [
            '/^thành\s*phần(?:\s+chính)?(?:\s+(?:(?:của|trong)\s+)?[^:]+)?$/iu',
            '/^ingredients?(?:\s+(?:(?:of|in)\s+)?[^:]+)?$/iu',
        ];

        $usagePatterns = [
            '/^hướng\s*dẫn\s*sử\s*dụng(?:\s+.*)?$/iu',
            '/^cách\s*sử\s*dụng(?:\s+.*)?$/iu',
            '/^cách\s*dùng(?:\s+.*)?$/iu',
            '/^instructions?\s+for\s+use(?:\s+.*)?$/iu',
            '/^how\s+to\s+use(?:\s+.*)?$/iu',
            '/^usage(?:\s+.*)?$/iu',
        ];

        $descriptionPatterns = [
            '/^mô\s*tả(?:\s+sản\s+phẩm)?(?:\s+.*)?$/iu',
            '/^công\s*dụng(?:\s+chính)?(?:\s+(?:của)\b.*)?$/iu',
            '/^ưu\s*thế\s*nổi\s*bật(?:\s+(?:của)\b.*)?$/iu',
            '/^product\s+description(?:\s+.*)?$/iu',
            '/^benefits?(?:\s+.*)?$/iu',
            '/^uses?(?:\s+.*)?$/iu',
        ];

        foreach ($ingredientsPatterns as $pattern) {
            if (preg_match($pattern, $normalized) === 1) {
                return ['section' => 'ingredients', 'remaining' => $remaining];
            }
        }

        foreach ($usagePatterns as $pattern) {
            if (preg_match($pattern, $normalized) === 1) {
                return ['section' => 'usage', 'remaining' => $remaining];
            }
        }

        foreach ($descriptionPatterns as $pattern) {
            if (preg_match($pattern, $normalized) === 1) {
                return ['section' => 'description', 'remaining' => $remaining];
            }
        }

        return null;
    }

    private function splitHeadingAndContent(string $line): array
    {
        $position = strpos($line, ':');

        if ($position === false) {
            return [$line, ''];
        }

        $candidate = trim(substr($line, 0, $position));
        $remaining = trim(substr($line, $position + 1));

        return [$candidate, $remaining];
    }

    private function toPlainText(string $content): string
    {
        if (trim($content) === '') {
            return '';
        }

        $content = str_replace(["\r\n", "\r"], "\n", $content);
        $content = preg_replace('/<\s*br\s*\/?\s*>/iu', "\n", $content) ?? $content;
        $content = preg_replace(
            '/<\/(?:p|div|li|ul|ol|h[1-6]|section|article)>/iu',
            "\n",
            $content
        ) ?? $content;

        $content = html_entity_decode(
            strip_tags($content),
            ENT_QUOTES | ENT_HTML5,
            'UTF-8'
        );

        $content = str_replace("\u{00A0}", ' ', $content);
        $content = preg_replace('/[ \t]+/u', ' ', $content) ?? $content;
        $content = preg_replace('/\n[ \t]+/u', "\n", $content) ?? $content;
        $content = preg_replace('/\n{3,}/u', "\n\n", $content) ?? $content;

        return trim($content);
    }

    private function cleanSection(array $lines): string
    {
        while ($lines !== [] && trim((string) $lines[0]) === '') {
            array_shift($lines);
        }

        while ($lines !== [] && trim((string) $lines[array_key_last($lines)]) === '') {
            array_pop($lines);
        }

        $cleaned = [];
        $previousBlank = false;

        foreach ($lines as $line) {
            $line = trim((string) $line);
            $isBlank = $line === '';

            if ($isBlank && $previousBlank) {
                continue;
            }

            $cleaned[] = $line;
            $previousBlank = $isBlank;
        }

        return trim(implode("\n", $cleaned));
    }

    private function makeShortDescription(string $description): ?string
    {
        if (trim($description) === '') {
            return null;
        }

        $paragraphs = preg_split('/\n\s*\n/u', $description) ?: [];

        foreach ($paragraphs as $paragraph) {
            $paragraph = trim(preg_replace('/\s+/u', ' ', $paragraph) ?? $paragraph);

            if ($paragraph === '') {
                continue;
            }

            if (preg_match('/^[\-–—+•●▪◦°]/u', $paragraph) === 1) {
                continue;
            }

            return Str::limit($paragraph, 320, '…');
        }

        return Str::limit(
            trim(preg_replace('/\s+/u', ' ', $description) ?? $description),
            320,
            '…'
        );
    }

    private function appendBlankLine(array &$lines): void
    {
        if ($lines === [] || end($lines) !== '') {
            $lines[] = '';
        }
    }

    private function firstNotBlank(mixed ...$values): ?string
    {
        foreach ($values as $value) {
            if (!is_string($value) && !is_numeric($value)) {
                continue;
            }

            $value = trim((string) $value);

            if ($value !== '') {
                return $value;
            }
        }

        return null;
    }

    private function nullableString(mixed $value): ?string
    {
        if (!is_string($value) && !is_numeric($value)) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
