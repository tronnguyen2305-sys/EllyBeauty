import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../Login/Login.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLanguage } from '../../context/LanguageContext';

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

    // ::B_DangKy (Boundary/View) — Bước 3: nhập email, mật khẩu, xác nhận mật khẩu
    const handleChange = e => setFormData({ ...formData, [e.target.name]: e.target.value });

    // ::B_DangKy (Boundary/View) — Bước 4: submitRegistration(email, password, confirmPassword) -> ::C_DangKy
    const submitRegistration = async e => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const response = await axios.post(
                'https://ellybeauty-api.onrender.com/api/auth/register',
                formData,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Accept-Language': language,
                    },
                }
            );
            if (response.data.success) {
                alert(response.data.message);
                localStorage.setItem('token', response.data.data.access_token);
                navigate('/login');
            }
        } catch (err) {
            if (err.response?.data) {
                const errors = err.response.data.errors;
                if (errors) {
                    setError(Object.values(errors).flat()[0]);
                } else {
                    setError(err.response.data.message || (language === 'en' ? 'Registration failed!' : 'Đăng ký thất bại!'));
                }
            } else {
                setError(r.no_server);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-box">
                <Link to="/" className="logo">
                    <div className="logo-text">
                        <span className="logo-name">Elly Beauty</span>
                        <span className="logo-tagline">Beauty & Skincare</span>
                    </div>
                </Link>

                {error && <div className="error-message">{error}</div>}

                <form onSubmit={submitRegistration}>
                    <input className="login-input" type="text" name="name" value={formData.name} onChange={handleChange} placeholder={r.name} required />
                    <input className="login-input" type="email" name="email" value={formData.email} onChange={handleChange} placeholder={r.email} required />
                    <input className="login-input" type="password" name="password" value={formData.password} onChange={handleChange} placeholder={r.password} required />
                    <input className="login-input" type="password" name="password_confirmation" value={formData.password_confirmation} onChange={handleChange} placeholder={r.confirm_password} required />
                    <div className="login-divider">
                        <span>Hoặc</span>
                    </div>

                    <div className="social-buttons">

                        <div className="social-buttons">

                            <button
                                type="button"
                                className="social-btn google"
                                // Bước 27: initiateOAuthRegistration('google') -> ::C_DangKy
                                onClick={() => {
                                    window.location.href = 'https://ellybeauty-api.onrender.com/auth/google';
                                }}
                            >
                                <span className="google-logo-text">
                                    <span className="blue">G</span><span className="red">o</span><span className="yellow">o</span><span className="blue">g</span><span className="green">l</span><span className="red">e</span>
                                </span>
                            </button>

                            <button
                                type="button"
                                className="social-btn facebook"
                                // Bước 27: initiateOAuthRegistration('facebook') -> ::C_DangKy
                                onClick={() => {
                                    window.location.href =
                                        'https://ellybeauty-api.onrender.com/auth/facebook';
                                }}
                            >
                                Facebook
                            </button>

                        </div>

                    </div>
                    <button className="login-btn" type="submit" disabled={loading}>
                        {loading ? r.loading : r.btn}
                    </button>
                </form>

                <p className="message">
                    {r.has_account} <Link to="/login">{r.login_link}</Link>
                </p>
            </div>
        </div>
    );
};

export default Register;