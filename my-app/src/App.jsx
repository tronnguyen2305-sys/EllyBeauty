import { Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';

import Home from './pages/Home/Home';
import Login from './pages/Login/Login';
import Register from './pages/Register/Register';
import ForgotPassword from './pages/ForgotPassword/ForgotPassword';
import SocialAuth from './pages/SocialAuth';
import Profile from './pages/Profile/Profile';
import OAuthSuccess from './pages/OAuthSuccess/OAuthSuccess';
import SkinAnalysis from './pages/SkinAnalysis/SkinAnalysis';
import LipstickTryOn from './pages/LipstickTryOn/LipstickTryOn';

import ProductListPage from './components/VoucherList/ProductListPage';
import ProductDetailPage from './pages/ProductDetail/ProductDetailPage';

import CartPage from './pages/Cart/Cartpage';
import CheckoutPage from './pages/Checkout/CheckoutPage';
import CheckoutSuccessPage from './pages/Checkout/CheckoutSuccessPage';
import FooterInfoPage from './pages/FooterInfo/FooterInfoPage';
import PromotionsPage from './pages/Promotions/PromotionsPage';
import ContactPage from './pages/Contact/ContactPage';
import AboutPage from './pages/About/AboutPage';

import AdminLayout from './admin/AdminLayout';
import Dashboard from './admin/pages/Dashboard';
import Accounts from './admin/pages/Accounts';
import Orders from './admin/pages/Orders';
import Products from './admin/pages/Products';
import Categories from './admin/pages/Categories';
import Brands from './admin/pages/Brands';
import Promotions from './admin/pages/Promotions';
import Coupons from './admin/pages/Coupons';

function App() {
    return (
        <LanguageProvider>
            <Routes>
                <Route path="/" element={<Home />} />

                <Route path="/login" element={<Login />} />
                <Route path="/Login" element={<Navigate to="/login" replace />} />

                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<Navigate to="/forgot-password" replace />} />

                <Route path="/skin-test" element={<SkinAnalysis />} />
                <Route path="/lipstick-test" element={<LipstickTryOn />} />
                <Route path="/skin-analysis" element={<Navigate to="/skin-test" replace />} />
                <Route path="/profile" element={<Profile />} />

                <Route path="/oauth-success" element={<OAuthSuccess />} />
                <Route path="/social-auth" element={<SocialAuth />} />

                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/checkout-success" element={<CheckoutSuccessPage />} />

                <Route path="/privacy-policy" element={<FooterInfoPage pageType="privacy" />} />
                <Route path="/return-policy" element={<FooterInfoPage pageType="return" />} />
                <Route path="/payment-policy" element={<FooterInfoPage pageType="payment" />} />
                <Route path="/stores" element={<FooterInfoPage pageType="stores" />} />

                <Route path="/promotions" element={<PromotionsPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/about" element={<AboutPage />} />

                <Route path="/voucher/:value/products" element={<ProductListPage type="voucher" />} />
                <Route path="/promotions/:value/products" element={<ProductListPage type="promotion" />} />
                <Route path="/products" element={<Navigate to="/products/all" replace />} />
                <Route path="/products/all" element={<ProductListPage type="all" />} />
                <Route path="/products/flashsale" element={<ProductListPage type="flashsale" />} />
                <Route path="/products/category/:value" element={<ProductListPage type="category" />} />
                <Route path="/products/brand/:value" element={<ProductListPage type="brand" />} />
                <Route path="/products/search/:value" element={<ProductListPage type="search" />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />

                {/* ---------------- Khu vực Admin ---------------- */}
                <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<Dashboard />} />
                    <Route path="accounts" element={<Accounts />} />
                    <Route path="orders" element={<Orders />} />
                    <Route path="products" element={<Products />} />
                    <Route path="categories" element={<Categories />} />
                    <Route path="brands" element={<Brands />} />
                    <Route path="promotions" element={<Promotions />} />
                    <Route path="coupons" element={<Coupons />} />
                </Route>
            </Routes>
        </LanguageProvider>
    );
}

export default App;