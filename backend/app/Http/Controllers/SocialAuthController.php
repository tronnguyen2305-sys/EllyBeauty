<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

/**
 * ::C_DangKy / ::C_DangNhap (Controller) — phần "Đăng ký / Đăng nhập bằng
 * Google hoặc Facebook" trong 2 sơ đồ tuần tự (Trường hợp 2). Cả hai sơ đồ
 * dùng chung một luồng OAuth thật sự (redirect + callback) nên các bước
 * initiateOAuthRegistration/initiateOAuthLogin và handleOAuthCallback được
 * gộp lại đây, không tách thành 4 controller riêng.
 * Boundary (View): Register.jsx / Login.jsx (nút Google, Facebook).
 * Entity: App\Models\User (::E_TaiKhoan).
 */
class SocialAuthController extends Controller
{
    /** Bước 27/25: initiateOAuthRegistration(provider) / initiateOAuthLogin(provider) — Google */
    public function redirectGoogle()
    {
        return $this->initiateOAuth('google');
    }

    /** Bước 27/25: initiateOAuthRegistration(provider) / initiateOAuthLogin(provider) — Facebook */
    public function redirectFacebook()
    {
        return $this->initiateOAuth('facebook');
    }

    /** Bước 27/25: initiateOAuthRegistration/initiateOAuthLogin (self-call chung, chuyển hướng đến trang xác thực bên thứ 3) */
    private function initiateOAuth(string $provider)
    {
        $driver = Socialite::driver($provider)->stateless();

        // Facebook: giữ nguyên hành vi cũ - không yêu cầu scope 'email'
        // (app Facebook chưa được duyệt quyền này, yêu cầu sẽ báo lỗi
        // "Invalid Scopes: email").
        if ($provider === 'facebook') {
            $driver->setScopes([]);
        }

        return $driver->redirect();
    }

    /** Bước 31/29: handleOAuthCallback(authCode, provider) — Google */
    public function googleCallback()
    {
        return $this->handleOAuthCallback('google');
    }

    /** Bước 31/29: handleOAuthCallback(authCode, provider) — Facebook */
    public function facebookCallback()
    {
        return $this->handleOAuthCallback('facebook');
    }

    /**
     * Bước 31/29: handleOAuthCallback(authCode, provider)
     * Gộp luồng của cả 2 sơ đồ (Đăng ký OAuth và Đăng nhập OAuth):
     * - exchangeCodeForToken / fetchUserInfo (Đăng nhập)
     * - Gọi API bên thứ ba lấy thông tin tài khoản -> fetchAccountInfoFromProvider (Đăng ký)
     * - findUserByEmail / checkEmailExists -> ::E_TaiKhoan
     * - Tài khoản/Email chưa tồn tại -> createNewUser / createOAuthUser -> ::E_TaiKhoan
     * - Email đã tồn tại -> linkOAuthAccount -> ::E_TaiKhoan
     * - createSession -> ::E_TaiKhoan
     */
    private function handleOAuthCallback(string $provider)
    {
        // Bước 30 (Đăng nhập): exchangeCodeForToken(authCode) (self-call)
        $providerUser = $this->exchangeCodeForToken($provider);

        // Bước 33 (Đăng ký) / Bước 31 (Đăng nhập): fetchAccountInfoFromProvider / fetchUserInfo (self-call)
        $accountInfo = $this->fetchAccountInfoFromProvider($providerUser, $provider);

        $providerId = $accountInfo['provider_id'];
        $name = $accountInfo['name'];
        $email = $accountInfo['email'];
        $avatar = $accountInfo['avatar'];
        $field = $provider === 'google' ? 'google_id' : 'facebook_id';

        // Bước 34/32: checkEmailExists(email) / findUserByEmail(email) -> ::E_TaiKhoan
        $user = User::where($field, $providerId)->orWhere('email', $email)->first();

        if ($user) {
            // Bước 35: return true
            // Bước 36: linkOAuthAccount(userId, provider, provider_id) -> ::E_TaiKhoan
            $user->linkOAuthAccount($provider, $providerId);
            if (!$user->name) {
                $user->update(['name' => $name]);
            }
            // Bước 37: Liên kết tài khoản thành công
        } else {
            // Bước 40: return false
            // Bước 41/34: createOAuthUser(email, name, provider, provider_id) / createNewUser(name, email, provider) -> ::E_TaiKhoan
            $user = User::createOAuthUser($email, $name, $provider, $providerId);
            // Bước 35: UserAccount mới
        }

        $this->syncSocialProfile($user, $name, $avatar);

        // Bước 42/36: createSession(userId) -> ::E_TaiKhoan
        return $this->redirectWithToken($user);
    }

    /** Bước 30: exchangeCodeForToken(authCode) (self-call) */
    private function exchangeCodeForToken(string $provider)
    {
        return Socialite::driver($provider)->stateless()->user();
    }

    /** Bước 31/33: fetchUserInfo(accessToken, provider) / fetchAccountInfoFromProvider(authCode, provider) (self-call) */
    private function fetchAccountInfoFromProvider($providerUser, string $provider): array
    {
        if ($provider === 'google') {
            $avatar = $providerUser->getAvatar();
            if ($avatar) {
                $avatar = str_replace('s96-c', 's200-c', $avatar);
            }

            return [
                'provider_id' => $providerUser->getId(),
                'name' => $providerUser->getName(),
                'email' => $providerUser->getEmail(),
                'avatar' => $avatar,
            ];
        }

        // facebook
        $id = $providerUser->getId();

        return [
            'provider_id' => $id,
            'name' => $providerUser->getName(),
            'email' => $providerUser->getEmail() ?: $id . '@facebook.com',
            'avatar' => $providerUser->getAvatar(),
        ];
    }

    private function syncSocialProfile(User $user, ?string $fullName, ?string $socialAvatar): void
    {
        $profile = UserProfile::firstOrNew([
            'user_id' => $user->id,
        ]);

        if (!$profile->exists) {
            $profile->full_name = $fullName ?: $user->name;
            $profile->avatar_url = $socialAvatar ?: $user->avatar;
            $profile->avatar_custom = false;
        } else {
            if (!$profile->full_name) {
                $profile->full_name = $fullName ?: $user->name;
            }

            if (!$profile->avatar_custom && $socialAvatar) {
                $profile->avatar_url = $socialAvatar;
            }
        }

        $profile->save();
    }

    private function redirectWithToken(User $user)
    {
        if (method_exists($user, 'clearToken')) {
            $user->clearToken();
        }

        // createSession(userId) -> ::E_TaiKhoan
        $token = $user->createSession();

        $user->load(['profile', 'addresses']);

        $defaultAddress = $user->addresses->where('is_default', 1)->first()
            ?? $user->addresses->first();

        $avatar = $user->profile?->avatar_url ?: $user->avatar;

        $userData = [
            'id' => $user->id,
            'name' => $user->profile?->full_name ?: $user->name,
            'email' => $user->email,
            'avatar' => $avatar,
            'full_name' => $user->profile?->full_name,
            'phone' => $user->profile?->phone,
            'gender' => $user->profile?->gender,
            'birth_date' => $user->profile?->birth_date,
            'address' => $defaultAddress?->address_line,
            'receiver_name' => $defaultAddress?->receiver_name,
        ];

        $encodedUser = base64_encode(json_encode($userData));

        return redirect('http://localhost:5173/oauth-success?' . http_build_query([
            'token' => $token,
            'access_token' => $token,
            'token_type' => 'Bearer',
            'user' => $encodedUser,
        ]));
    }
}
