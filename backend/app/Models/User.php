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
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Carbon\CarbonInterface;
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
        if (!Schema::hasColumn($this->getTable(), 'api_token')) {
            throw new \RuntimeException(
                'Bảng users chưa có cột api_token.'
            );
        }

        $token = Str::random(80);

        $this->forceFill([
            'api_token' => $token,
        ])->saveOrFail();

        return $token;
    }


    public function clearToken(): void
    {
        if (!Schema::hasColumn($this->getTable(), 'api_token')) {
            return;
        }

        $this->forceFill([
            'api_token' => null,
        ])->saveOrFail();
    }

    public function isActive(): bool
    {
        return !Schema::hasColumn($this->getTable(), 'is_active')
            || (bool) $this->is_active;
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
        if (!Schema::hasColumn($this->getTable(), 'api_token')) {
            return true;
        }

        $this->forceFill([
            'api_token' => null,
        ]);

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
        if (!Schema::hasColumn($this->getTable(), 'api_token')) {
            return true;
        }

        $this->forceFill([
            'api_token' => null,
        ]);

        return $this->save();
    }

    /** getAccountInfo(userId) -> Sơ đồ Xem mã giảm giá (Thông tin tài khoản) */
    public static function getAccountInfo(int $userId): ?self
    {
        return static::with(['profile', 'addresses'])->find($userId);
    }

    /** findUserById(userId) -> Sơ đồ Reset password */
    public static function findUserById(int $userId): ?self
    {
        return static::find($userId);
    }

    /**
     * saveResetToken(userId, token, expiry) -> Sơ đồ Reset password.
     * Token truyền vào đây phải là token đã được băm bằng Hash::make().
     */
    public static function saveResetToken(
        int $userId,
        string $hashedToken,
        CarbonInterface $expiresAt
    ): bool {
        $user = static::find($userId);

        if (!$user) {
            return false;
        }

        return DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'user_id' => $user->id,
                'token' => $hashedToken,
                'created_at' => now(),
                'expires_at' => $expiresAt,
            ]
        );
    }

    /** checkResetToken(token) -> Sơ đồ Reset password */
    public static function checkResetToken(string $email, string $plainToken): bool
    {
        $record = DB::table('password_reset_tokens')
            ->where('email', $email)
            ->first();

        if (!$record || !$record->token) {
            return false;
        }

        $expiresAt = $record->expires_at
            ? Carbon::parse($record->expires_at)
            : Carbon::parse($record->created_at)->addMinutes(
                (int) config('auth.passwords.users.expire', 60)
            );

        if (now()->greaterThan($expiresAt)) {
            static::deleteResetToken($email);
            return false;
        }

        return Hash::check($plainToken, $record->token);
    }

    /** deleteResetToken(token) -> Sơ đồ Reset password */
    public static function deleteResetToken(string $email): int
    {
        return DB::table('password_reset_tokens')
            ->where('email', $email)
            ->delete();
    }

    /**
     * Xóa toàn bộ phiên cũ sau khi đặt lại mật khẩu.
     * Dự án đang đăng nhập bằng users.api_token, đồng thời vẫn xóa
     * session database và personal access token nếu các bảng tồn tại.
     */
    public function deleteAllSessions(): void
    {
        $this->invalidateAllSessions();

        if (Schema::hasTable('sessions')) {
            DB::table('sessions')->where('user_id', $this->id)->delete();
        }

        if (Schema::hasTable('personal_access_tokens')) {
            DB::table('personal_access_tokens')
                ->where('tokenable_type', static::class)
                ->where('tokenable_id', $this->id)
                ->delete();
        }

        if (Schema::hasColumn($this->getTable(), 'remember_token')) {
            $this->forceFill(['remember_token' => null])->saveOrFail();
        }
    }

    /** linkOAuthAccount(provider, provider_id) -> Liên kết OAuth */
    public function linkOAuthAccount(
        string $provider,
        string $providerId
    ): bool {
        $provider = strtolower(trim($provider));
        $providerId = trim($providerId);

        if (!in_array($provider, ['google', 'facebook'], true)) {
            throw new \InvalidArgumentException(
                'Nhà cung cấp OAuth không hợp lệ.'
            );
        }

        if ($providerId === '') {
            throw new \InvalidArgumentException(
                'Provider ID không được để trống.'
            );
        }

        $column = $provider === 'google'
            ? 'google_id'
            : 'facebook_id';

        if (!Schema::hasColumn($this->getTable(), $column)) {
            throw new \RuntimeException(
                "Bảng users chưa có cột {$column}."
            );
        }

        $owner = static::query()
            ->where($column, $providerId)
            ->where(
                $this->getKeyName(),
                '!=',
                $this->getKey()
            )
            ->first();

        if ($owner) {
            throw new \RuntimeException(
                'Tài khoản OAuth này đã được liên kết với người dùng khác.'
            );
        }

        $this->forceFill([
            $column => $providerId,
        ]);

        return $this->save();
    }

    /** createOAuthUser(email, name, provider, provider_id) -> Tạo user OAuth */
    public static function createOAuthUser(
        string $email,
        ?string $name,
        string $provider,
        string $providerId,
        ?string $avatar = null
    ): self {
        $provider = strtolower(trim($provider));
        $providerId = trim($providerId);
        $email = trim($email);

        if (!in_array($provider, ['google', 'facebook'], true)) {
            throw new \InvalidArgumentException(
                'Nhà cung cấp OAuth không hợp lệ.'
            );
        }

        if ($providerId === '') {
            throw new \InvalidArgumentException(
                'Provider ID không được để trống.'
            );
        }

        if ($email === '') {
            throw new \InvalidArgumentException(
                'Email OAuth không được để trống.'
            );
        }

        $field = $provider === 'google'
            ? 'google_id'
            : 'facebook_id';

        if (!Schema::hasColumn('users', $field)) {
            throw new \RuntimeException(
                "Bảng users chưa có cột {$field}."
            );
        }

        $data = [
            'name' => $name ?: explode('@', $email)[0],
            'email' => $email,
            $field => $providerId,
            'password' => Hash::make(Str::random(40)),
            'role_id' => 2,
            'is_active' => true,
        ];

        if (
            $avatar !== null &&
            $avatar !== '' &&
            Schema::hasColumn('users', 'avatar')
        ) {
            $data['avatar'] = $avatar;
        }

        return static::create($data);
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

        $isExpired = $voucher->expired_at
            && now()->greaterThan($voucher->expired_at);

        $isNotStarted = $voucher->start_date
            && now()->lessThan($voucher->start_date);

        $isActive = isset($voucher->is_active)
            ? (bool) $voucher->is_active
            : (bool) ($voucher->status ?? 1);

        $quantity = (int) ($voucher->quantity ?? 0);
        $usedCount = (int) ($voucher->used_count ?? 0);
        $hasRemaining = $quantity <= 0 || $usedCount < $quantity;

        $ownsVoucher = UserVoucher::where('user_id', $userId)
            ->where('voucher_id', $voucher->id)
            ->where('is_used', 0)
            ->exists();

        if ($isExpired || $isNotStarted || ! $isActive || ! $hasRemaining || ! $ownsVoucher) {
            return ['valid' => false, 'message' => 'Mã giảm giá không hợp lệ hoặc đã hết hạn', 'voucher' => $voucher];
        }

        return ['valid' => true, 'message' => 'Áp dụng mã giảm giá thành công', 'voucher' => $voucher];
    }
}