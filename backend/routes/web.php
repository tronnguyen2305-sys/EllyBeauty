<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\SocialAuthController;
Route::get('/', function () {
    return response()->json([
        'success' => true,
        'message' => 'Elly Beauty API is running',
    ]);
});

Route::get(
    '/auth/google',
    [SocialAuthController::class, 'redirectGoogle']
);

Route::get(
    '/auth/google/callback',
    [SocialAuthController::class, 'googleCallback']
);


Route::get(
    '/auth/facebook',
    [SocialAuthController::class, 'redirectFacebook']
);

Route::get(
    '/auth/facebook/callback',
    [SocialAuthController::class, 'facebookCallback']
);