<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Hash;
use App\Models\UserProfile;
use App\Models\Address;
use Illuminate\Support\Facades\Schema;
class User extends Authenticatable
{
    use HasFactory, Notifiable;
    protected $fillable = [
        'name',
        'email',
        'password',
        'role_id',
        'is_active',
        'google_id',
        'facebook_id',
        'avatar',
        'api_token',
    ];


    protected $hidden = [
        'password',
        'remember_token',
        'api_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'is_active' => 'boolean',
    ];

    public function generateToken(): string
    {
        $this->api_token = Str::random(60);
        $this->save();
        return $this->api_token;
    }


    public function clearToken(): void
    {
        $this->api_token = null;
        $this->save();
    }

    public function isActive(): bool
    {
        return $this->is_active === true;
    }
    public function profile()
    {
        return $this->hasOne(UserProfile::class, 'user_id', 'id');
    }

    public function addresses()
    {
        return $this->hasMany(Address::class, 'user_id', 'id');
    }

    // ======================================================================
    // ::E_TaiKhoan (Entity) - các phương thức thao tác dữ liệu tài khoản,
    // đặt tên khớp 100% với sơ đồ tuần tự Đăng ký / Đăng nhập /
    // Đổi mật khẩu / Cập nhật tài khoản / Đăng xuất.
    // ======================================================================

    /** checkEmailExists(email) -> Sơ đồ Đăng ký / Cập nhật tài khoản */
    public static function checkEmailExists(string $email, ?int $exceptUserId = null): bool
    {
        $query = static::where('email', $email);
        if ($exceptUserId) {
            $query->where('id', '!=', $exceptUserId);
        }
        return $query->exists();
    }

    /** encryptPassword(password) -> Sơ đồ Đăng ký */
    public static function encryptPassword(string $password): string
    {
        return Hash::make($password);
    }

    /** createUser(email, hashedPassword) -> Sơ đồ Đăng ký */
    public static function createUser(string $email, string $hashedPassword, array $extra = []): self
    {
        return static::create(array_merge([
            'name' => $extra['name'] ?? explode('@', $email)[0],
            'email' => $email,
            'password' => $hashedPassword,
            'role_id' => 2,
            'is_active' => true,
        ], $extra));
    }

    /** findUserByEmail(email) -> Sơ đồ Đăng nhập */
    public static function findUserByEmail(string $email): ?self
    {
        return static::where('email', $email)->first();
    }

    /** verifyPassword(password, hashedPassword) -> Sơ đồ Đăng nhập */
    public function verifyPassword(string $password): bool
    {
        return Hash::check($password, $this->password);
    }

    /** verifyOldPassword(username, oldPwd) -> Sơ đồ Đổi mật khẩu */
    public function verifyOldPassword(string $oldPwd): bool
    {
        return Hash::check($oldPwd, $this->password);
    }

    /** updatePassword(username, newPwd) -> Sơ đồ Đổi mật khẩu */
    public function updatePassword(string $newPwd): bool
    {
        $this->password = Hash::make($newPwd);
        return $this->save();
    }

    /** invalidateAllSessions(username) -> Sơ đồ Đổi mật khẩu */
    public function invalidateAllSessions(): bool
    {
        $this->api_token = null;
        return $this->save();
    }

    /** getUserInfo(userId) -> Sơ đồ Cập nhật tài khoản */
    public static function getUserInfo(int $userId): ?self
    {
        return static::with(['profile', 'addresses'])->find($userId);
    }

    /** updateUserInfo(userId, newInfo) -> Sơ đồ Cập nhật tài khoản */
    public function updateUserInfo(array $newInfo): bool
    {
        return $this->update($newInfo);
    }

    /** deleteSession(sessionId) -> Sơ đồ Đăng xuất */
    public function deleteSession(): bool
    {
        $this->api_token = null;
        return $this->save();
    }

    /** getAccountInfo(userId) -> Sơ đồ Xem mã giảm giá (Thông tin tài khoản) */
    public static function getAccountInfo(int $userId): ?self
    {
        return static::with(['profile', 'addresses'])->find($userId);
    }

    /** linkOAuthAccount(userId, provider, provider_id) -> Sơ đồ Đăng ký OAuth */
    public static function linkOAuthAccount(
        int $userId,
        string $provider,
        string $providerId
    ): bool {
        if (!in_array($provider, ['google', 'facebook'], true)) {
            return false;
        }

        $column = $provider === 'google'
            ? 'google_id'
            : 'facebook_id';

        if (!Schema::hasColumn('users', $column)) {
            return false;
        }

        return (bool) static::where('id', $userId)
            ->update([
                $column => $providerId,
            ]);
    }

    /** createOAuthUser(email, name, provider, provider_id) -> Sơ đồ Đăng ký OAuth */
    public static function createOAuthUser(string $email, ?string $name, string $provider, string $providerId): self
    {
        $field = $provider === 'google' ? 'google_id' : 'facebook_id';
        return static::create([
            'name' => $name ?: explode('@', $email)[0],
            'email' => $email,
            $field => $providerId,
            'password' => Hash::make(Str::random(32)),
            'role_id' => 2,
            'is_active' => true,
        ]);
    }

    /** createNewUser(name, email, provider) -> Sơ đồ Đăng nhập OAuth */
    public static function createNewUser(?string $name, string $email, string $provider, ?string $providerId = null): self
    {
        $field = $provider === 'google' ? 'google_id' : 'facebook_id';
        return static::create(array_filter([
            'name' => $name ?: explode('@', $email)[0],
            'email' => $email,
            $field => $providerId,
            'password' => Hash::make(Str::random(32)),
            'role_id' => 2,
            'is_active' => true,
        ]));
    }

    /** createSession(userId) -> Sơ đồ Đăng nhập OAuth / Đăng nhập thường */
    public function createSession(): string
    {
        return $this->generateToken();
    }

    /** getDiscountCodes(userId) -> Sơ đồ Xem mã giảm giá */
    public static function getDiscountCodes(int $userId)
    {
        return UserVoucher::with('voucher')
            ->where('user_id', $userId)
            ->where('is_used', 0)
            ->orderBy('received_at', 'desc')
            ->get();
    }

    /** validateDiscountCode(discountCode) -> Sơ đồ Xem mã giảm giá */
    public static function validateDiscountCode(int $userId, string $discountCode): array
    {
        $voucher = Voucher::where('code', $discountCode)->first();

        if (!$voucher) {
            return ['valid' => false, 'message' => 'Mã giảm giá không hợp lệ hoặc đã hết hạn'];
        }

        $isExpired = $voucher->expired_at && now()->greaterThan($voucher->expired_at);
        $isActive = (bool) $voucher->is_active;
        $hasRemaining = $voucher->quantity === null || $voucher->used_count < $voucher->quantity;

        $ownsVoucher = UserVoucher::where('user_id', $userId)
            ->where('voucher_id', $voucher->id)
            ->where('is_used', 0)
            ->exists();

        if ($isExpired || !$isActive || !$hasRemaining || !$ownsVoucher) {
            return ['valid' => false, 'message' => 'Mã giảm giá không hợp lệ hoặc đã hết hạn', 'voucher' => $voucher];
        }

        return ['valid' => true, 'message' => 'Áp dụng mã giảm giá thành công', 'voucher' => $voucher];
    }
}
