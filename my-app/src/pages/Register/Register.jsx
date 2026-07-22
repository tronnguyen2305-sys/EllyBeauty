import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../Login/Login.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLanguage } from '../../context/LanguageContext';

const API_BASE_URL = (
    import.meta.env.VITE_API_URL ||
    'https://ellybeauty-api.onrender.com/api'
).replace(/\/+$/, '');

const Register = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { language } = useLanguage();
    const r = t.register;

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // ::B_DangKy (Boundary/View) — Bước 3:
    // nhập email, mật khẩu, xác nhận mật khẩu
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previousData) => ({
            ...previousData,
            [name]: value,
        }));
    };

    // ::B_DangKy (Boundary/View) — Bước 4:
    // submitRegistration(email, password, confirmPassword) -> ::C_DangKy
    const submitRegistration = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/register`,
                {
                    ...formData,
                    confirmPassword: formData.password_confirmation,
                },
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
                    response.data?.message || 'Đăng ký thất bại'
                );
            }

            alert(response.data.message || 'Đăng ký thành công');
            navigate('/login', { replace: true });
        } catch (err) {
            console.error('REGISTER ERROR:', err);

            const validationErrors = err.response?.data?.errors;

            if (validationErrors) {
                setError(Object.values(validationErrors).flat()[0]);
            } else {
                setError(
                    err.response?.data?.message ||
                    err.message ||
                    r.no_server
                );
            }
        } finally {
            setLoading(false);
        }
    };

    // ::B_DangKy — Bước 27:
    // initiateOAuthRegistration(provider) -> ::C_DangKy
    const initiateOAuthRegistration = (provider) => {
        const normalizedProvider = String(provider || '')
            .trim()
            .toLowerCase();

        if (!['google', 'facebook'].includes(normalizedProvider)) {
            setError('Nhà cung cấp đăng ký không hợp lệ.');
            return;
        }

        window.location.assign(
            `${API_BASE_URL}/auth/${normalizedProvider}/register`
        );
    };

    return (
        <div className="login-page">
            <div className="login-box">
                <Link to="/" className="logo">
                    <div className="logo-text">
                        <span className="logo-name">Elly Beauty</span>
                        <span className="logo-tagline">
                            Beauty &amp; Skincare
                        </span>
                    </div>
                </Link>

                {error && <div className="error-message">{error}</div>}

                <form onSubmit={submitRegistration}>
                    <input
                        className="login-input"
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder={r.name}
                        autoComplete="name"
                        required
                    />

                    <input
                        className="login-input"
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder={r.email}
                        autoComplete="email"
                        required
                    />

                    <input
                        className="login-input"
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder={r.password}
                        autoComplete="new-password"
                        required
                    />

                    <input
                        className="login-input"
                        type="password"
                        name="password_confirmation"
                        value={formData.password_confirmation}
                        onChange={handleChange}
                        placeholder={r.confirm_password}
                        autoComplete="new-password"
                        required
                    />

                    <div className="login-divider">
                        <span>Hoặc</span>
                    </div>

                    <div className="social-buttons">
                        <button
                            type="button"
                            className="social-btn google"
                            onClick={() =>
                                initiateOAuthRegistration('google')
                            }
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
                            onClick={() =>
                                initiateOAuthRegistration('facebook')
                            }
                        >
                            Facebook
                        </button>
                    </div>

                    <button
                        className="login-btn"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? r.loading : r.btn}
                    </button>
                </form>

                <p className="message">
                    {r.has_account}{' '}
                    <Link to="/login">{r.login_link}</Link>
                </p>
            </div>
        </div>
    );
};

export default Register;