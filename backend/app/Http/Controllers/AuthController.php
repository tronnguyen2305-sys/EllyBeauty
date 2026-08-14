<?php

namespace App\Http\Controllers;

use App\Mail\PasswordResetCodeMail;
use App\Mail\WelcomeMail;
use App\Models\Address;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use RuntimeException;
use Throwable;

class AuthController extends Controller
{
    /* ================================================================
     * ALIASES GIỮ TƯƠNG THÍCH VỚI ROUTE HIỆN TẠI
     * ================================================================ */

    public function register(Request $request): JsonResponse
    {
        return $this->submitRegistration($request);
    }

    public function login(Request $request): JsonResponse
    {
        return $this->submitLogin($request);
    }

    public function logout(Request $request): JsonResponse
    {
        return $this->requestLogout($request);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        return $this->submitUpdateRequest($request);
    }

    public function changePassword(Request $request): JsonResponse
    {
        return $this->submitChangePassword($request);
    }

    /* ================================================================
     * ĐĂNG KÝ EMAIL/MẬT KHẨU
     * ================================================================ */

    public function submitRegistration(Request $request): JsonResponse
    {
        $email = trim((string) $request->input('email'));
        $password = (string) $request->input('password');
        $confirmPassword = (string) $request->input(
            'confirmPassword',
            $request->input('password_confirmation')
        );
        $name = trim((string) $request->input('name'));

        if (!$this->validateNotEmpty([$email, $password, $confirmPassword])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        if (!$this->validateEmailFormat($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        if (!$this->validatePasswordStrength($password)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt',
            ], 422);
        }

        if (!$this->validatePasswordMatch($password, $confirmPassword)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu xác nhận không khớp',
            ], 422);
        }

        if (User::checkEmailExists($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email đã được sử dụng',
            ], 422);
        }

        try {
            $user = DB::transaction(function () use ($email, $password, $name): User {
                $hashedPassword = $this->encryptPassword($password);

                // Giữ đúng helper đang có trong User của dự án.
                $user = User::createUser($email, $hashedPassword, [
                    'name' => $name !== '' ? $name : Str::before($email, '@'),
                ]);

                if (Schema::hasColumn('users', 'role_id') && empty($user->role_id)) {
                    $user->role_id = 2;
                }

                if (Schema::hasColumn('users', 'is_active')) {
                    $user->is_active = true;
                }

                $user->save();

                return $user;
            });

            $token = $this->issueToken($user);

            try {
                Mail::to($user->email)->send(new WelcomeMail($user));
            } catch (Throwable $mailError) {
                Log::warning('WELCOME MAIL ERROR: ' . $mailError->getMessage());
            }

            $userData = $this->serializeUser($user);

            return response()->json([
                'success' => true,
                'message' => 'Đăng ký thành công',
                'token' => $token,
                'access_token' => $token,
                'token_type' => 'Bearer',
                'user' => $userData,
                'data' => [
                    'user' => $userData,
                    'token' => $token,
                    'access_token' => $token,
                    'token_type' => 'Bearer',
                ],
            ], 201);
        } catch (Throwable $error) {
            Log::error('REGISTER ERROR', [
                'message' => $error->getMessage(),
                'trace' => $error->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể đăng ký tài khoản lúc này',
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    /* ================================================================
     * ĐĂNG NHẬP EMAIL/MẬT KHẨU
     * ================================================================ */

    public function submitLogin(Request $request): JsonResponse
    {
        $email = trim((string) $request->input('email'));
        $password = (string) $request->input('password');

        if (!$this->validateNotEmpty([$email, $password])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        if (!$this->validateEmailFormat($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        $user = User::findUserByEmail($email);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại',
            ], 401);
        }

        if (!$this->verifyUserPassword($user, $password)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu không chính xác',
            ], 401);
        }

        if (!$this->isUserActive($user)) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản này đã bị vô hiệu hóa',
            ], 403);
        }

        try {
            $token = $this->issueToken($user);
            $userData = $this->serializeUser($user);

            return response()->json([
                'success' => true,
                'message' => 'Đăng nhập thành công',
                'token' => $token,
                'access_token' => $token,
                'token_type' => 'Bearer',
                'user' => $userData,
                'data' => [
                    'user' => $userData,
                    'token' => $token,
                    'access_token' => $token,
                    'token_type' => 'Bearer',
                ],
            ]);
        } catch (Throwable $error) {
            Log::error('LOGIN ERROR', [
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể tạo phiên đăng nhập',
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    /* ================================================================
     * QUÊN MẬT KHẨU BẰNG MÃ XÁC THỰC EMAIL
     * ================================================================ */

    /**
     * Bước 1: Nhận email, tạo mã OTP 6 số và gửi qua email.
     */
    public function requestPasswordReset(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email')));

        if (!$this->validateNotEmpty([$email])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng nhập email',
            ], 422);
        }

        if (!$this->validateEmailFormat($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        $user = User::findUserByEmail($email);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Email này chưa được đăng ký',
            ], 404);
        }

        if (!$this->isUserActive($user)) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản này đã bị vô hiệu hóa',
            ], 403);
        }

        if (!Schema::hasTable('password_reset_tokens')) {
            return response()->json([
                'success' => false,
                'message' => 'Hệ thống chưa có bảng password_reset_tokens',
            ], 500);
        }

        $existingReset = DB::table('password_reset_tokens')
            ->where('email', $email)
            ->first();

        if ($existingReset?->created_at) {
            $createdAt = \Illuminate\Support\Carbon::parse(
                $existingReset->created_at
            );
            $elapsedSeconds = $createdAt->diffInSeconds(now());

            if ($elapsedSeconds < 60) {
                return response()->json([
                    'success' => false,
                    'message' => 'Vui lòng chờ trước khi gửi lại mã',
                    'retry_after' => max(1, 60 - $elapsedSeconds),
                ], 429);
            }
        }

        $verificationCode = (string) random_int(100000, 999999);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make('otp:' . $verificationCode),
                'created_at' => now(),
            ]
        );

        try {
            Mail::to($user->email)->send(
                new PasswordResetCodeMail($user, $verificationCode, 10)
            );
        } catch (Throwable $mailError) {
            DB::table('password_reset_tokens')
                ->where('email', $email)
                ->delete();

            Log::error('PASSWORD RESET MAIL ERROR', [
                'email' => $email,
                'message' => $mailError->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể gửi email xác thực. Vui lòng kiểm tra cấu hình email hoặc thử lại sau.',
                'error' => config('app.debug')
                    ? $mailError->getMessage()
                    : null,
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Mã xác thực đã được gửi đến email của bạn',
            'expires_in' => 600,
            'resend_after' => 60,
        ]);
    }

    /**
     * Bước 2: Kiểm tra OTP, sau đó cấp reset_token dùng một lần.
     */
    public function verifyPasswordResetCode(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email')));
        $code = trim((string) $request->input(
            'code',
            $request->input('verification_code')
        ));

        if (!$this->validateNotEmpty([$email, $code])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng nhập đầy đủ email và mã xác thực',
            ], 422);
        }

        if (!$this->validateEmailFormat($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        if (!preg_match('/^[0-9]{6}$/', $code)) {
            return response()->json([
                'success' => false,
                'message' => 'Mã xác thực phải gồm đúng 6 chữ số',
            ], 422);
        }

        $resetRecord = DB::table('password_reset_tokens')
            ->where('email', $email)
            ->first();

        if (!$resetRecord) {
            return response()->json([
                'success' => false,
                'message' => 'Mã xác thực không tồn tại hoặc đã được sử dụng',
            ], 422);
        }

        if (
            !$resetRecord->created_at
            || \Illuminate\Support\Carbon::parse($resetRecord->created_at)
                ->addMinutes(10)
                ->isPast()
        ) {
            DB::table('password_reset_tokens')
                ->where('email', $email)
                ->delete();

            return response()->json([
                'success' => false,
                'message' => 'Mã xác thực đã hết hạn. Vui lòng gửi mã mới.',
            ], 422);
        }

        if (!Hash::check('otp:' . $code, $resetRecord->token)) {
            return response()->json([
                'success' => false,
                'message' => 'Mã xác thực không chính xác',
            ], 422);
        }

        $resetToken = Str::random(64);

        DB::table('password_reset_tokens')
            ->where('email', $email)
            ->update([
                'token' => Hash::make('reset:' . $resetToken),
                'created_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Xác thực thành công',
            'reset_token' => $resetToken,
            'expires_in' => 600,
        ]);
    }

    /**
     * Bước 3: Dùng reset_token để cập nhật mật khẩu và vô hiệu hóa token cũ.
     */
    public function submitResetPassword(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email')));
        $resetToken = trim((string) $request->input(
            'reset_token',
            $request->input('token')
        ));
        $password = (string) $request->input(
            'password',
            $request->input('new_password')
        );
        $passwordConfirmation = (string) $request->input(
            'password_confirmation',
            $request->input('confirm_password')
        );

        if (!$this->validateNotEmpty([
            $email,
            $resetToken,
            $password,
            $passwordConfirmation,
        ])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        if (!$this->validateEmailFormat($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        if (!$this->validatePasswordStrength($password)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt',
            ], 422);
        }

        if (!$this->validatePasswordMatch($password, $passwordConfirmation)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu xác nhận không khớp',
            ], 422);
        }

        $resetRecord = DB::table('password_reset_tokens')
            ->where('email', $email)
            ->first();

        if (
            !$resetRecord
            || !$resetRecord->created_at
            || \Illuminate\Support\Carbon::parse($resetRecord->created_at)
                ->addMinutes(10)
                ->isPast()
        ) {
            DB::table('password_reset_tokens')
                ->where('email', $email)
                ->delete();

            return response()->json([
                'success' => false,
                'message' => 'Phiên đặt lại mật khẩu đã hết hạn. Vui lòng thực hiện lại.',
            ], 422);
        }

        if (!Hash::check('reset:' . $resetToken, $resetRecord->token)) {
            return response()->json([
                'success' => false,
                'message' => 'Phiên đặt lại mật khẩu không hợp lệ',
            ], 422);
        }

        $user = User::findUserByEmail($email);

        if (!$user) {
            DB::table('password_reset_tokens')
                ->where('email', $email)
                ->delete();

            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại',
            ], 404);
        }

        try {
            DB::transaction(function () use ($user, $password, $email): void {
                if (method_exists($user, 'updatePassword')) {
                    $user->updatePassword($password);
                } else {
                    $user->password = Hash::make($password);
                    $user->saveOrFail();
                }

                if (method_exists($user, 'invalidateAllSessions')) {
                    $user->invalidateAllSessions();
                } else {
                    $this->revokeToken($user);
                }

                DB::table('password_reset_tokens')
                    ->where('email', $email)
                    ->delete();
            });
        } catch (Throwable $error) {
            Log::error('RESET PASSWORD ERROR', [
                'email' => $email,
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể đặt lại mật khẩu lúc này',
                'error' => config('app.debug')
                    ? $error->getMessage()
                    : null,
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
            'requires_relogin' => true,
        ]);
    }

    /* ================================================================
     * GOOGLE / FACEBOOK OAUTH
     * ================================================================ */

    public function initiateOAuthRegistration(string $provider): RedirectResponse|JsonResponse
    {
        return $this->initiateOAuthLogin($provider);
    }

    public function initiateOAuthLogin(string $provider): RedirectResponse|JsonResponse
    {
        $provider = $this->normalizeProvider($provider);

        if ($provider === null) {
            return response()->json([
                'success' => false,
                'message' => 'Nhà cung cấp đăng nhập không hợp lệ',
            ], 422);
        }

        $configError = $this->validateOAuthConfiguration($provider);
        if ($configError !== null) {
            return $configError;
        }

        try {
            $socialite = Socialite::driver($provider)->stateless();

            if ($provider === 'google') {
                // Chỉ yêu cầu các quyền đăng nhập cơ bản.
                $socialite->setScopes(['openid', 'profile', 'email']);
            }

            if ($provider === 'facebook') {
                // Facebook App hiện tại chỉ cần thông tin hồ sơ công khai.
                $socialite->setScopes(['public_profile']);
            }

            return $socialite->redirect();
        } catch (Throwable $error) {
            Log::error('OAUTH REDIRECT ERROR', [
                'provider' => $provider,
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể chuyển đến trang đăng nhập ' . ucfirst($provider),
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    public function handleAuthCallback(
        Request $request,
        string $provider
    ): JsonResponse|RedirectResponse {
        $provider = $this->normalizeProvider($provider);

        $frontendUrl = rtrim(
            (string) config(
                'app.frontend_url',
                config('elly.frontend_url', 'http://127.0.0.1:5173')
            ),
            '/'
        );

        if ($provider === null) {
            return redirect()->away(
                $frontendUrl
                    . '/login?oauth_error='
                    . urlencode('Nhà cung cấp đăng nhập không hợp lệ.')
            );
        }

        /*
     * Người dùng từ chối hoặc provider trả lỗi.
     */
        if ($request->filled('error')) {
            $providerError = (string) $request->query(
                'error_description',
                $request->query('error')
            );

            Log::warning('OAUTH PROVIDER REJECTED', [
                'provider' => $provider,
                'error' => $providerError,
            ]);

            return redirect()->away(
                $frontendUrl
                    . '/login?oauth_error='
                    . urlencode('Bạn đã hủy hoặc từ chối đăng nhập.')
            );
        }

        $authorizationCode = (string) $request->query('code', '');

        if ($authorizationCode === '') {
            return redirect()->away(
                $frontendUrl
                    . '/login?oauth_error='
                    . urlencode('Không nhận được mã xác thực.')
            );
        }

        /*
     * Không ghi mã OAuth thật vào log.
     */
        $codeHash = substr(
            hash(
                'sha256',
                $provider . '|' . $authorizationCode
            ),
            0,
            16
        );

        $lockKey = 'oauth_callback_lock_' . $codeHash;
        $resultKey = 'oauth_callback_result_' . $codeHash;
        $providerDataKey =
            'oauth_provider_data_' . $codeHash;
        try {
            /*
         * Ngăn hai request callback dùng cùng một code.
         * Request thứ hai sẽ chờ request thứ nhất xử lý xong.
         */
            return Cache::lock($lockKey, 30)->block(
                10,
                function () use (
                    $provider,
                    $frontendUrl,
                    $codeHash,
                    $resultKey,
                    $providerDataKey
                ) {
                    /*
                 * Nếu callback này đã xử lý thành công,
                 * dùng lại URL kết quả, không gọi Facebook lần hai.
                 */
                    $cachedRedirect = Cache::get($resultKey);

                    if (
                        is_string($cachedRedirect) &&
                        $cachedRedirect !== ''
                    ) {
                        Log::info('OAUTH CALLBACK REUSED SAFELY', [
                            'provider' => $provider,
                            'code_hash' => $codeHash,
                        ]);

                        return redirect()->away(
                            $cachedRedirect
                        );
                    }

                    Log::info('OAUTH CALLBACK START', [
                        'provider' => $provider,
                        'code_hash' => $codeHash,
                    ]);

                    /*
                 * Chỉ gọi user() đúng một lần.
                 * Socialite tự đọc code từ request callback.
                 */
                    /*
 * Kiểm tra xem request trước đã đổi authorization code
 * và lưu thông tin provider hay chưa.
 */
                    $providerData = Cache::get(
                        $providerDataKey
                    );

                    if (!is_array($providerData)) {
                        /*
     * Lệnh user() chỉ được gọi đúng một lần
     * đối với authorization code mới.
     */
                        $socialUser = Socialite::driver($provider)
                            ->stateless()
                            ->user();

                        $providerData = [
                            'provider_id' => (string) $socialUser->getId(),

                            'name' => trim(
                                (string) (
                                    $socialUser->getName()
                                    ?: $socialUser->getNickname()
                                    ?: 'Khách hàng'
                                )
                            ),

                            'email' => trim(
                                (string) $socialUser->getEmail()
                            ),

                            'avatar' => $socialUser->getAvatar(),
                        ];

                        /*
     * Lưu ngay sau khi Facebook đổi code thành công.
     * Nếu phần database hoặc tạo token lỗi phía sau,
     * request tiếp theo vẫn dùng lại được dữ liệu này.
     */
                        Cache::put(
                            $providerDataKey,
                            $providerData,
                            now()->addMinutes(10)
                        );

                        Log::info('OAUTH PROVIDER DATA CACHED', [
                            'provider' => $provider,
                            'code_hash' => $codeHash,
                        ]);
                    } else {
                        Log::info('OAUTH PROVIDER DATA REUSED', [
                            'provider' => $provider,
                            'code_hash' => $codeHash,
                        ]);
                    }

                    $providerId = trim(
                        (string) (
                            $providerData['provider_id'] ?? ''
                        )
                    );

                    $name = trim(
                        (string) (
                            $providerData['name']
                            ?? 'Khách hàng'
                        )
                    );

                    $email = trim(
                        (string) (
                            $providerData['email'] ?? ''
                        )
                    );

                    $avatar =
                        $providerData['avatar'] ?? null;

                    /*
                 * Facebook có thể không trả email.
                 */
                    if (
                        $provider === 'facebook' &&
                        $email === '' &&
                        $providerId !== ''
                    ) {
                        $email =
                            $providerId . '@facebook.com';
                    }

                    if ($providerId === '') {
                        throw new RuntimeException(
                            'Không nhận được ID tài khoản '
                                . ucfirst($provider) . '.'
                        );
                    }

                    if ($email === '') {
                        throw new RuntimeException(
                            'Không nhận được email tài khoản '
                                . ucfirst($provider) . '.'
                        );
                    }

                    $providerColumn = $provider === 'google'
                        ? 'google_id'
                        : 'facebook_id';

                    if (!Schema::hasColumn('users', $providerColumn)) {
                        throw new RuntimeException(
                            "Bảng users chưa có cột {$providerColumn}."
                        );
                    }

                    /*
                     * Ưu tiên tìm theo provider ID, sau đó mới tìm theo email.
                     * Điều này tránh tạo trùng tài khoản và tránh gắn một
                     * provider ID cho nhầm người dùng.
                     */
                    $user = User::query()
                        ->where($providerColumn, $providerId)
                        ->first();

                    if (!$user) {
                        $user = User::findUserByEmail($email);
                    }

                    if ($user) {
                        $user->linkOAuthAccount(
                            $provider,
                            $providerId
                        );

                        $updates = [];

                        if (
                            trim((string) $user->name) === '' &&
                            $name !== ''
                        ) {
                            $updates['name'] = $name;
                        }

                        if (
                            empty($user->avatar) &&
                            !empty($avatar) &&
                            Schema::hasColumn('users', 'avatar')
                        ) {
                            $updates['avatar'] = $avatar;
                        }

                        if ($updates !== []) {
                            $user->forceFill($updates)->saveOrFail();
                        }

                        $user->refresh();
                    } else {
                        $user = User::createOAuthUser(
                            $email,
                            $name,
                            $provider,
                            $providerId,
                            $avatar
                        );
                    }

                    $this->syncSocialProfile(
                        $user,
                        $name,
                        is_string($avatar) ? $avatar : null
                    );

                    /*
                     * Chỉ tạo token qua một đường duy nhất để không còn lỗi
                     * static/instance giữa AuthController và User model.
                     */
                    $token = $this->issueToken($user);

                    if ($token === '') {
                        throw new RuntimeException(
                            'Không thể tạo token đăng nhập.'
                        );
                    }

        
                    $targetUrl =
                        $frontendUrl
                        . '/social-auth?token='
                        . urlencode($token);

                    /*
                 * Lưu kết quả ngắn hạn để callback trùng
                 * không đổi cùng code với Facebook lần nữa.
                 */
                    Cache::put(
                        $resultKey,
                        $targetUrl,
                        now()->addMinutes(10)
                    );

                    Log::info('OAUTH CALLBACK SUCCESS', [
                        'provider' => $provider,
                        'code_hash' => $codeHash,
                        'user_id' => $user->id,
                    ]);

                    return redirect()->away($targetUrl);
                }
            );
        } catch (Throwable $error) {
            Log::error('OAUTH CALLBACK ERROR', [
                'provider' => $provider,
                'code_hash' => $codeHash,
                'message' => $error->getMessage(),
            ]);

            /*
         * Có thể request đầu đã thành công,
         * nhưng request trùng vừa bị Facebook từ chối.
         */
            $cachedRedirect = Cache::get($resultKey);

            if (
                is_string($cachedRedirect) &&
                $cachedRedirect !== ''
            ) {
                return redirect()->away($cachedRedirect);
            }

            $errorMessage = strtolower($error->getMessage());

            if (str_contains($errorMessage, 'authorization code has been used')) {
                $message = 'Phiên đăng nhập đã hết hiệu lực. '
                    . 'Vui lòng bấm đăng nhập lại một lần.';
            } elseif (
                str_contains($errorMessage, 'access_denied') ||
                str_contains($errorMessage, 'permission') ||
                str_contains($errorMessage, 'blocked')
            ) {
                $message = 'Tài khoản chưa được cấp quyền đăng nhập bằng '
                    . ucfirst($provider) . '.';
            } else {
                $message = 'Không thể xác thực bằng '
                    . ucfirst($provider) . '.';
            }

            return redirect()->away(
                $frontendUrl
                    . '/login?oauth_error='
                    . urlencode($message)
            );
        }
    }

    /* ================================================================
     * THÔNG TIN TÀI KHOẢN
     * ================================================================ */

    public function requestAccountPage(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $userData = $this->serializeUser($user);

        return response()->json([
            'success' => true,
            'user' => $userData,
            'data' => [
                'user' => $userData,
            ],
        ]);
    }

    public function submitUpdateRequest(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $name = trim((string) $request->input('name'));
        $email = trim((string) $request->input('email'));
        $newInfo = $request->all();

        if (!$this->validateNotEmpty([$name, $email])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        if (!$this->validateInfoFormat($newInfo)) {
            return response()->json([
                'success' => false,
                'message' => 'Thông tin không hợp lệ',
            ], 422);
        }

        if (User::checkEmailExists($email, $user->id)) {
            return response()->json([
                'success' => false,
                'message' => 'Email đã được sử dụng',
            ], 422);
        }

        try {
            DB::transaction(function () use ($request, $user, $name, $email): void {
                $user->updateUserInfo([
                    'name' => $name,
                    'email' => $email,
                ]);

                $profileData = [
                    'full_name' => $request->input('full_name', $name),
                    'phone' => $request->input('phone'),
                    'gender' => $request->input('gender'),
                    'birth_date' => $request->input('birth_date'),
                ];

                if ($request->filled('avatar')) {
                    $profileData['avatar_url'] = $request->input('avatar');
                    $profileData['avatar_custom'] = true;
                }

                UserProfile::updateOrCreate(
                    ['user_id' => $user->id],
                    $profileData
                );

                if ($request->filled('address')) {
                    Address::updateOrCreate(
                        [
                            'user_id' => $user->id,
                            'is_default' => 1,
                        ],
                        [
                            'receiver_name' => $request->input('receiver_name', $name),
                            'phone' => $request->input('phone'),
                            'address_line' => $request->input('address'),
                            'is_default' => 1,
                        ]
                    );
                }
            });

            $user->refresh();
            $userData = $this->serializeUser($user);

            return response()->json([
                'success' => true,
                'message' => 'Cập nhật thành công',
                'user' => $userData,
                'data' => [
                    'user' => $userData,
                ],
            ]);
        } catch (Throwable $error) {
            Log::error('UPDATE PROFILE ERROR', [
                'user_id' => $user->id,
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể cập nhật tài khoản',
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated',
            ], 401);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $avatarUrl = asset('storage/' . $path);

        $profile = UserProfile::firstOrNew(['user_id' => $user->id]);
        $profile->avatar_url = $avatarUrl;
        $profile->avatar_custom = true;

        if (!$profile->full_name) {
            $profile->full_name = $user->name;
        }

        $profile->save();

        return response()->json([
            'success' => true,
            'avatar_url' => $avatarUrl,
            'avatar_custom' => (bool) $profile->avatar_custom,
        ]);
    }

    /* ================================================================
     * ĐỔI MẬT KHẨU / TOKEN / ĐĂNG XUẤT
     * ================================================================ */

    public function submitChangePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $oldPwd = (string) $request->input(
            'current_password',
            $request->input('old_password')
        );
        $newPwd = (string) $request->input(
            'password',
            $request->input('new_password')
        );
        $confirmPwd = (string) $request->input(
            'password_confirmation',
            $request->input('confirm_password')
        );

        if (!$this->validateNotEmpty([$oldPwd, $newPwd, $confirmPwd])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        if (!$this->validatePasswordMatch($newPwd, $confirmPwd)) {
            return response()->json([
                'success' => false,
                'message' => 'Xác nhận mật khẩu không khớp',
            ], 422);
        }

        if (!$this->verifyUserPassword($user, $oldPwd)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu cũ không chính xác',
            ], 400);
        }

        if (!$this->validateNewPassword($newPwd)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu mới không hợp lệ',
            ], 422);
        }

        if (method_exists($user, 'updatePassword')) {
            $user->updatePassword($newPwd);
        } else {
            $user->password = Hash::make($newPwd);
            $user->save();
        }

        if (method_exists($user, 'invalidateAllSessions')) {
            $user->invalidateAllSessions();
        } else {
            $this->revokeToken($user);
        }

        return response()->json([
            'success' => true,
            'message' => 'Đổi mật khẩu thành công',
            'requires_relogin' => true,
        ]);
    }

    public function requestLogout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user instanceof User) {
            $this->revokeToken($user);
        }


        return response()->json([
            'success' => true,
            'message' => 'Đã đăng xuất',
        ]);
    }

    public function refreshToken(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $token = $this->issueToken($user);

        return response()->json([
            'success' => true,
            'message' => 'Làm mới token thành công',
            'token' => $token,
            'access_token' => $token,
            'token_type' => 'Bearer',
            'data' => [
                'access_token' => $token,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    /* ================================================================
     * PRIVATE HELPERS
     * ================================================================ */

    private function normalizeProvider(string $provider): ?string
    {
        $provider = strtolower(trim($provider));

        return in_array($provider, ['google', 'facebook'], true)
            ? $provider
            : null;
    }

    private function validateOAuthConfiguration(string $provider): ?JsonResponse
    {
        $config = (array) config('services.' . $provider, []);
        $missing = [];

        foreach (['client_id', 'client_secret', 'redirect'] as $key) {
            if (trim((string) ($config[$key] ?? '')) === '') {
                $missing[] = $key;
            }
        }

        if ($missing === []) {
            return null;
        }

        Log::error('OAUTH CONFIG MISSING', [
            'provider' => $provider,
            'missing' => $missing,
        ]);

        return response()->json([
            'success' => false,
            'message' => 'Cấu hình ' . ucfirst($provider) . ' OAuth chưa đầy đủ',
            'missing' => config('app.debug') ? $missing : null,
        ], 500);
    }

    private function redirectOAuthError(string $message): RedirectResponse|JsonResponse
    {
        $frontendUrl = rtrim((string) config('app.frontend_url'), '/');

        if ($frontendUrl === '') {
            return response()->json([
                'success' => false,
                'message' => $message,
            ], 500);
        }

        return redirect()->away(
            $frontendUrl . '/login?oauth_error=' . rawurlencode($message)
        );
    }

    private function syncSocialProfile(User $user, ?string $fullName, ?string $avatar): void
    {
        try {
            $profile = UserProfile::firstOrNew(['user_id' => $user->id]);

            if (!$profile->full_name && $fullName) {
                $profile->full_name = $fullName;
            }

            if (!$profile->avatar_custom && $avatar) {
                $profile->avatar_url = $avatar;
            }

            if (!$profile->exists && !$profile->avatar_custom) {
                $profile->avatar_custom = false;
            }

            $profile->save();
        } catch (Throwable $error) {
            // Không làm hỏng đăng nhập chỉ vì bảng profile có dữ liệu cũ khác cấu trúc.
            Log::warning('SYNC SOCIAL PROFILE ERROR', [
                'user_id' => $user->id,
                'message' => $error->getMessage(),
            ]);
        }
    }

    private function issueToken(User $user): string
    {
        if (!Schema::hasColumn('users', 'api_token')) {
            throw new RuntimeException(
                'Bảng users chưa có cột api_token.'
            );
        }

        /*
         * createSession() là instance method của đối tượng $user.
         */
        $token = $user->createSession();

        if (trim($token) === '') {
            throw new RuntimeException(
                'User model không tạo được token đăng nhập.'
            );
        }

        return $token;
    }

    private function revokeToken(User $user): void
    {
        if (!Schema::hasColumn('users', 'api_token')) {
            return;
        }

        $user->clearToken();
    }

    private function serializeUser(User $user): array
    {
        try {
            $user->loadMissing(['profile', 'addresses']);
        } catch (Throwable $error) {
            Log::warning('LOAD USER RELATION ERROR', [
                'user_id' => $user->id,
                'message' => $error->getMessage(),
            ]);
        }

        $profile = $user->relationLoaded('profile') ? $user->profile : null;
        $addresses = $user->relationLoaded('addresses') ? $user->addresses : collect();
        $defaultAddress = $addresses->where('is_default', 1)->first()
            ?? $addresses->first();

        return [
            'id' => $user->id,
            'name' => $profile?->full_name ?: $user->name,
            'email' => $user->email,
            'role_id' => (int) ($user->role_id ?? 2),
            'is_active' => (bool) ($user->is_active ?? true),
            'avatar' => $profile?->avatar_url ?: ($user->avatar ?? null),
            'avatar_url' => $profile?->avatar_url ?: ($user->avatar ?? null),
            'full_name' => $profile?->full_name,
            'phone' => $profile?->phone,
            'gender' => $profile?->gender,
            'birth_date' => $profile?->birth_date,
            'address' => $defaultAddress?->address_line,
            'receiver_name' => $defaultAddress?->receiver_name,
        ];
    }

    private function verifyUserPassword(User $user, string $password): bool
    {
        if (method_exists($user, 'verifyPassword')) {
            return (bool) $user->verifyPassword($password);
        }

        return Hash::check($password, (string) $user->password);
    }

    private function isUserActive(User $user): bool
    {
        if (method_exists($user, 'isActive')) {
            return (bool) $user->isActive();
        }

        return !Schema::hasColumn('users', 'is_active')
            || (bool) $user->is_active;
    }

    private function validateNotEmpty(array $fields): bool
    {
        foreach ($fields as $field) {
            if ($field === null || trim((string) $field) === '') {
                return false;
            }
        }

        return true;
    }

    private function validateEmailFormat(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }

    private function validatePasswordStrength(string $password): bool
    {
        return strlen($password) >= 8
            && preg_match('/[A-Z]/', $password)
            && preg_match('/[a-z]/', $password)
            && preg_match('/[0-9]/', $password)
            && preg_match('/[\W_]/', $password);
    }

    private function validatePasswordMatch(string $password, ?string $confirmPassword): bool
    {
        return hash_equals($password, (string) $confirmPassword);
    }

    private function encryptPassword(string $password): string
    {
        if (method_exists(User::class, 'encryptPassword')) {
            return (string) User::encryptPassword($password);
        }

        return Hash::make($password);
    }

    private function validateInfoFormat(array $newInfo): bool
    {
        if (!empty($newInfo['email']) && !$this->validateEmailFormat((string) $newInfo['email'])) {
            return false;
        }

        if (!empty($newInfo['phone']) && !preg_match('/^[0-9+\s()-]{8,20}$/', (string) $newInfo['phone'])) {
            return false;
        }

        if (!empty($newInfo['gender']) && !in_array($newInfo['gender'], ['male', 'female', 'other'], true)) {
            return false;
        }

        if (!empty($newInfo['birth_date']) && strtotime((string) $newInfo['birth_date']) === false) {
            return false;
        }

        return true;
    }

    private function validateNewPassword(string $newPwd): bool
    {
        return $this->validatePasswordStrength($newPwd);
    }
}