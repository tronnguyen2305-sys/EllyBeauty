<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;

class LanguageController extends Controller
{
    /**
     * Lấy danh sách ngôn ngữ hỗ trợ
     */
    public function index()
    {
        return response()->json([
            'supported' => ['vi', 'en'],
            'current'   => App::getLocale(),
            'default'   => 'vi',
        ]);
    }

    /**
     * Đặt ngôn ngữ (nếu dùng session thay vì header)
     */
    public function setLanguage(Request $request)
    {
        $lang = $request->input('lang');
        $supported = ['vi', 'en'];

        if (!in_array($lang, $supported)) {
            return response()->json([
                'success' => false,
                'message' => __('message.general.bad_request'),
            ], 400);
        }

        $request->session()->put('locale', $lang);
        App::setLocale($lang);

        return response()->json([
            'success'  => true,
            'language' => $lang,
            'message'  => __('message.general.success'),
        ]);
    }
}