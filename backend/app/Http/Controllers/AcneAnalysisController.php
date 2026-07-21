<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AcneAnalysisController extends Controller
{
    private const ZONE_ORDER = [
        'tran',
        'mui',
        'ma_trai',
        'cam',
        'ma_phai',
    ];


    public function health(): JsonResponse
    {
        $aiUrl = rtrim(
            (string) (
                config('services.acne_ai.url')
                ?: 'http://127.0.0.1:8001'
            ),
            '/'
        );

        try {
            $response = Http::connectTimeout(5)
                ->timeout(15)
                ->acceptJson()
                ->get($aiUrl . '/health');

            return response()->json([
                'success' => $response->successful(),
                'ai_url' => $aiUrl,
                'ai_status' => $response->status(),
                'ai_response' => (
                    $response->json()
                    ?? $response->body()
                ),
            ], $response->successful() ? 200 : 502);
        } catch (\Throwable $error) {
            Log::error(
                'Cannot connect to acne AI health endpoint',
                [
                    'ai_url' => $aiUrl,
                    'message' => $error->getMessage(),
                ]
            );

            return response()->json([
                'success' => false,
                'code' => 'AI_CONNECTION_ERROR',
                'message' => (
                    'Laravel không kết nối được '
                    . 'dịch vụ AI kiểm tra da.'
                ),
                'ai_url' => $aiUrl,
                'error' => $error->getMessage(),
            ], 503);
        }
    }

    public function analyze(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'images' => [
                'required',
                'array',
                'size:5',
            ],
            'images.tran' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:10240',
            ],
            'images.mui' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:10240',
            ],
            'images.ma_trai' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:10240',
            ],
            'images.cam' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:10240',
            ],
            'images.ma_phai' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:10240',
            ],
            'skin_type' => [
                'required',
                'in:oily,dry,combo,normal,sensitive',
            ],
            'conf' => [
                'nullable',
                'numeric',
                'between:0,1',
            ],
            'imgsz' => [
                'nullable',
                'integer',
                'between:320,2048',
            ],
        ]);

        $streams = [];

        try {
            $aiUrl = rtrim(
                (string) (
                    config('services.acne_ai.url')
                    ?: 'http://127.0.0.1:8001'
                ),
                '/'
            );

            $pendingRequest = Http::connectTimeout(10)
                ->timeout(300)
                ->acceptJson();

            foreach (self::ZONE_ORDER as $zoneCode) {
                $uploadedFile = $request->file(
                    "images.{$zoneCode}"
                );

                if (
                    !$uploadedFile
                    || !$uploadedFile->isValid()
                ) {
                    return response()->json([
                        'success' => false,
                        'message' => (
                            "Ảnh vùng {$zoneCode} "
                            . 'không hợp lệ.'
                        ),
                    ], 422);
                }

                $stream = fopen(
                    $uploadedFile->getRealPath(),
                    'r'
                );

                if ($stream === false) {
                    return response()->json([
                        'success' => false,
                        'message' => (
                            "Không thể đọc ảnh vùng "
                            . "{$zoneCode}."
                        ),
                    ], 422);
                }

                $streams[] = $stream;

                $pendingRequest = $pendingRequest->attach(
                    'files',
                    $stream,
                    $zoneCode . '_'
                        . $uploadedFile
                            ->getClientOriginalName(),
                    [
                        'Content-Type' => (
                            $uploadedFile->getMimeType()
                            ?: 'application/octet-stream'
                        ),
                    ]
                );
            }

            $response = $pendingRequest->post(
                $aiUrl . '/analyze-multiple',
                [
                    'zones' => json_encode(
                        self::ZONE_ORDER,
                        JSON_UNESCAPED_UNICODE
                    ),
                    'conf' => $validated['conf'] ?? 0.25,
                    'imgsz' => $validated['imgsz'] ?? 960,
                    'save_image' => 'true',
                ]
            );

            if ($response->failed()) {
                Log::error(
                    'Acne AI multi-image service error',
                    [
                        'status' => $response->status(),
                        'body' => $response->body(),
                    ]
                );

                return response()->json([
                    'success' => false,
                    'message' => (
                        'Dịch vụ AI không thể phân tích '
                        . 'đủ năm ảnh.'
                    ),
                    'ai_error' => (
                        $response->json('detail')
                        ?? $response->body()
                    ),
                ], (
                    $response->status() >= 400
                    && $response->status() < 500
                ) ? $response->status() : 502);
            }

            $payload = $response->json();

            $overall = data_get(
                $payload,
                'data.overall',
                []
            );

            $zoneResults = data_get(
                $payload,
                'data.zones',
                []
            );

            $recommendations = [];
            $recommendationWarning = null;

            try {
                $recommendations = (
                    $this->recommendProducts(
                        $overall,
                        $validated['skin_type'],
                        12
                    )
                );
            } catch (\Throwable $recommendationError) {
                $recommendationWarning = (
                    'Phân tích AI thành công nhưng '
                    . 'chưa thể tải sản phẩm gợi ý.'
                );

                Log::error(
                    'Acne product recommendation failed',
                    [
                        'message' => (
                            $recommendationError
                                ->getMessage()
                        ),
                        'trace' => (
                            $recommendationError
                                ->getTraceAsString()
                        ),
                    ]
                );
            }

            $analysisId = $this->saveAnalysis(
                $request,
                $validated['skin_type'],
                $overall,
                $zoneResults,
                $recommendations
            );

            return response()->json([
                'success' => true,
                'message' => (
                    'Phân tích tổng thể năm vùng da '
                    . 'thành công.'
                ),
                'data' => [
                    'analysis_id' => $analysisId,
                    'skin_type' => (
                        $validated['skin_type']
                    ),
                    'analysis' => $overall,
                    'zones' => $zoneResults,
                    'recommendations' => (
                        $recommendations
                    ),
                    'recommendation_warning' => (
                        $recommendationWarning
                    ),
                ],
            ]);
        } catch (\Throwable $error) {
            Log::error(
                'Cannot complete multi-image acne analysis',
                [
                    'message' => $error->getMessage(),
                    'trace' => $error->getTraceAsString(),
                ]
            );

            return response()->json([
                'success' => false,
                'message' => (
                    'Không thể hoàn tất phân tích. '
                    . 'Hãy kiểm tra FastAPI, Laravel '
                    . 'và kết nối database.'
                ),
                'code' => 'SKIN_ANALYSIS_SERVER_ERROR',
                'error' => $error->getMessage(),
            ], 503);
        } finally {
            foreach ($streams as $stream) {
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }
        }
    }

    private function recommendProducts(
        array $analysis,
        string $skinType,
        int $limit = 12
    ): array {
        if (
            !Schema::hasTable('products')
            || !Schema::hasTable('categories')
        ) {
            return [];
        }

        foreach (
            ['id', 'category_id', 'name', 'price']
            as $column
        ) {
            if (
                !Schema::hasColumn(
                    'products',
                    $column
                )
            ) {
                throw new \RuntimeException(
                    "Bảng products thiếu cột: {$column}"
                );
            }
        }

        foreach (['id', 'name'] as $column) {
            if (
                !Schema::hasColumn(
                    'categories',
                    $column
                )
            ) {
                throw new \RuntimeException(
                    "Bảng categories thiếu cột: {$column}"
                );
            }
        }

        $query = DB::table('products as p')
            ->join(
                'categories as c',
                'c.id',
                '=',
                'p.category_id'
            );

        $hasImages = (
            Schema::hasTable('product_images')
            && Schema::hasColumn(
                'product_images',
                'product_id'
            )
            && Schema::hasColumn(
                'product_images',
                'image_url'
            )
        );

        if ($hasImages) {
            $imageExpression = Schema::hasColumn(
                'product_images',
                'is_main'
            )
                ? (
                    'COALESCE('
                    . 'MAX(CASE WHEN is_main = 1 '
                    . 'THEN image_url END), '
                    . 'MAX(image_url)'
                    . ') AS image_url'
                )
                : 'MAX(image_url) AS image_url';

            $imageSubquery = DB::table(
                'product_images'
            )
                ->select([
                    'product_id',
                    DB::raw($imageExpression),
                ])
                ->groupBy('product_id');

            $query->leftJoinSub(
                $imageSubquery,
                'pi',
                'pi.product_id',
                '=',
                'p.id'
            );
        }

        $hasPromotions = (
            Schema::hasTable('promotion_products')
            && Schema::hasTable('promotions')
            && Schema::hasColumn(
                'promotion_products',
                'product_id'
            )
            && Schema::hasColumn(
                'promotion_products',
                'promotion_id'
            )
            && Schema::hasColumn(
                'promotions',
                'id'
            )
            && Schema::hasColumn(
                'promotions',
                'discount_value'
            )
            && Schema::hasColumn(
                'promotions',
                'start_date'
            )
            && Schema::hasColumn(
                'promotions',
                'end_date'
            )
        );

        if ($hasPromotions) {
            $promotionSubquery = DB::table(
                'promotion_products as pp'
            )
                ->join(
                    'promotions as pr',
                    'pr.id',
                    '=',
                    'pp.promotion_id'
                )
                ->where(
                    'pr.start_date',
                    '<=',
                    now()
                )
                ->where(
                    'pr.end_date',
                    '>=',
                    now()
                )
                ->select([
                    'pp.product_id',
                    DB::raw(
                        'MAX(pr.discount_value) '
                        . 'AS discount_value'
                    ),
                ])
                ->groupBy('pp.product_id');

            $query->leftJoinSub(
                $promotionSubquery,
                'promo',
                'promo.product_id',
                '=',
                'p.id'
            );
        }

        if (
            Schema::hasColumn(
                'products',
                'is_active'
            )
        ) {
            $query->where('p.is_active', 1);
        }

        if (
            Schema::hasColumn(
                'products',
                'stock_count'
            )
        ) {
            $query->where('p.stock_count', '>', 0);
        }

        if (
            Schema::hasColumn(
                'categories',
                'status'
            )
        ) {
            $query->where('c.status', 'active');
        }

        $categoryIds = (
            $this->resolveSkincareCategoryIds()
        );

        if ($categoryIds) {
            $query->whereIn(
                'p.category_id',
                $categoryIds
            );
        }

        $selects = [
            'p.id',
            'p.category_id',
            'p.name',
            'p.price',
            'c.name as category_name',

            Schema::hasColumn(
                'products',
                'name_en'
            )
                ? 'p.name_en'
                : DB::raw('NULL AS name_en'),

            Schema::hasColumn(
                'products',
                'sold_count'
            )
                ? 'p.sold_count'
                : DB::raw('0 AS sold_count'),

            Schema::hasColumn(
                'products',
                'stock_count'
            )
                ? 'p.stock_count'
                : DB::raw('0 AS stock_count'),

            Schema::hasColumn(
                'products',
                'description'
            )
                ? 'p.description'
                : DB::raw('NULL AS description'),

            Schema::hasColumn(
                'products',
                'description_en'
            )
                ? 'p.description_en'
                : DB::raw(
                    'NULL AS description_en'
                ),

            Schema::hasColumn(
                'categories',
                'name_en'
            )
                ? 'c.name_en as category_name_en'
                : DB::raw(
                    'NULL AS category_name_en'
                ),

            $hasImages
                ? 'pi.image_url'
                : DB::raw('NULL AS image_url'),

            $hasPromotions
                ? DB::raw(
                    'COALESCE('
                    . 'promo.discount_value, 0'
                    . ') AS discount_value'
                )
                : DB::raw(
                    '0 AS discount_value'
                ),
        ];

        $products = $query
            ->select($selects)
            ->get();

        return $products
            ->map(
                fn ($product) => $this->scoreProduct(
                    $product,
                    $analysis,
                    $skinType
                )
            )
            ->filter(
                fn (array $item) => (
                    $item['score'] > 0
                )
            )
            ->sort(function (
                array $left,
                array $right
            ) {
                if (
                    $left['score']
                    === $right['score']
                ) {
                    return (
                        $right['sold_count']
                        <=> $left['sold_count']
                    );
                }

                return (
                    $right['score']
                    <=> $left['score']
                );
            })
            ->take($limit)
            ->values()
            ->all();
    }

    private function resolveSkincareCategoryIds(): array
    {
        $query = DB::table('categories')
            ->where(function ($builder) {
                $builder
                    ->whereRaw(
                        'LOWER(name) LIKE ?',
                        ['%chăm sóc%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%cham soc%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%skincare%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%sữa rửa mặt%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%serum%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%toner%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%chống nắng%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%tẩy trang%']
                    )
                    ->orWhereRaw(
                        'LOWER(name) LIKE ?',
                        ['%dưỡng ẩm%']
                    );

                if (
                    Schema::hasColumn(
                        'categories',
                        'name_en'
                    )
                ) {
                    $builder
                        ->orWhereRaw(
                            'LOWER(name_en) LIKE ?',
                            ['%skincare%']
                        )
                        ->orWhereRaw(
                            'LOWER(name_en) LIKE ?',
                            ['%cleanser%']
                        )
                        ->orWhereRaw(
                            'LOWER(name_en) LIKE ?',
                            ['%sunscreen%']
                        );
                }
            });

        $matchedIds = $query
            ->pluck('id')
            ->map(
                fn ($id) => (int) $id
            )
            ->all();

        if (!$matchedIds) {
            return [];
        }

        $allIds = $matchedIds;

        if (
            Schema::hasColumn(
                'categories',
                'parent_id'
            )
        ) {
            $children = DB::table('categories')
                ->whereIn(
                    'parent_id',
                    $matchedIds
                )
                ->pluck('id')
                ->map(
                    fn ($id) => (int) $id
                )
                ->all();

            $allIds = array_merge(
                $allIds,
                $children
            );
        }

        return array_values(
            array_unique($allIds)
        );
    }

    private function scoreProduct(
        object $product,
        array $analysis,
        string $skinType
    ): array {
        $categoryWeights = [
            1 => 24,  // Kem chống nắng
            2 => 28,  // Sữa rửa mặt
            3 => 15,  // Toner
            5 => 25,  // Serum
            6 => 10,  // Nước tẩy trang
            7 => 8,   // Tẩy tế bào chết
            9 => 3,   // Dưỡng môi
            22 => 4,  // Bông tẩy trang
        ];

        $score = (
            $categoryWeights[
                (int) $product->category_id
            ] ?? 5
        );

        $reasonCodes = [];

        $searchText = mb_strtolower(
            implode(' ', [
                $product->name ?? '',
                $product->name_en ?? '',
                $product->description ?? '',
                $product->description_en ?? '',
                $product->category_name ?? '',
                $product->category_name_en ?? '',
            ]),
            'UTF-8'
        );

        $typeCounts = (
            $analysis['type_counts'] ?? []
        );

        $activeAcneCount = (int) (
            $analysis['active_acne_count'] ?? 0
        );

        $darkSpotCount = (int) (
            $analysis['dark_spot_count'] ?? 0
        );

        $severityLevel = (int) (
            $analysis['severity_level'] ?? 0
        );

        $blackheads = $this->typeCount(
            $typeCounts,
            'blackheads'
        );

        $whiteheads = $this->typeCount(
            $typeCounts,
            'whiteheads'
        );

        $papules = $this->typeCount(
            $typeCounts,
            'papules'
        );

        $pustules = $this->typeCount(
            $typeCounts,
            'pustules'
        );

        $nodules = $this->typeCount(
            $typeCounts,
            'nodules'
        );

        if ($activeAcneCount > 0) {
            if (in_array(
                (int) $product->category_id,
                [2, 5, 1],
                true
            )) {
                $score += 12;
                $reasonCodes[] = (
                    'ACTIVE_ACNE_SUPPORT'
                );
            }

            if ($this->containsAny(
                $searchText,
                [
                    'mụn',
                    'acne',
                    'non-comedogenic',
                    'không gây bít tắc',
                    'dịu nhẹ',
                    'gentle',
                ]
            )) {
                $score += 10;
            }
        }

        if ($blackheads + $whiteheads > 0) {
            if ($this->containsAny(
                $searchText,
                [
                    'bha',
                    'salicylic',
                    'lỗ chân lông',
                    'pore',
                    'tẩy tế bào chết',
                    'exfoliat',
                    'làm sạch sâu',
                    'deep clean',
                ]
            )) {
                $score += 18;
                $reasonCodes[] = (
                    'COMEDONAL_ACNE_SUPPORT'
                );
            }

            if (in_array(
                (int) $product->category_id,
                [2, 3, 7],
                true
            )) {
                $score += 8;
            }
        }

        if ($papules + $pustules + $nodules > 0) {
            if ($this->containsAny(
                $searchText,
                [
                    'rau má',
                    'centella',
                    'cica',
                    'niacinamide',
                    'làm dịu',
                    'soothing',
                    'phục hồi',
                    'repair',
                    'giảm viêm',
                    'anti-inflammatory',
                    'ceramide',
                ]
            )) {
                $score += 20;
                $reasonCodes[] = (
                    'INFLAMMATORY_ACNE_SUPPORT'
                );
            }

            if ((int) $product->category_id === 7) {
                $score -= (
                    $severityLevel >= 2 ? 20 : 8
                );
            }
        }

        if ($darkSpotCount > 0) {
            if ((int) $product->category_id === 1) {
                $score += 18;
                $reasonCodes[] = (
                    'DARK_SPOT_SUN_PROTECTION'
                );
            }

            if ($this->containsAny(
                $searchText,
                [
                    'vitamin c',
                    'niacinamide',
                    'làm sáng',
                    'brightening',
                    'thâm',
                    'dark spot',
                    'đều màu',
                    'even tone',
                    'spf',
                    'chống nắng',
                    'sunscreen',
                ]
            )) {
                $score += 14;
            }
        }

        $skinTypeRules = [
            'oily' => [
                'da dầu',
                'oily',
                'kiềm dầu',
                'oil control',
                'oil-control',
                'ráo mịn',
                'matte',
            ],
            'dry' => [
                'da khô',
                'dry skin',
                'dưỡng ẩm',
                'moistur',
                'hydrating',
                'hyaluronic',
                'ha ',
                'ceramide',
            ],
            'combo' => [
                'hỗn hợp',
                'combination',
                'cân bằng',
                'balance',
                'dịu nhẹ',
                'gentle',
            ],
            'sensitive' => [
                'nhạy cảm',
                'sensitive',
                'dịu nhẹ',
                'gentle',
                'làm dịu',
                'soothing',
                'rau má',
                'centella',
                'ceramide',
            ],
            'normal' => [
                'mọi loại da',
                'all skin types',
                'cân bằng',
                'balance',
            ],
        ];

        if ($this->containsAny(
            $searchText,
            $skinTypeRules[$skinType] ?? []
        )) {
            $score += 16;
            $reasonCodes[] = (
                'SKIN_TYPE_MATCH'
            );
        }

        if (
            $skinType === 'sensitive'
            && $this->containsAny(
                $searchText,
                [
                    'aha',
                    'bha',
                    'retinol',
                    'peeling',
                    'tẩy tế bào chết',
                ]
            )
        ) {
            $score -= 12;
        }

        if (
            $nodules > 0
            && !in_array(
                (int) $product->category_id,
                [1, 2, 5],
                true
            )
        ) {
            $score -= 8;
        }

        $score += min(
            8,
            (int) floor(
                ((int) $product->sold_count) / 20
            )
        );

        $discountValue = (float) (
            $product->discount_value ?? 0
        );

        $price = (float) $product->price;

        $finalPrice = max(
            0,
            $price - $discountValue
        );

        $reasonCodes = array_values(
            array_unique($reasonCodes)
        );

        return [
            'id' => (int) $product->id,
            'name' => $product->name,
            'name_en' => $product->name_en ?? null,
            'category_id' => (
                (int) $product->category_id
            ),
            'category_name' => (
                $product->category_name
            ),
            'category_name_en' => (
                $product->category_name_en ?? null
            ),
            'price' => $price,
            'discount_value' => $discountValue,
            'final_price' => $finalPrice,
            'sold_count' => (
                (int) $product->sold_count
            ),
            'stock_count' => (
                (int) $product->stock_count
            ),
            'image_url' => (
                $product->image_url ?? null
            ),
            'score' => max(0, $score),
            'reason_codes' => $reasonCodes,
            'reason_vi' => (
                $this->recommendationReason(
                    $reasonCodes,
                    'vi'
                )
            ),
            'reason_en' => (
                $this->recommendationReason(
                    $reasonCodes,
                    'en'
                )
            ),
        ];
    }

    private function typeCount(
        array $typeCounts,
        string $typeCode
    ): int {
        return (int) data_get(
            $typeCounts,
            "{$typeCode}.count",
            0
        );
    }

    private function containsAny(
        string $text,
        array $keywords
    ): bool {
        foreach ($keywords as $keyword) {
            if (
                $keyword !== ''
                && mb_strpos(
                    $text,
                    mb_strtolower(
                        $keyword,
                        'UTF-8'
                    ),
                    0,
                    'UTF-8'
                ) !== false
            ) {
                return true;
            }
        }

        return false;
    }

    private function recommendationReason(
        array $reasonCodes,
        string $language
    ): string {
        $messages = [
            'vi' => [
                'ACTIVE_ACNE_SUPPORT' => (
                    'Hỗ trợ chu trình chăm sóc '
                    . 'da đang có mụn'
                ),
                'COMEDONAL_ACNE_SUPPORT' => (
                    'Phù hợp khi có mụn đầu đen '
                    . 'hoặc mụn đầu trắng'
                ),
                'INFLAMMATORY_ACNE_SUPPORT' => (
                    'Ưu tiên thành phần làm dịu '
                    . 'cho tổn thương viêm'
                ),
                'DARK_SPOT_SUN_PROTECTION' => (
                    'Ưu tiên bảo vệ da khi có '
                    . 'vết thâm'
                ),
                'SKIN_TYPE_MATCH' => (
                    'Phù hợp với loại da đã chọn'
                ),
            ],
            'en' => [
                'ACTIVE_ACNE_SUPPORT' => (
                    'Supports an acne-prone '
                    . 'skincare routine'
                ),
                'COMEDONAL_ACNE_SUPPORT' => (
                    'Relevant for blackheads '
                    . 'or whiteheads'
                ),
                'INFLAMMATORY_ACNE_SUPPORT' => (
                    'Prioritizes soothing care '
                    . 'for inflammatory lesions'
                ),
                'DARK_SPOT_SUN_PROTECTION' => (
                    'Prioritizes protection when '
                    . 'dark spots are present'
                ),
                'SKIN_TYPE_MATCH' => (
                    'Matches the selected skin type'
                ),
            ],
        ];

        $parts = [];

        foreach ($reasonCodes as $code) {
            if (
                isset($messages[$language][$code])
            ) {
                $parts[] = (
                    $messages[$language][$code]
                );
            }
        }

        if (!$parts) {
            return $language === 'en'
                ? 'Suitable skincare product from the current catalog'
                : 'Sản phẩm chăm sóc da phù hợp trong danh mục hiện có';
        }

        return implode(' • ', $parts);
    }

    private function saveAnalysis(
        Request $request,
        string $skinType,
        array $overall,
        array $zoneResults,
        array $recommendations
    ): ?int {
        if (!Schema::hasTable('skin_analyses')) {
            return null;
        }

        try {
            $imageUrls = collect($zoneResults)
                ->mapWithKeys(
                    fn (array $zone) => [
                        $zone['zone_code'] => (
                            $zone[
                                'annotated_image_url'
                            ] ?? null
                        ),
                    ]
                )
                ->all();

            $analysisId = DB::table(
                'skin_analyses'
            )->insertGetId([
                'user_id' => (
                    $request->user()?->id
                ),
                'image_url' => json_encode(
                    $imageUrls,
                    JSON_UNESCAPED_UNICODE
                    | JSON_UNESCAPED_SLASHES
                ),
                'result' => json_encode(
                    [
                        'skin_type' => $skinType,
                        'overall' => $overall,
                        'zones' => $zoneResults,
                    ],
                    JSON_UNESCAPED_UNICODE
                    | JSON_UNESCAPED_SLASHES
                ),
                'created_at' => now(),
            ]);

            $rows = collect($recommendations)
                ->map(
                    fn (array $product) => [
                        'analysis_id' => $analysisId,
                        'product_id' => $product['id'],
                        'score' => $product['score'],
                    ]
                )
                ->all();

            if ($rows) {
                DB::table(
                    'ai_recommendations'
                )->insert($rows);
            }

            return (int) $analysisId;
        } catch (\Throwable $error) {
            Log::warning(
                'Could not persist acne analysis',
                [
                    'message' => $error->getMessage(),
                ]
            );

            return null;
        }
    }
}