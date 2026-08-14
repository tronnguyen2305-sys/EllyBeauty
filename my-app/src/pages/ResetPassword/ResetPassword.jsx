import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    clearAuthData,
    submitNewPassword,
    validateResetLink,
} from '../../services/authApi';
import '../Login/Login.css';
import './ResetPassword.css';
import { useTranslation } from '../../hooks/useTranslation';

export default function ResetPassword() {
    const { tr, language } = useTranslation();
    const [searchParams] = useSearchParams();

    const token = useMemo(
        () => searchParams.get('token')?.trim() || '',
        [searchParams]
    );
    const email = useMemo(
        () => searchParams.get('email')?.trim() || '',
        [searchParams]
    );

    const [checking, setChecking] = useState(true);
    const [linkValid, setLinkValid] = useState(false);
    const [message, setMessage] = useState('');
    const [success, setSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        newPassword: '',
        confirmPassword: '',
    });

    useEffect(() => {
        let active = true;

        const checkLink = async () => {
            setChecking(true);
            setMessage('');

            if (!token || !email) {
                if (active) {
                    setLinkValid(false);
                    setMessage(tr('Liên kết đặt lại mật khẩu không đầy đủ.', 'The password reset link is incomplete.'));
                    setChecking(false);
                }
                return;
            }

            try {
                await validateResetLink(token, email);

                if (active) {
                    setLinkValid(true);
                }
            } catch (error) {
                if (active) {
                    setLinkValid(false);
                    setMessage(
                        error.message ||
                        tr('Liên kết không hợp lệ hoặc đã hết hạn.', 'The link is invalid or has expired.')
                    );
                }
            } finally {
                if (active) {
                    setChecking(false);
                }
            }
        };

        checkLink();

        return () => {
            active = false;
        };
    }, [token, email, language]);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
        setMessage('');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage('');

        // Kiểm tra rỗng ngay tại Boundary; backend vẫn kiểm tra lại.
        if (!form.newPassword.trim() || !form.confirmPassword.trim()) {
            setMessage(tr('Vui lòng điền đầy đủ thông tin.', 'Please complete all fields.'));
            return;
        }

        // Kiểm tra xác nhận ngay tại Boundary; backend vẫn kiểm tra lại.
        if (form.newPassword !== form.confirmPassword) {
            setMessage(tr('Mật khẩu xác nhận không khớp.', 'Password confirmation does not match.'));
            return;
        }

        setSubmitting(true);

        try {
            const result = await submitNewPassword(
                token,
                email,
                form.newPassword,
                form.confirmPassword
            );

            clearAuthData();
            setSuccess(true);
            setLinkValid(false);
            setMessage(
                result?.message || tr('Đặt lại mật khẩu thành công.', 'Password reset successfully.')
            );
        } catch (error) {
            setMessage(
                error.message || tr('Không thể đặt lại mật khẩu.', 'Unable to reset password.')
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="login-page reset-password-page">
            <div className="login-box reset-password-box">
                <Link to="/" className="logo">
                    <div className="logo-text">
                        <span className="logo-name">Elly Beauty</span>
                    </div>
                </Link>

                <h1 className="auth-title">{tr('Đặt lại mật khẩu', 'Reset password')}</h1>

                {!checking && linkValid && (
                    <p className="auth-subtitle">
                        {tr('Tài khoản', 'Account')}: <strong>{email}</strong>
                    </p>
                )}

                {checking && (
                    <div className="reset-status reset-status--info">
                        {tr('Đang kiểm tra liên kết...', 'Checking link...')}
                    </div>
                )}

                {!checking && message && (
                    <div
                        className={
                            success
                                ? 'reset-status reset-status--success'
                                : 'error-message'
                        }
                    >
                        {message}
                    </div>
                )}

                {!checking && linkValid && !success && (
                    <form className="auth-form" onSubmit={handleSubmit}>
                        <input
                            className="login-input"
                            type="password"
                            name="newPassword"
                            value={form.newPassword}
                            onChange={handleChange}
                            placeholder={tr('Mật khẩu mới', 'New password')}
                            autoComplete="new-password"
                        />

                        <input
                            className="login-input"
                            type="password"
                            name="confirmPassword"
                            value={form.confirmPassword}
                            onChange={handleChange}
                            placeholder={tr('Xác nhận mật khẩu mới', 'Confirm new password')}
                            autoComplete="new-password"
                        />

                        <div className="password-rule">
                            {tr('Ít nhất 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.', 'At least 8 characters including uppercase, lowercase, a number, and a special character.')}
                        </div>

                        <button
                            className="login-btn"
                            type="submit"
                            disabled={submitting}
                        >
                            {submitting
                                ? tr('Đang cập nhật...', 'Updating...')
                                : tr('Đặt lại mật khẩu', 'Reset password')}
                        </button>
                    </form>
                )}

                {!checking && (!linkValid || success) && (
                    <Link className="reset-login-link" to="/login">
                        {tr('Quay lại đăng nhập', 'Back to login')}
                    </Link>
                )}
            </div>
        </div>
    );
}
