<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ShippingFeeService
{
    /**
     * Tính khoảng cách, thời gian và phí giao hàng.
     */
    public function quote(
        string $destinationAddress,
        float $subtotal = 0
    ): array {
        $destinationAddress = $this->normalizeVietnamAddress(
            $destinationAddress
        );

        $storeAddress = $this->normalizeVietnamAddress(
            (string) config('elly.store.address')
        );

        $apiKey = trim(
            (string) config(
                'elly.shipping.openrouteservice_api_key'
            )
        );

        $geocodeUrl = trim(
            (string) config(
                'elly.shipping.openrouteservice_geocode_url',
                'https://api.openrouteservice.org/geocode/search'
            )
        );

        $directionsBaseUrl = rtrim(
            trim(
                (string) config(
                    'elly.shipping.openrouteservice_directions_url',
                    'https://api.openrouteservice.org/v2/directions'
                )
            ),
            '/'
        );

        $profile = trim(
            (string) config(
                'elly.shipping.openrouteservice_profile',
                'driving-car'
            )
        );

        $countryCode = strtoupper(
            trim(
                (string) config(
                    'elly.shipping.openrouteservice_country',
                    'VN'
                )
            )
        );

        $this->validateConfiguration(
            storeAddress: $storeAddress,
            destinationAddress: $destinationAddress,
            apiKey: $apiKey,
            geocodeUrl: $geocodeUrl,
            directionsBaseUrl: $directionsBaseUrl,
            profile: $profile
        );

        /*
        |--------------------------------------------------------------------------
        | Cache kết quả tuyến đường trong 30 phút
        |--------------------------------------------------------------------------
        */
        $routeCacheKey = 'ors-route:' . sha1(
            Str::lower(
                implode('|', [
                    $profile,
                    $storeAddress,
                    $destinationAddress,
                ])
            )
        );

        $route = Cache::remember(
            $routeCacheKey,
            now()->addMinutes(30),
            function () use (
                $storeAddress,
                $destinationAddress,
                $apiKey,
                $geocodeUrl,
                $directionsBaseUrl,
                $profile,
                $countryCode
            ): array {
                /*
                |--------------------------------------------------------------------------
                | Bước 1: Tìm tọa độ cửa hàng
                |--------------------------------------------------------------------------
                */
                /*
|--------------------------------------------------------------------------
| Tọa độ cửa hàng
|--------------------------------------------------------------------------
|
| Ưu tiên tọa độ được cấu hình thủ công vì đây là một địa chỉ cố định.
| Chỉ dùng Geocoding nếu chưa cấu hình STORE_LONGITUDE/STORE_LATITUDE.
|
*/
                $storeCoordinates =
                    $this->getConfiguredStoreCoordinates();

                if ($storeCoordinates === null) {
                    $storeCoordinates = $this->geocodeAddress(
                        address: $storeAddress,
                        apiKey: $apiKey,
                        geocodeUrl: $geocodeUrl,
                        countryCode: $countryCode
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Bước 2: Tìm tọa độ khách hàng
                |--------------------------------------------------------------------------
                */
                $destinationCoordinates = $this->geocodeAddress(
                    address: $destinationAddress,
                    apiKey: $apiKey,
                    geocodeUrl: $geocodeUrl,
                    countryCode: $countryCode
                );

                /*
                |--------------------------------------------------------------------------
                | Bước 3: Tính tuyến đường
                |--------------------------------------------------------------------------
                */
                return $this->getRoute(
                    storeCoordinates: $storeCoordinates,
                    destinationCoordinates: $destinationCoordinates,
                    apiKey: $apiKey,
                    directionsBaseUrl: $directionsBaseUrl,
                    profile: $profile
                );
            }
        );

        $distanceMeters = (int) (
            $route['distance_meters'] ?? 0
        );

        $durationSeconds = (int) (
            $route['duration_seconds'] ?? 0
        );

        if ($distanceMeters <= 0) {
            throw new RuntimeException(
                'Không xác định được khoảng cách giao hàng.'
            );
        }

        $distanceKm = round(
            $distanceMeters / 1000,
            2
        );

        $shippingFee = $this->feeForDistance(
            distanceKm: $distanceKm,
            subtotal: $subtotal
        );

        return [
            'provider' => 'openrouteservice',

            'store_address' => $storeAddress,

            'shipping_address' => $destinationAddress,

            'distance_meters' => $distanceMeters,

            'distance_km' => $distanceKm,

            'duration_seconds' => $durationSeconds,

            'duration_minutes' => max(
                1,
                (int) ceil($durationSeconds / 60)
            ),

            'shipping_fee' => $shippingFee,

            'calculated_at' => now(
                'Asia/Ho_Chi_Minh'
            )->toIso8601String(),
        ];
    }

    /**
     * Kiểm tra cấu hình bắt buộc.
     */
    private function validateConfiguration(
        string $storeAddress,
        string $destinationAddress,
        string $apiKey,
        string $geocodeUrl,
        string $directionsBaseUrl,
        string $profile
    ): void {
        if ($storeAddress === '') {
            throw new RuntimeException(
                'Chưa cấu hình STORE_ADDRESS trong file .env.'
            );
        }

        if ($destinationAddress === '') {
            throw new RuntimeException(
                'Địa chỉ nhận hàng không được để trống.'
            );
        }

        if ($apiKey === '') {
            throw new RuntimeException(
                'Chưa cấu hình OPENROUTESERVICE_API_KEY '
                    . 'trong file .env.'
            );
        }

        if ($geocodeUrl === '') {
            throw new RuntimeException(
                'Chưa cấu hình OPENROUTESERVICE_GEOCODE_URL.'
            );
        }

        if ($directionsBaseUrl === '') {
            throw new RuntimeException(
                'Chưa cấu hình OPENROUTESERVICE_DIRECTIONS_URL.'
            );
        }

        if ($profile === '') {
            throw new RuntimeException(
                'Chưa cấu hình OPENROUTESERVICE_PROFILE.'
            );
        }
    }

    /**
     * Chuyển địa chỉ thành tọa độ:
     * [longitude, latitude].
     */
    /**
     * Lấy tọa độ cố định của cửa hàng từ cấu hình.
     *
     * OpenRouteService sử dụng thứ tự:
     * [longitude, latitude].
     */
    private function getConfiguredStoreCoordinates(): ?array
    {
        $longitude = config('elly.store.longitude');
        $latitude = config('elly.store.latitude');

        /*
    |--------------------------------------------------------------------------
    | Nếu chưa cấu hình tọa độ thì trả về null
    |--------------------------------------------------------------------------
    |
    | Khi đó hệ thống có thể dùng Geocoding làm phương án dự phòng.
    |
    */
        if (
            $longitude === null
            || $longitude === ''
            || $latitude === null
            || $latitude === ''
        ) {
            return null;
        }

        if (
            ! is_numeric($longitude)
            || ! is_numeric($latitude)
        ) {
            throw new RuntimeException(
                'STORE_LONGITUDE và STORE_LATITUDE phải là số.'
            );
        }

        $longitude = (float) $longitude;
        $latitude = (float) $latitude;

        if (
            $longitude < -180
            || $longitude > 180
            || $latitude < -90
            || $latitude > 90
        ) {
            throw new RuntimeException(
                'Tọa độ cửa hàng trong file .env không hợp lệ.'
            );
        }

        return [
            $longitude,
            $latitude,
        ];
    }
    private function geocodeAddress(
        string $address,
        string $apiKey,
        string $geocodeUrl,
        string $countryCode
    ): array {
        $address = $this->normalizeVietnamAddress($address);

        $geocodeCacheKey = 'ors-geocode:' . sha1(
            Str::lower(
                $countryCode . '|' . $address
            )
        );

        return Cache::remember(
            $geocodeCacheKey,
            now()->addDays(30),
            function () use (
                $address,
                $apiKey,
                $geocodeUrl,
                $countryCode
            ): array {
                try {
                    /*
                    |--------------------------------------------------------------------------
                    | Geocoding API
                    |--------------------------------------------------------------------------
                    |
                    | Với GET request, truyền API key bằng query parameter
                    | để tránh một số trường hợp proxy loại bỏ Authorization.
                    |
                    */
                    $response = Http::withHeaders([
                        'Accept' => 'application/json',
                        'User-Agent' => 'EllyBeauty/1.0',
                    ])
                        ->connectTimeout(10)
                        ->timeout(20)
                        ->retry(
                            2,
                            500,
                            null,
                            false
                        )
                        ->get(
                            $geocodeUrl,
                            [
                                'api_key' => $apiKey,
                                'text' => $address,
                                'size' => 1,
                                'boundary.country' => strtolower(
                                    $countryCode
                                ),
                            ]
                        );
                } catch (Throwable $exception) {
                    Log::error(
                        'Không kết nối được OpenRouteService Geocoding',
                        [
                            'url' => $geocodeUrl,
                            'address' => $address,
                            'exception' => get_class($exception),
                            'message' => $exception->getMessage(),
                        ]
                    );

                    throw new RuntimeException(
                        $this->localErrorMessage(
                            publicMessage: 'Không thể kết nối dịch vụ tìm kiếm địa chỉ.',
                            technicalMessage: $exception->getMessage()
                        )
                    );
                }

                if (! $response->successful()) {
                    $this->throwOpenRouteServiceError(
                        responseStatus: $response->status(),
                        responseData: $response->json(),
                        responseBody: $response->body(),
                        service: 'geocoding',
                        requestUrl: $geocodeUrl
                    );
                }

                $responseData = $response->json();

                $coordinates = data_get(
                    $responseData,
                    'features.0.geometry.coordinates'
                );

                if (
                    ! is_array($coordinates)
                    || count($coordinates) < 2
                ) {
                    throw new RuntimeException(
                        'Không tìm thấy địa chỉ: '
                            . $address
                            . '. Hãy nhập đầy đủ số nhà, tên đường, '
                            . 'phường/xã, quận/huyện và tỉnh/thành phố.'
                    );
                }

                $longitude = filter_var(
                    $coordinates[0],
                    FILTER_VALIDATE_FLOAT
                );

                $latitude = filter_var(
                    $coordinates[1],
                    FILTER_VALIDATE_FLOAT
                );

                if (
                    $longitude === false
                    || $latitude === false
                ) {
                    throw new RuntimeException(
                        'Tọa độ địa chỉ OpenRouteService trả về '
                            . 'không hợp lệ.'
                    );
                }

                $longitude = (float) $longitude;
                $latitude = (float) $latitude;

                if (
                    $longitude < -180
                    || $longitude > 180
                    || $latitude < -90
                    || $latitude > 90
                ) {
                    throw new RuntimeException(
                        'Tọa độ địa chỉ nằm ngoài phạm vi hợp lệ.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | OpenRouteService bắt buộc:
                | longitude trước, latitude sau
                |--------------------------------------------------------------------------
                */
                return [
                    $longitude,
                    $latitude,
                ];
            }
        );
    }

    /**
     * Tính tuyến đường giữa cửa hàng và khách hàng.
     */
    private function getRoute(
        array $storeCoordinates,
        array $destinationCoordinates,
        string $apiKey,
        string $directionsBaseUrl,
        string $profile
    ): array {
        $directionsUrl = $directionsBaseUrl
            . '/'
            . rawurlencode($profile)
            . '/json';

        try {
            $response = Http::withHeaders([
                'Authorization' => $apiKey,
                'Accept' => 'application/json',
                'User-Agent' => 'EllyBeauty/1.0',
            ])
                ->asJson()
                ->connectTimeout(10)
                ->timeout(25)
                ->retry(
                    2,
                    500,
                    null,
                    false
                )
                ->post(
                    $directionsUrl,
                    [
                        'coordinates' => [
                            $storeCoordinates,
                            $destinationCoordinates,
                        ],

                        'geometry' => false,

                        'instructions' => false,

                        'preference' => 'recommended',
                    ]
                );
        } catch (Throwable $exception) {
            Log::error(
                'Không kết nối được OpenRouteService Directions',
                [
                    'url' => $directionsUrl,
                    'profile' => $profile,
                    'exception' => get_class($exception),
                    'message' => $exception->getMessage(),
                ]
            );

            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'Không thể kết nối dịch vụ tính tuyến đường.',
                    technicalMessage: $exception->getMessage()
                )
            );
        }

        if (! $response->successful()) {
            $this->throwOpenRouteServiceError(
                responseStatus: $response->status(),
                responseData: $response->json(),
                responseBody: $response->body(),
                service: 'directions',
                requestUrl: $directionsUrl
            );
        }

        $responseData = $response->json();

        $distanceMeters = (int) round(
            (float) data_get(
                $responseData,
                'routes.0.summary.distance',
                0
            )
        );

        $durationSeconds = (int) round(
            (float) data_get(
                $responseData,
                'routes.0.summary.duration',
                0
            )
        );

        if ($distanceMeters <= 0) {
            throw new RuntimeException(
                'Không tìm thấy tuyến đường đến địa chỉ nhận hàng. '
                    . 'Hãy nhập địa chỉ cụ thể hơn.'
            );
        }

        return [
            'distance_meters' => $distanceMeters,

            'duration_seconds' => max(
                0,
                $durationSeconds
            ),
        ];
    }

    /**
     * Xử lý lỗi HTTP từ OpenRouteService.
     */
    private function throwOpenRouteServiceError(
        int $responseStatus,
        mixed $responseData,
        string $responseBody,
        string $service,
        string $requestUrl
    ): never {
        $apiMessage = $this->extractApiErrorMessage(
            responseData: $responseData,
            responseBody: $responseBody
        );

        Log::error(
            'OpenRouteService API trả về lỗi',
            [
                'service' => $service,
                'url' => $requestUrl,
                'status' => $responseStatus,
                'api_message' => $apiMessage,
                'response_body' => $responseBody,
            ]
        );

        $technicalDetail = sprintf(
            'HTTP %d - URL: %s - %s',
            $responseStatus,
            $requestUrl,
            $apiMessage
        );
        /*
|--------------------------------------------------------------------------
| ORS có thể trả HTTP 404 khi không tìm được điểm gần đường
|--------------------------------------------------------------------------
|
| Đây không phải lỗi endpoint. Đây là lỗi tọa độ không thể ghép vào
| mạng lưới đường của profile hiện tại.
|
*/
        $lowerApiMessage = Str::lower($apiMessage);

        $isRoutablePointError = Str::contains(
            $lowerApiMessage,
            [
                'could not find routable point',
                'could not find point within a radius',
                'could not find point',
            ]
        );

        if (
            $service === 'directions'
            && $isRoutablePointError
        ) {
            $pointDescription = 'một trong các địa chỉ';

            if (
                Str::contains(
                    $lowerApiMessage,
                    [
                        'coordinate 0',
                        'point 0',
                    ]
                )
            ) {
                $pointDescription = 'địa chỉ cửa hàng';
            } elseif (
                Str::contains(
                    $lowerApiMessage,
                    [
                        'coordinate 1',
                        'point 1',
                    ]
                )
            ) {
                $pointDescription = 'địa chỉ nhận hàng';
            }

            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'Tọa độ của '
                        . $pointDescription
                        . ' không nằm gần tuyến đường ô tô. '
                        . 'Hãy kiểm tra lại tọa độ hoặc nhập địa chỉ '
                        . 'cụ thể hơn.',
                    technicalMessage: $technicalDetail
                )
            );
        }
        if (
            $responseStatus === 401
            || $responseStatus === 403
        ) {
            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'OpenRouteService từ chối API key. '
                        . 'Hãy kiểm tra API key, quyền truy cập '
                        . 'và hạn mức sử dụng.',
                    technicalMessage: $technicalDetail
                )
            );
        }

        if (
            $responseStatus === 400
            || $responseStatus === 422
        ) {
            $message = $service === 'geocoding'
                ? 'Dữ liệu địa chỉ gửi đến OpenRouteService '
                . 'không hợp lệ.'
                : 'Dữ liệu tuyến đường gửi đến OpenRouteService '
                . 'không hợp lệ.';

            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: $message,
                    technicalMessage: $technicalDetail
                )
            );
        }

        if ($responseStatus === 404) {
            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'OpenRouteService không xử lý được yêu cầu '
                        . 'tuyến đường.',
                    technicalMessage: $technicalDetail
                )
            );
        }

        if ($responseStatus === 429) {
            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'Đã vượt quá giới hạn gọi OpenRouteService. '
                        . 'Vui lòng thử lại sau.',
                    technicalMessage: $technicalDetail
                )
            );
        }

        if ($responseStatus >= 500) {
            throw new RuntimeException(
                $this->localErrorMessage(
                    publicMessage: 'OpenRouteService đang tạm thời không phản hồi. '
                        . 'Vui lòng thử lại sau.',
                    technicalMessage: $technicalDetail
                )
            );
        }

        $message = $service === 'geocoding'
            ? 'Không xác định được tọa độ của địa chỉ.'
            : 'Không xác định được tuyến đường giao hàng.';

        throw new RuntimeException(
            $this->localErrorMessage(
                publicMessage: $message,
                technicalMessage: $technicalDetail
            )
        );
    }

    /**
     * Lấy thông báo lỗi từ response JSON hoặc response body.
     */
    private function extractApiErrorMessage(
        mixed $responseData,
        string $responseBody
    ): string {
        if (is_array($responseData)) {
            $candidates = [
                /*
    |--------------------------------------------------------------------------
    | Một số phản hồi ORS lồng lỗi hai cấp
    |--------------------------------------------------------------------------
    */
                data_get(
                    $responseData,
                    'error.error.message'
                ),

                data_get(
                    $responseData,
                    'error.message'
                ),

                data_get(
                    $responseData,
                    'error'
                ),

                data_get(
                    $responseData,
                    'message'
                ),
            ];

            foreach ($candidates as $candidate) {
                if (
                    is_string($candidate)
                    && trim($candidate) !== ''
                ) {
                    return trim($candidate);
                }

                if (
                    is_array($candidate)
                    || is_object($candidate)
                ) {
                    $encoded = json_encode(
                        $candidate,
                        JSON_UNESCAPED_UNICODE
                            | JSON_UNESCAPED_SLASHES
                    );

                    if (
                        is_string($encoded)
                        && $encoded !== ''
                    ) {
                        return $encoded;
                    }
                }
            }
        }

        $cleanBody = trim(
            preg_replace(
                '/\s+/',
                ' ',
                strip_tags($responseBody)
            ) ?? ''
        );

        if ($cleanBody !== '') {
            return Str::limit(
                $cleanBody,
                500
            );
        }

        return 'OpenRouteService không cung cấp nội dung lỗi.';
    }

    /**
     * Chỉ hiện lỗi kỹ thuật khi APP_ENV=local.
     */
    private function localErrorMessage(
        string $publicMessage,
        string $technicalMessage
    ): string {
        if (
            app()->environment('local')
            && trim($technicalMessage) !== ''
        ) {
            return $publicMessage
                . ' Chi tiết: '
                . Str::limit($technicalMessage, 500);
        }

        return $publicMessage;
    }

    /**
     * Tính phí vận chuyển dựa trên khoảng cách.
     */
    public function feeForDistance(
        float $distanceKm,
        float $subtotal = 0
    ): int {
        $distanceKm = max(
            0,
            $distanceKm
        );

        $subtotal = max(
            0,
            $subtotal
        );

        $freeFrom = max(
            0,
            (float) config(
                'elly.shipping.free_from',
                0
            )
        );

        if (
            $freeFrom > 0
            && $subtotal >= $freeFrom
        ) {
            return 0;
        }

        $baseKm = max(
            0,
            (float) config(
                'elly.shipping.base_km',
                3
            )
        );

        $baseFee = max(
            0,
            (int) config(
                'elly.shipping.base_fee',
                15000
            )
        );

        $perKmFee = max(
            0,
            (int) config(
                'elly.shipping.per_km_fee',
                5000
            )
        );

        $maximumFee = max(
            $baseFee,
            (int) config(
                'elly.shipping.maximum_fee',
                150000
            )
        );

        $fee = $baseFee;

        if ($distanceKm > $baseKm) {
            $extraKm = (int) ceil(
                $distanceKm - $baseKm
            );

            $fee += $extraKm * $perKmFee;
        }

        return min(
            $fee,
            $maximumFee
        );
    }

    /**
     * Chuẩn hóa địa chỉ Việt Nam.
     */
    private function normalizeVietnamAddress(
        string $address
    ): string {
        $address = Str::squish($address);

        if ($address === '') {
            return '';
        }

        /*
        |--------------------------------------------------------------------------
        | Chuẩn hóa các cách viết Thành phố Hồ Chí Minh
        |--------------------------------------------------------------------------
        */
        $address = preg_replace(
            '/\bTP\.?\s*HCM\b/iu',
            'Thành phố Hồ Chí Minh',
            $address
        ) ?? $address;

        $address = preg_replace(
            '/\bTPHCM\b/iu',
            'Thành phố Hồ Chí Minh',
            $address
        ) ?? $address;

        $address = Str::squish($address);

        $lowerAddress = Str::lower($address);

        if (
            ! Str::contains(
                $lowerAddress,
                [
                    'việt nam',
                    'viet nam',
                    'vietnam',
                ]
            )
        ) {
            $address .= ', Việt Nam';
        }

        return $address;
    }
}
