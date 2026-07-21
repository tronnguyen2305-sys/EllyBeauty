import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './Login.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLanguage } from '../../context/LanguageContext';

function Login() {
    const { t } = useTranslation();
    const { language } = useLanguage();
    const l = t.login;

    const [formData, setFormData] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = e => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    // ::B_DangNhap (Boundary/View) — Bước 5: submitLogin(email, password) -> ::C_DangNhap
    const submitLogin = async e => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await axios.post(
                'https://ellybeauty-api.onrender.com/api/auth/login',
                formData,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'Accept-Language': language,
                    },
                }
            );

            console.log('LOGIN RESPONSE:', response.data);

            if (response.data.success) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');

                const token =
                    response.data.token ||
                    response.data.access_token ||
                    response.data.data?.token ||
                    response.data.data?.access_token;

                const user =
                    response.data.user ||
                    response.data.data?.user;

                console.log('TOKEN SAVE:', token);
                console.log('USER SAVE:', user);
                console.log('ROLE ID:', user?.role_id);

                if (!token) {
                    throw new Error('Backend không trả token');
                }

                if (!user) {
                    throw new Error('Backend không trả user');
                }

                localStorage.setItem('token', token);
                localStorage.setItem('user', JSON.stringify(user));

                window.dispatchEvent(new Event('authChanged'));

                if (Number(user.role_id) === 1) {
                    window.location.replace('/admin');
                } else {
                    window.location.replace('/');
                }
            }
        } catch (err) {
            console.log('LOGIN ERROR:', err.response?.data);

            setError(
                err.response?.data?.message ||
                err.message ||
                'Email hoặc mật khẩu không đúng'
            );
        } finally {
            setLoading(false);
        }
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
                    required
                />

                <input
                    className="login-input"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder={l.password}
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
                    <span>Hoặc</span>
                </div>

                <div className="social-buttons">
                    <button
                        type="button"
                        className="social-btn google"
                        // Bước 25: initiateOAuthLogin('google') -> ::C_DangNhap
                        onClick={() => {
                            window.location.href = 'https://ellybeauty-api.onrender.com/auth/google';
                        }}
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
                        // Bước 25: initiateOAuthLogin('facebook') -> ::C_DangNhap
                        onClick={() => {
                            window.location.href = 'https://ellybeauty-api.onrender.com/auth/facebook';
                        }}
                    >
                        Facebook
                    </button>
                </div>

                <button className="login-btn" type="submit" disabled={loading}>
                    {loading ? l.loading : l.btn}
                </button>

                <p className="message">
                    {l.no_account} <Link to="/register">{l.register_link}</Link>
                </p>
            </form>
        </div>
    );
}

export default Login;