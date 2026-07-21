<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $table = 'payments';

    protected $fillable = [
        'order_id',
        'method_id',
        'provider',
        'transaction_ref',
        'provider_transaction_id',
        'amount',
        'status',
        'payment_url',
        'qr_url',
        'bank_transfer_content',
        'expires_at',
        'paid_at',
        'inventory_released_at',
        'raw_response',
    ];

    protected $casts = [
        'amount' => 'float',
        'expires_at' => 'datetime',
        'paid_at' => 'datetime',
        'inventory_released_at' => 'datetime',
    ];

    public function method()
    {
        return $this->belongsTo(PaymentMethod::class, 'method_id');
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
