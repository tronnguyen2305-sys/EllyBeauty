import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiArrowLeft, FiCheckCircle, FiEye, FiEyeOff, FiMail, FiShield } from 'react-icons/fi';
import { useLanguage } from '../../context/LanguageContext';
import './ForgotPassword.css';

const API_BASE_URL = (
    import.meta.env.VITE_API_URL ||
    'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');

const copy = {
    vi: {
        title: 'Quên mật khẩu',
        stepEmail: 'Nhập email',
        stepVerify: 'Xác thực',
        stepReset: 'Mật khẩu mới',
        emailHint: 'Nhập email đã đăng ký để nhận mã xác thực gồm 6 chữ số.',
        verifyHint: 'Mã xác thực đã được gửi đến',
        resetHint: 'Tạo mật khẩu mới an toàn cho tài khoản của bạn.',
        emailPlaceholder: 'Email đã đăng ký',
        codePlaceholder: 'Nhập mã gồm 6 chữ số',
        newPasswordPlaceholder: 'Mật khẩu mới',
        confirmPasswordPlaceholder: 'Xác nhận mật khẩu mới',
        sendCode: 'Gửi mã xác thực',
        sending: 'Đang gửi mã...',
        verify: 'Xác thực mã',
        verifying: 'Đang xác thực...',
        reset: 'Đặt lại mật khẩu',
        resetting: 'Đang cập nhật...',
        resend: 'Gửi lại mã',
        resendAfter: 'Gửi lại sau',
        changeEmail: 'Đổi email',
        backLogin: 'Quay lại đăng nhập',
        passwordRule: 'Ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
        passwordMismatch: 'Mật khẩu xác nhận không khớp.',
        invalidPassword: 'Mật khẩu mới chưa đáp ứng yêu cầu bảo mật.',
        successTitle: 'Đặt lại mật khẩu thành công!',
        successMessage: 'Mật khẩu đã được cập nhật và các phiên đăng nhập cũ đã bị vô hiệu hóa.',
        loginNow: 'Đăng nhập ngay',
        connectionError: 'Không thể kết nối đến máy chủ.',
    },
    en: {
        title: 'Forgot password',
        stepEmail: 'Enter email',
        stepVerify: 'Verify',
        stepReset: 'New password',
        emailHint: 'Enter your registered email to receive a 6-digit verification code.',
        verifyHint: 'A verification code was sent to',
        resetHint: 'Create a secure new password for your account.',
        emailPlaceholder: 'Registered email',
        codePlaceholder: 'Enter 6-digit code',
        newPasswordPlaceholder: 'New password',
        confirmPasswordPlaceholder: 'Confirm new password',
        sendCode: 'Send verification code',
        sending: 'Sending code...',
        verify: 'Verify code',
        verifying: 'Verifying...',
        reset: 'Reset password',
        resetting: 'Updating...',
        resend: 'Resend code',
        resendAfter: 'Resend in',
        changeEmail: 'Change email',
        backLogin: 'Back to login',
        passwordRule: 'At least 8 characters with uppercase, lowercase, number, and special character.',
        passwordMismatch: 'Password confirmation does not match.',
        invalidPassword: 'The new password does not meet the security requirements.',
        successTitle: 'Password reset successfully!',
        successMessage: 'Your password was updated and previous login sessions were invalidated.',
        loginNow: 'Login now',
        connectionError: 'Cannot connect to the server.',
    },
};

function ForgotPassword() {
    const navigate = useNavigate();
    const { language } = useLanguage();
    const text = copy[language] || copy.vi;

    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [resetToken, setResetToken] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [resendSeconds, setResendSeconds] = useState(0);
    const [completed, setCompleted] = useState(false);

    const normalizedEmail = useMemo(
        () => email.trim().toLowerCase(),
        [email]
    );

    useEffect(() => {
        if (resendSeconds <= 0) return undefined;

        const timer = window.setInterval(() => {
            setResendSeconds((current) => Math.max(0, current - 1));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [resendSeconds]);

    const getErrorMessage = (requestError) => (
        requestError.response?.data?.message ||
        requestError.message ||
        text.connectionError
    );

    const requestCode = async ({ isResend = false } = {}) => {
        setError('');
        setNotice('');
        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/forgot-password`,
                { email: normalizedEmail },
                {
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'Accept-Language': language,
                    },
                }
            );

            if (!response.data?.success) {
                throw new Error(response.data?.message || text.connectionError);
            }

            setStep(2);
            setCode('');
            setResetToken('');
            setResendSeconds(Number(response.data?.resend_after) || 60);
            setNotice(response.data?.message || '');

            if (!isResend) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        } catch (requestError) {
            const retryAfter = Number(requestError.response?.data?.retry_after);
            if (retryAfter > 0) setResendSeconds(retryAfter);
            setError(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    const submitEmail = async (event) => {
        event.preventDefault();
        await requestCode();
    };

    const submitVerificationCode = async (event) => {
        event.preventDefault();
        setError('');
        setNotice('');
        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/verify-reset-code`,
                {
                    email: normalizedEmail,
                    code,
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'Accept-Language': language,
                    },
                }
            );

            if (!response.data?.success || !response.data?.reset_token) {
                throw new Error(response.data?.message || text.connectionError);
            }

            setResetToken(response.data.reset_token);
            setStep(3);
            setPassword('');
            setPasswordConfirmation('');
            setNotice(response.data?.message || '');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (requestError) {
            setError(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    const submitNewPassword = async (event) => {
        event.preventDefault();
        setError('');
        setNotice('');

        const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

        if (!strongPassword.test(password)) {
            setError(text.invalidPassword);
            return;
        }

        if (password !== passwordConfirmation) {
            setError(text.passwordMismatch);
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/reset-password`,
                {
                    email: normalizedEmail,
                    reset_token: resetToken,
                    password,
                    password_confirmation: passwordConfirmation,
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
                throw new Error(response.data?.message || text.connectionError);
            }

            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.dispatchEvent(new Event('authChanged'));
            setCompleted(true);
            setNotice('');
            setError('');
        } catch (requestError) {
            setError(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    const returnToEmailStep = () => {
        setStep(1);
        setCode('');
        setResetToken('');
        setPassword('');
        setPasswordConfirmation('');
        setError('');
        setNotice('');
        setResendSeconds(0);
    };

    const renderSteps = () => (
        <div className="forgot-steps" aria-label="Password reset progress">
            {[text.stepEmail, text.stepVerify, text.stepReset].map((label, index) => {
                const number = index + 1;
                const isActive = step === number;
                const isDone = step > number || completed;

                return (
                    <div
                        className={`forgot-step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
                        key={label}
                    >
                        <span>{isDone ? <FiCheckCircle /> : number}</span>
                        <small>{label}</small>
                    </div>
                );
            })}
        </div>
    );

    if (completed) {
        return (
            <main className="forgot-page">
                <section className="forgot-card forgot-success-card">
                    <div className="forgot-success-icon"><FiCheckCircle /></div>
                    <h1>{text.successTitle}</h1>
                    <p>{text.successMessage}</p>
                    <button
                        type="button"
                        className="forgot-primary-button"
                        onClick={() => navigate('/login', { replace: true })}
                    >
                        {text.loginNow}
                    </button>
                </section>
            </main>
        );
    }

    return (
        <main className="forgot-page">
            <section className="forgot-card">
                <Link to="/" className="forgot-logo">Elly Beauty</Link>
                <h1>{text.title}</h1>
                {renderSteps()}

                {error && <div className="forgot-alert error">{error}</div>}
                {notice && <div className="forgot-alert success">{notice}</div>}

                {step === 1 && (
                    <form onSubmit={submitEmail} className="forgot-form">
                        <div className="forgot-illustration"><FiMail /></div>
                        <p className="forgot-description">{text.emailHint}</p>

                        <label className="forgot-field">
                            <span>Email</span>
                            <div className="forgot-input-wrap">
                                <FiMail />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder={text.emailPlaceholder}
                                    autoComplete="email"
                                    required
                                    autoFocus
                                />
                            </div>
                        </label>

                        <button
                            type="submit"
                            className="forgot-primary-button"
                            disabled={loading || !normalizedEmail}
                        >
                            {loading ? text.sending : text.sendCode}
                        </button>
                    </form>
                )}

                {step === 2 && (
                    <form onSubmit={submitVerificationCode} className="forgot-form">
                        <div className="forgot-illustration"><FiShield /></div>
                        <p className="forgot-description">
                            {text.verifyHint} <strong>{normalizedEmail}</strong>
                        </p>

                        <label className="forgot-field">
                            <span>{text.stepVerify}</span>
                            <input
                                className="forgot-code-input"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]{6}"
                                maxLength={6}
                                value={code}
                                onChange={(event) => setCode(
                                    event.target.value.replace(/\D/g, '').slice(0, 6)
                                )}
                                placeholder="000000"
                                autoComplete="one-time-code"
                                required
                                autoFocus
                            />
                        </label>

                        <button
                            type="submit"
                            className="forgot-primary-button"
                            disabled={loading || code.length !== 6}
                        >
                            {loading ? text.verifying : text.verify}
                        </button>

                        <div className="forgot-secondary-actions">
                            <button
                                type="button"
                                onClick={() => requestCode({ isResend: true })}
                                disabled={loading || resendSeconds > 0}
                            >
                                {resendSeconds > 0
                                    ? `${text.resendAfter} ${resendSeconds}s`
                                    : text.resend}
                            </button>
                            <button type="button" onClick={returnToEmailStep}>
                                {text.changeEmail}
                            </button>
                        </div>
                    </form>
                )}

                {step === 3 && (
                    <form onSubmit={submitNewPassword} className="forgot-form">
                        <div className="forgot-illustration"><FiShield /></div>
                        <p className="forgot-description">{text.resetHint}</p>

                        <label className="forgot-field">
                            <span>{text.newPasswordPlaceholder}</span>
                            <div className="forgot-input-wrap">
                                <FiShield />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    placeholder={text.newPasswordPlaceholder}
                                    autoComplete="new-password"
                                    required
                                    autoFocus
                                />
                                <button
                                    className="forgot-eye-button"
                                    type="button"
                                    onClick={() => setShowPassword((value) => !value)}
                                    aria-label="Toggle password visibility"
                                >
                                    {showPassword ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                        </label>

                        <label className="forgot-field">
                            <span>{text.confirmPasswordPlaceholder}</span>
                            <div className="forgot-input-wrap">
                                <FiShield />
                                <input
                                    type={showConfirmation ? 'text' : 'password'}
                                    value={passwordConfirmation}
                                    onChange={(event) => setPasswordConfirmation(event.target.value)}
                                    placeholder={text.confirmPasswordPlaceholder}
                                    autoComplete="new-password"
                                    required
                                />
                                <button
                                    className="forgot-eye-button"
                                    type="button"
                                    onClick={() => setShowConfirmation((value) => !value)}
                                    aria-label="Toggle confirmation visibility"
                                >
                                    {showConfirmation ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                        </label>

                        <p className="forgot-password-rule">{text.passwordRule}</p>

                        <button
                            type="submit"
                            className="forgot-primary-button"
                            disabled={loading || !password || !passwordConfirmation}
                        >
                            {loading ? text.resetting : text.reset}
                        </button>
                    </form>
                )}

                <Link to="/login" className="forgot-back-link">
                    <FiArrowLeft /> {text.backLogin}
                </Link>
            </section>
        </main>
    );
}

export default ForgotPassword;
