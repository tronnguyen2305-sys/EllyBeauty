import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL as API_BASE_URL } from '../config/environment';
import { useTranslation } from '../hooks/useTranslation';

function SocialAuth() {
  const navigate = useNavigate();
  const { tr, language } = useTranslation();
  const [message, setMessage] = useState(() => tr('Đang hoàn tất đăng nhập...', 'Completing login...'));

  useEffect(() => {
    let active = true;
    let timedOut = false;

    const controller = new AbortController();

    const params = new URLSearchParams(window.location.search);

    const token =
      params.get('token') ||
      params.get('access_token') ||
      '';

    const oauthError = params.get('oauth_error') || '';

    const redirectToLogin = (errorMessage) => {
      if (!active) return;

      const messageText =
        errorMessage || tr('Đăng nhập bên thứ ba thất bại.', 'Third-party login failed.');

      navigate(
        `/login?oauth_error=${encodeURIComponent(messageText)}`,
        { replace: true }
      );
    };

    if (oauthError) {
      setMessage(oauthError);
      redirectToLogin(oauthError);

      return () => {
        active = false;
        controller.abort();
      };
    }

    if (!token) {
      const errorMessage = tr('Không nhận được token đăng nhập.', 'No login token was received.');

      setMessage(errorMessage);
      redirectToLogin(errorMessage);

      return () => {
        active = false;
        controller.abort();
      };
    }

    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);

    const finishOAuthLogin = async () => {
      try {
        localStorage.setItem('token', token);
        localStorage.setItem('api_token', token);

        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'Accept-Language': language,
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            payload?.message ||
              tr(`Không lấy được thông tin tài khoản (${response.status}).`, `Unable to load account information (${response.status}).`)
          );
        }

        const user =
          payload?.user ||
          payload?.data?.user ||
          payload?.data ||
          null;

        if (!user || typeof user !== 'object') {
          throw new Error(tr('API không trả dữ liệu người dùng.', 'The API did not return user data.'));
        }

        if (!active) return;

        localStorage.setItem('user', JSON.stringify(user));
        window.dispatchEvent(new Event('authChanged'));

        setMessage(tr('Đăng nhập thành công!', 'Login successful!'));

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
        // React StrictMode có thể hủy request lần chạy thử đầu tiên.
        // Không xử lý lỗi hoặc xóa token nếu effect đó đã bị cleanup.
        if (!active) return;

        console.error('SOCIAL AUTH ERROR:', error);

        localStorage.removeItem('token');
        localStorage.removeItem('api_token');
        localStorage.removeItem('user');

        const errorMessage =
          error?.name === 'AbortError' && timedOut
            ? tr('Backend phản hồi quá lâu. Hãy kiểm tra Laravel đang chạy ở cổng 8000.', 'The backend took too long to respond. Please check that Laravel is running on port 8000.')
            : error?.message ||
              tr('Đăng nhập bên thứ ba thất bại.', 'Third-party login failed.');

        setMessage(errorMessage);
        redirectToLogin(errorMessage);
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    finishOAuthLogin();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [navigate, language]);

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
        <p>{tr('Vui lòng không đóng trang này.', 'Please do not close this page.')}</p>
      </section>
    </main>
  );
}

export default SocialAuth;