import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './Login.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLanguage } from '../../context/LanguageContext';
import { API_URL as API_BASE_URL } from '../../config/environment';

function Login() {
    const { t, tr } = useTranslation();
    const { language } = useLanguage();
    const l = t.login;

    const [formData, setFormData] = useState({
        email: '',
        password: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const oauthError = new URLSearchParams(window.location.search).get(
            'oauth_error'
        );

        if (oauthError) {
            setError(oauthError);
        }
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previousData) => ({
            ...previousData,
            [name]: value,
        }));
    };

    // ::B_DangNhap (Boundary/View) — Bước 5:
    // submitLogin(email, password) -> ::C_DangNhap
    const submitLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/login`,
                formData,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'Accept-Language': language,
                    },
                }
            );

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || tr('Đăng nhập thất bại', 'Login failed')
                );
            }

            const token =
                response.data.token ||
                response.data.access_token ||
                response.data.data?.token ||
                response.data.data?.access_token;

            const user =
                response.data.user ||
                response.data.data?.user;

            if (!token) {
                throw new Error(tr('Backend không trả token', 'Backend did not return a token'));
            }

            if (!user) {
                throw new Error(tr('Backend không trả thông tin người dùng', 'Backend did not return user information'));
            }

            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(user));
            window.dispatchEvent(new Event('authChanged'));

            if (Number(user.role_id) === 1) {
                window.location.replace('/admin');
            } else {
                window.location.replace('/');
            }
        } catch (err) {
            console.error('LOGIN ERROR:', err);

            setError(
                err.response?.data?.message ||
                err.message ||
                tr('Email hoặc mật khẩu không đúng', 'Incorrect email or password')
            );
        } finally {
            setLoading(false);
        }
    };

    // ::B_DangNhap — Bước 25:
    // initiateOAuthLogin(provider) -> ::C_DangNhap
    const initiateOAuthLogin = (provider) => {
        const normalizedProvider = String(provider || '')
            .trim()
            .toLowerCase();

        if (!['google', 'facebook'].includes(normalizedProvider)) {
            setError(tr('Nhà cung cấp đăng nhập không hợp lệ.', 'Invalid login provider.'));
            return;
        }

        window.location.assign(
            `${API_BASE_URL}/auth/${normalizedProvider}/redirect`
        );
    };

    return (
        <div className="login-page">
            <form className="login-box" onSubmit={submitLogin}>
                <Link to="/" className="logo">
                    <div className="logo-text">
                        <span className="logo-name">Elly Beauty</span>
                    </div>
                </Link>

                {error && <div className="error-message">{error}</div>}

                <input
                    className="login-input"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder={l.email}
                    autoComplete="email"
                    required
                />

                <input
                    className="login-input"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder={l.password}
                    autoComplete="current-password"
                    required
                />

                <div className="remember">
                    <label>
                        <input type="checkbox" /> {l.remember}
                    </label>

                    <p className="forgot-password">
                        <Link to="/forgot-password">{l.forgot}</Link>
                    </p>
                </div>

                <div className="login-divider">
                    <span>{tr('Hoặc', 'Or')}</span>
                </div>

                <div className="social-buttons">
                    <button
                        type="button"
                        className="social-btn google"
                        onClick={() => initiateOAuthLogin('google')}
                    >
                        <span className="google-logo-text">
                            <span className="blue">G</span>
                            <span className="red">o</span>
                            <span className="yellow">o</span>
                            <span className="blue">g</span>
                            <span className="green">l</span>
                            <span className="red">e</span>
                        </span>
                    </button>

                    <button
                        type="button"
                        className="social-btn facebook"
                        onClick={() => initiateOAuthLogin('facebook')}
                    >
                        Facebook
                    </button>
                </div>

                <button
                    className="login-btn"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? l.loading : l.btn}
                </button>

                <p className="message">
                    {l.no_account}{' '}
                    <Link to="/register">{l.register_link}</Link>
                </p>
            </form>
        </div>
    );
}

export default Login;