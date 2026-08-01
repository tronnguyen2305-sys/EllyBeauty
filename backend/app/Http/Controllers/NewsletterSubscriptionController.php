<?php

namespace App\Http\Controllers;

use App\Models\NewsletterSubscriber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class NewsletterSubscriptionController extends Controller
{
    /**
     * Lưu email đăng ký nhận ưu đãi từ Footer.
     */
    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:191'],
            'locale' => ['nullable', 'in:vi,en'],
            'source' => ['nullable', 'string', 'max:50'],
        ], [
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'email.max' => 'Email không được vượt quá 191 ký tự.',
            'locale.in' => 'Ngôn ngữ không hợp lệ.',
        ]);

        $email = Str::lower(trim($validated['email']));

        $subscriber = NewsletterSubscriber::query()
            ->where('email', $email)
            ->first();

        if ($subscriber) {
            $subscriber->forceFill([
                'locale' => $validated['locale'] ?? $subscriber->locale ?? 'vi',
                'source' => $validated['source'] ?? $subscriber->source ?? 'footer',
                'is_active' => true,
                'subscribed_at' => $subscriber->subscribed_at ?? now(),
            ])->save();

            return response()->json([
                'success' => true,
                'already_subscribed' => true,
                'message' => 'Email này đã đăng ký nhận ưu đãi trước đó.',
                'data' => [
                    'email' => $subscriber->email,
                ],
            ]);
        }

        $subscriber = NewsletterSubscriber::create([
            'email' => $email,
            'locale' => $validated['locale'] ?? 'vi',
            'source' => $validated['source'] ?? 'footer',
            'is_active' => true,
            'subscribed_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'already_subscribed' => false,
            'message' => 'Đăng ký nhận ưu đãi thành công.',
            'data' => [
                'email' => $subscriber->email,
            ],
        ], 201);
    }
}
