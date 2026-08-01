<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;


class UserVoucher extends Model
{
    protected $table = 'user_vouchers';
    protected $primaryKey = 'id';

    public $incrementing = true;

    protected $keyType = 'int';

    public $timestamps = false;
    protected $casts = [
        'is_used' => 'boolean',
        'used_at' => 'datetime',
        'received_at' => 'datetime',
    ];

    protected $fillable = [
        'user_id',
        'voucher_id',
        'is_used',
        'used_at',
        'received_at',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
    public function voucher()
    {
        return $this->belongsTo(Voucher::class,'voucher_id');
    }
}