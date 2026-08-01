import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    clearAuthData,
    submitNewPassword,
    validateResetLink,
} from '../../services/authApi';
import '../Login/Login.css';
import './ResetPassword.css';

export default function ResetPassword() {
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
                    setMessage('Liên kết đặt lại mật khẩu không đầy đủ.');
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
                        'Liên kết không hợp lệ hoặc đã hết hạn.'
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
    }, [token, email]);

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
            setMessage('Vui lòng điền đầy đủ thông tin.');
            return;
        }

        // Kiểm tra xác nhận ngay tại Boundary; backend vẫn kiểm tra lại.
        if (form.newPassword !== form.confirmPassword) {
            setMessage('Mật khẩu xác nhận không khớp.');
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
                result?.message || 'Đặt lại mật khẩu thành công.'
            );
        } catch (error) {
            setMessage(
                error.message || 'Không thể đặt lại mật khẩu.'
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

                <h1 className="auth-title">Đặt lại mật khẩu</h1>

                {!checking && linkValid && (
                    <p className="auth-subtitle">
                        Tài khoản: <strong>{email}</strong>
                    </p>
                )}

                {checking && (
                    <div className="reset-status reset-status--info">
                        Đang kiểm tra liên kết...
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
                            placeholder="Mật khẩu mới"
                            autoComplete="new-password"
                        />

                        <input
                            className="login-input"
                            type="password"
                            name="confirmPassword"
                            value={form.confirmPassword}
                            onChange={handleChange}
                            placeholder="Xác nhận mật khẩu mới"
                            autoComplete="new-password"
                        />

                        <div className="password-rule">
                            Ít nhất 8 ký tự, có chữ hoa, chữ thường,
                            số và ký tự đặc biệt.
                        </div>

                        <button
                            className="login-btn"
                            type="submit"
                            disabled={submitting}
                        >
                            {submitting
                                ? 'Đang cập nhật...'
                                : 'Đặt lại mật khẩu'}
                        </button>
                    </form>
                )}

                {!checking && (!linkValid || success) && (
                    <Link className="reset-login-link" to="/login">
                        Quay lại đăng nhập
                    </Link>
                )}
            </div>
        </div>
    );
}
