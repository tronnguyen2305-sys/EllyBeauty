<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\BrandController;
use App\Http\Controllers\VoucherController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LanguageController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\UserVoucherController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\RecommendationController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\PromotionController;
use App\Http\Controllers\AcneAnalysisController;
use App\Http\Controllers\LipstickController;
use App\Http\Controllers\NewsletterSubscriptionController;
use App\Http\Controllers\Api\PublicPromotionController;
use App\Http\Controllers\ReviewController;
Route::get('/language',  [LanguageController::class, 'index']);
Route::post('/language', [LanguageController::class, 'setLanguage']);
Route::prefix('admin')->group(function () {
    /* Dashboard + Account vẫn giữ AdminController hiện tại */
    Route::get('/dashboard', [AdminController::class, 'dashboard']);

    Route::get('/users', [AdminController::class, 'users']);
    Route::post('/users', [AdminController::class, 'createUser']);
    Route::patch('/users/{id}', [AdminController::class, 'updateUser']);
    Route::delete('/users/{id}', [AdminController::class, 'deleteUser']);

    /* ======================= Product / Sản phẩm ======================= */
    Route::get('/products', [ProductController::class, 'loadProductPage']);
    Route::get('/products/list', [ProductController::class, 'getProductList']);
    Route::get('/products/categories', [ProductController::class, 'getCategories']);
    Route::get('/products/brands', [ProductController::class, 'getBrands']);
    Route::get('/products/search', [ProductController::class, 'searchProduct']);
    Route::post('/products/validate-images', [ProductController::class, 'validateImages']);
    Route::post('/products', [ProductController::class, 'submitProduct']);
    Route::get('/products/{productId}/delete-request', [ProductController::class, 'requestDeleteProduct']);
    Route::get('/products/{productId}', [ProductController::class, 'getProductDetail']);
    Route::post('/products/{productId}', [ProductController::class, 'submitUpdateProduct']);
    Route::patch('/products/{productId}', [ProductController::class, 'updateProduct']);
    Route::delete('/products/{productId}', [ProductController::class, 'confirmDeleteProduct']);

    /* ======================= Category / Danh mục ======================= */
    Route::get('/categories', [CategoryController::class, 'requestCategoryList']);
    Route::get('/categories/search/{keyword}', [CategoryController::class, 'searchCategory']);
    Route::get('/categories/{categoryId}/delete-check', [CategoryController::class, 'requestDeleteCategory']);
    Route::get('/categories/{categoryId}', [CategoryController::class, 'requestDetailCategory']);
    Route::post('/categories', [CategoryController::class, 'submitAddCategory']);
    Route::patch('/categories/{categoryId}', [CategoryController::class, 'submitUpdateCategory']);
    Route::delete('/categories/{categoryId}', [CategoryController::class, 'confirmDeleteCategory']);

    /* ======================= Brand / Thương hiệu ======================= */
    Route::get('/brands', [BrandController::class, 'requestBrandList']);
    Route::get('/brands/search/{keyword}', [BrandController::class, 'searchBrand']);
    Route::get('/brands/{brandId}/delete-check', [BrandController::class, 'requestDeleteBrand']);
    Route::get('/brands/{brandId}/edit', [BrandController::class, 'getBrand']);
    Route::get('/brands/{brandId}', [BrandController::class, 'requestDetailBrand']);
    Route::post('/brands', [BrandController::class, 'submitAddBrand']);
    Route::patch('/brands/{brandId}', [BrandController::class, 'submitUpdateBrand']);
    Route::delete('/brands/{brandId}', [BrandController::class, 'confirmDeleteBrand']);

    /* ======================= Promotion / Khuyến mãi ======================= */
    Route::get('/promotions/form/add', [PromotionController::class, 'openAddPromotionForm']);
    Route::get('/promotions/scope/{scopeType}', [PromotionController::class, 'loadScopeData']);
    Route::get('/promotions/search/{keyword}', [PromotionController::class, 'searchPromotion']);
    Route::get('/promotions/{promotionId}/delete-check', [PromotionController::class, 'requestDeletePromotion']);
    Route::get('/promotions/{promotionId}/edit', [PromotionController::class, 'getPromotion']);
    Route::get('/promotions/{promotionId}', [PromotionController::class, 'requestDetailPromotion']);
    Route::get('/promotions', [PromotionController::class, 'requestPromotionList']);
    Route::post('/promotions', [PromotionController::class, 'submitAddPromotion']);
    Route::patch('/promotions/{promotionId}', [PromotionController::class, 'submitUpdatePromotion']);
    Route::delete('/promotions/{promotionId}', [PromotionController::class, 'confirmDelete']);

    /* ======================= Voucher / Mã giảm giá ======================= */
    Route::get('/vouchers', [VoucherController::class, 'requestVoucherList']);
    Route::get('/vouchers/search/{keyword}', [VoucherController::class, 'searchVoucher']);
    Route::get('/vouchers/{voucherId}/edit', [VoucherController::class, 'getVoucher']);
    Route::get('/vouchers/{voucherId}', [VoucherController::class, 'requestDetailVoucher']);
    Route::post('/vouchers', [VoucherController::class, 'createVoucher']);
    Route::patch('/vouchers/{voucherId}', [VoucherController::class, 'submitUpdateVoucher']);
    Route::delete('/vouchers/{voucherId}', [VoucherController::class, 'deleteVoucher']);

    // Alias giữ tương thích với code cũ đang dùng /admin/coupons
    Route::get('/coupons', [VoucherController::class, 'requestVoucherList']);
    Route::get('/coupons/search/{keyword}', [VoucherController::class, 'searchVoucher']);
    Route::get('/coupons/{voucherId}/edit', [VoucherController::class, 'getVoucher']);
    Route::get('/coupons/{voucherId}', [VoucherController::class, 'requestDetailVoucher']);
    Route::post('/coupons', [VoucherController::class, 'createVoucher']);
    Route::patch('/coupons/{voucherId}', [VoucherController::class, 'submitUpdateVoucher']);
    Route::delete('/coupons/{voucherId}', [VoucherController::class, 'deleteVoucher']);

    /* ======================= Order / Đơn hàng ======================= */
    Route::get('/orders', [OrderController::class, 'getAllOrders']);
    Route::get('/orders/search/{keyword}', [OrderController::class, 'searchOrder']);
    Route::get('/orders/user/{userId}', [OrderController::class, 'getOrderList']);
    Route::get('/orders/{orderId}', [OrderController::class, 'getOrderDetail']);
    Route::post('/orders/delivery-info', [OrderController::class, 'validateOrderInfo']);
    Route::post('/orders/payment-coupon', [OrderController::class, 'validateCoupon']);
    Route::post('/orders', [OrderController::class, 'createOrder']);
    Route::patch('/orders/{orderId}/status', [OrderController::class, 'updateOrderStatus']);
    Route::patch('/orders/{orderId}/payment', [OrderController::class, 'updatePaymentStatus']);
    Route::patch('/orders/{orderId}/cancel', [OrderController::class, 'cancelOrder']);
});


// ── Products ──
Route::get('/products',                       [ProductController::class, 'index']);
Route::get('/products/all',                   [ProductController::class, 'all']);
Route::get('/products/search/{keyword}',      [ProductController::class, 'search']);
Route::get('/products/suggestions/{keyword}', [ProductController::class, 'suggestions']);
Route::get('/products/{id}',                  [ProductController::class, 'show']);

// ── Đánh giá sản phẩm (Reviews) ──
Route::get('/products/{productId}/reviews', [ReviewController::class, 'index']);
Route::post('/products/{productId}/reviews', [ReviewController::class, 'store'])
    ->middleware('auth.api');
Route::get('/products/{productId}/reviews/eligibility', [ReviewController::class, 'eligibility'])
    ->middleware('auth.api');

// ── Categories / Brands / Vouchers ──
Route::get('/categories',                     [CategoryController::class, 'index']);
Route::get('/brands',                         [BrandController::class, 'index']);
Route::get('/vouchers',                       [VoucherController::class, 'index']);
Route::get('/menu',                           [CategoryController::class, 'menu']);
Route::get('/vouchers/{voucherId}/products',  [VoucherController::class, 'getVoucherProducts']);
Route::get('/vouchers/{voucherId}',           [VoucherController::class, 'requestDetailVoucher']);
Route::get('/flashsale/products',             [ProductController::class, 'flashSaleProducts']);
Route::get('/categories/{id}/products',       [CategoryController::class, 'products']);
Route::get('/brands/{id}/products',           [ProductController::class, 'productsByBrand']);
Route::get('/promotions', [PublicPromotionController::class, 'index']);
Route::get('/promotions/{promotionId}/products', [PublicPromotionController::class, 'products'])
    ->whereNumber('promotionId');

// ── Payment gateway callbacks (public, được nhà cung cấp gọi trực tiếp) ──
Route::get('/payments/vnpay/return', [CheckoutController::class, 'vnpayReturn']);
Route::get('/payments/vnpay/ipn', [CheckoutController::class, 'vnpayIpn']);
Route::post('/payments/bank/webhook', [CheckoutController::class, 'bankWebhook']);

// ── Auth (public) ──
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login',    [AuthController::class, 'login']);

// ── Newsletter Footer (public) ──
Route::post('/newsletter/subscribe', [NewsletterSubscriptionController::class, 'subscribe'])
    ->middleware('throttle:10,1');

// Quên mật khẩu bằng mã xác thực gửi qua email.
Route::post('/auth/forgot-password', [AuthController::class, 'requestPasswordReset']);
Route::post('/auth/verify-reset-code', [AuthController::class, 'verifyPasswordResetCode']);
Route::post('/auth/reset-password', [AuthController::class, 'submitResetPassword']);

// Google/Facebook: đăng nhập và đăng ký dùng chung callback.
Route::get('/auth/{provider}/redirect', [AuthController::class, 'initiateOAuthLogin'])
    ->where('provider', 'google|facebook');

Route::get('/auth/{provider}/register', [AuthController::class, 'initiateOAuthRegistration'])
    ->where('provider', 'google|facebook');

Route::get('/auth/{provider}/callback', [AuthController::class, 'handleAuthCallback'])
    ->where('provider', 'google|facebook');

// ── Auth (protected) ──
Route::prefix('auth')->middleware('auth.api')->group(function () {
    Route::post('/logout',         [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'requestAccountPage']);
    Route::post('/refresh',        [AuthController::class, 'refreshToken']);
    Route::put('/profile',         [AuthController::class, 'updateProfile']);
    Route::put('/change-password', [AuthController::class, 'changePassword']);
    Route::post('/upload-avatar',  [AuthController::class, 'uploadAvatar']);
});

// ── Protected routes (auth.api) ──
Route::middleware('auth.api')->group(function () {

    // Orders & Vouchers
    // Boundary XemDonHang / HuyDonHang: 2. getOrderList(userId) — userId lấy từ user đã đăng nhập
    Route::get('/orders',       [OrderController::class, 'getOrderList']);
    // Boundary XemDonHang: 9. getOrderDetail(orderId)
    Route::get('/orders/{orderId}', [OrderController::class, 'getOrderDetail']);
    // Boundary HuyDonHang: 9. checkOrderStatus(orderId)
    Route::get('/orders/{orderId}/check-status', [OrderController::class, 'checkOrderStatus']);
    // Boundary HuyDonHang: 17. cancelAction()
    Route::post('/orders/{orderId}/cancel-action', [OrderController::class, 'cancelAction']);
    // Boundary HuyDonHang: 20. submitCancelOrder(orderId, reason)
    Route::patch('/orders/{orderId}/submit-cancel', [OrderController::class, 'submitCancelOrder']);
    Route::get('/my-vouchers', [UserVoucherController::class, 'requestDiscountCodes']);
    Route::post('/my-vouchers/save-by-code', [UserVoucherController::class, 'saveVoucherByCode']);
    Route::post('/my-vouchers/{voucherId}', [UserVoucherController::class, 'saveVoucher']);

    // Cart
    Route::prefix('cart')->group(function () {
        Route::get('/',              [CartController::class, 'index']);
        Route::post('/items',        [CartController::class, 'addItem']);
        Route::put('/items/{id}',    [CartController::class, 'updateItem']);
        Route::delete('/items/{id}', [CartController::class, 'removeItem']);
        Route::post('/apply-voucher', [CartController::class, 'applyVoucher']);
    });

    // Checkout + phí vận chuyển + trạng thái thanh toán
    Route::post('/shipping/quote', [CheckoutController::class, 'shippingQuote']);
    Route::post('/checkout', [CheckoutController::class, 'store']);
    Route::get('/checkout/orders/{orderId}/payment', [CheckoutController::class, 'paymentInfo']);
});
Route::get('/recommendations', [RecommendationController::class, 'index']);

Route::post('/recommendations/view/{productId}', [RecommendationController::class, 'trackView']);

Route::post('/recommendations/search', [RecommendationController::class, 'trackSearch']);
Route::get(
    '/skin-analysis/health',
    [AcneAnalysisController::class, 'health']
);

Route::post(
    '/skin-analysis/analyze',
    [AcneAnalysisController::class, 'analyze']
);
Route::get('/lipstick/catalog', [LipstickController::class, 'catalog']);
Route::get('/health', function () {
    return response()->json([
        'success' => true,
        'message' => 'Elly Beauty API đang hoạt động',
    ]);
});