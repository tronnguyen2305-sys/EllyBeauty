<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class ShippingFeeService
{
    public function quote(string $destinationAddress, float $subtotal = 0): array
    {
        $destinationAddress = Str::squish($destinationAddress);
        $storeAddress = Str::squish((string) config('elly.store.address'));
        $apiKey = trim((string) config('elly.shipping.google_maps_api_key'));

        if ($storeAddress === '') {
            throw new RuntimeException('Chưa cấu hình STORE_ADDRESS trong file .env.');
        }

        if ($apiKey === '') {
            throw new RuntimeException('Chưa cấu hình GOOGLE_MAPS_API_KEY trong file .env.');
        }

        $cacheKey = 'shipping-route:' . sha1(Str::lower($storeAddress . '|' . $destinationAddress));

        $route = Cache::remember($cacheKey, now()->addMinutes(30), function () use (
            $apiKey,
            $storeAddress,
            $destinationAddress
        ) {
            $response = Http::acceptJson()
                ->timeout(15)
                ->retry(2, 350)
                ->withHeaders([
                    'X-Goog-Api-Key' => $apiKey,
                    'X-Goog-FieldMask' => 'routes.distanceMeters,routes.duration',
                ])
                ->post('https://routes.googleapis.com/directions/v2:computeRoutes', [
                    'origin' => ['address' => $storeAddress],
                    'destination' => ['address' => $destinationAddress],
                    'travelMode' => 'DRIVE',
                    'routingPreference' => 'TRAFFIC_UNAWARE',
                    'languageCode' => 'vi',
                    'regionCode' => 'VN',
                    'units' => 'METRIC',
                ]);

            if (! $response->successful()) {
                Log::warning('Google Routes API error', [
                    'status' => $response->status(),
                    'response' => $response->json(),
                ]);

                throw new RuntimeException(
                    'Không xác định được tuyến đường. Hãy nhập đủ số nhà, đường, phường/xã, quận/huyện và tỉnh/thành.'
                );
            }

            $distanceMeters = (int) data_get($response->json(), 'routes.0.distanceMeters', 0);
            $durationRaw = (string) data_get($response->json(), 'routes.0.duration', '0s');

            if ($distanceMeters <= 0) {
                throw new RuntimeException('Không tìm thấy tuyến đường đến địa chỉ nhận hàng này.');
            }

            return [
                'distance_meters' => $distanceMeters,
                'duration_seconds' => $this->parseDurationSeconds($durationRaw),
            ];
        });

        $distanceKm = round($route['distance_meters'] / 1000, 2);
        $shippingFee = $this->feeForDistance($distanceKm, $subtotal);

        return [
            'store_address' => $storeAddress,
            'shipping_address' => $destinationAddress,
            'distance_meters' => (int) $route['distance_meters'],
            'distance_km' => $distanceKm,
            'duration_seconds' => (int) $route['duration_seconds'],
            'duration_minutes' => max(1, (int) ceil($route['duration_seconds'] / 60)),
            'shipping_fee' => $shippingFee,
            'calculated_at' => now('Asia/Ho_Chi_Minh')->toIso8601String(),
        ];
    }

    public function feeForDistance(float $distanceKm, float $subtotal = 0): int
    {
        $freeFrom = (float) config('elly.shipping.free_from', 0);

        if ($freeFrom > 0 && $subtotal >= $freeFrom) {
            return 0;
        }

        $baseKm = max(0, (float) config('elly.shipping.base_km', 3));
        $baseFee = max(0, (int) config('elly.shipping.base_fee', 15000));
        $perKmFee = max(0, (int) config('elly.shipping.per_km_fee', 5000));
        $maximumFee = max($baseFee, (int) config('elly.shipping.maximum_fee', 150000));

        $fee = $baseFee;

        if ($distanceKm > $baseKm) {
            $fee += (int) ceil($distanceKm - $baseKm) * $perKmFee;
        }

        return min($fee, $maximumFee);
    }

    private function parseDurationSeconds(string $duration): int
    {
        if (preg_match('/^(\d+(?:\.\d+)?)s$/', trim($duration), $matches)) {
            return (int) ceil((float) $matches[1]);
        }

        return 0;
    }
}
