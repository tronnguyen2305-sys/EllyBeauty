<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductColor extends Model
{
    protected $table = 'product_colors';

    protected $fillable = [
        'product_id',
        'shade_code',
        'color_name',
        'color_hex',
        'finish',
        'opacity',
        'gloss_strength',
        'is_active',
        'display_order',
    ];

    protected $casts = [
        'product_id' => 'integer',
        'opacity' => 'float',
        'gloss_strength' => 'float',
        'is_active' => 'boolean',
        'display_order' => 'integer',
    ];


    public $timestamps = false;

    public function product()
    {
        return $this->belongsTo(
            Product::class,
            'product_id'
        );
    }
}