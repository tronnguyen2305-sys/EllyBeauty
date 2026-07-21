<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;


class UserProfile extends Model
{
    protected $table = 'user_profiles';
    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $keyType = 'int';
    protected $fillable = [
        'user_id',
        'full_name',
        'phone',
        'avatar_url',
        'gender',
        'birth_date',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }
}