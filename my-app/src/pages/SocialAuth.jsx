import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  'https://ellybeauty-api.onrender.com/api'
).replace(/\/+$/, '');

function SocialAuth() {
  const navigate = useNavigate();
  const hasRun = useRef(false);
  const [message, setMessage] = useState('Đang hoàn tất đăng nhập...');

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const token =
      params.get('token') ||
      params.get('access_token') ||
      '';

    const oauthError = params.get('oauth_error') || '';

    const redirectToLogin = (errorMessage) => {
      const messageText =
        errorMessage || 'Đăng nhập bên thứ ba thất bại.';

      navigate(
        `/login?oauth_error=${encodeURIComponent(messageText)}`,
        { replace: true }
      );
    };

    if (oauthError) {
      setMessage(oauthError);
      redirectToLogin(oauthError);
      return undefined;
    }

    if (!token) {
      const errorMessage = 'Không nhận được token đăng nhập.';
      setMessage(errorMessage);
      redirectToLogin(errorMessage);
      return undefined;
    }

    const finishOAuthLogin = async () => {
      try {
        localStorage.setItem('token', token);
        localStorage.setItem('api_token', token);

        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            payload?.message ||
              `Không lấy được thông tin tài khoản (${response.status}).`
          );
        }

        const user =
          payload?.user ||
          payload?.data?.user ||
          payload?.data ||
          null;

        if (!user || typeof user !== 'object') {
          throw new Error('API không trả dữ liệu người dùng.');
        }

        if (cancelled) return;

        localStorage.setItem('user', JSON.stringify(user));
        window.dispatchEvent(new Event('authChanged'));

        setMessage('Đăng nhập thành công!');

        const roleId = Number(
          user?.role_id ||
            user?.roleId ||
            0
        );

        const role = String(user?.role || '').toLowerCase();

        navigate(
          roleId === 1 || role === 'admin'
            ? '/admin'
            : '/',
          { replace: true }
        );
      } catch (error) {
        console.error('SOCIAL AUTH ERROR:', error);

        localStorage.removeItem('token');
        localStorage.removeItem('api_token');
        localStorage.removeItem('user');

        if (cancelled) return;

        const errorMessage =
          error?.message ||
          'Đăng nhập bên thứ ba thất bại.';

        setMessage(errorMessage);
        redirectToLogin(errorMessage);
      }
    };

    finishOAuthLogin();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <main
      style={{
        minHeight: '70vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        textAlign: 'center',
      }}
    >
      <section>
        <h2>{message}</h2>
        <p>Vui lòng không đóng trang này.</p>
      </section>
    </main>
  );
}

export default SocialAuth;
