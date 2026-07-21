<?php

use App\Http\Middleware\AuthenticateApiToken;
use App\Http\Middleware\LanguageMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        /*
        |--------------------------------------------------------------------------
        | Middleware ngôn ngữ cho toàn bộ API
        |--------------------------------------------------------------------------
        */
        $middleware->appendToGroup('api', LanguageMiddleware::class);

        /*
        |--------------------------------------------------------------------------
        | Middleware alias
        |--------------------------------------------------------------------------
        */
        $middleware->alias([
            'auth.api' => AuthenticateApiToken::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })
    ->create();