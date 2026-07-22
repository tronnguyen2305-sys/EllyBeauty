import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');

function SocialAuth() {
  const navigate = useNavigate();
  const hasRun = useRef(false);
  const [message, setMessage] = useState('Đang hoàn tất đăng nhập...');

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || params.get('access_token');

    if (!token) {
      setMessage('Không nhận được token đăng nhập.');
      navigate('/login', { replace: true });
      return;
    }

    const finishOAuthLogin = async () => {
      try {
        localStorage.setItem('token', token);

        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            payload?.message || 'Không lấy được thông tin tài khoản.'
          );
        }

        const user =
          payload?.user ||
          payload?.data?.user ||
          payload?.data ||
          null;

        if (!user) {
          throw new Error('API không trả dữ liệu người dùng.');
        }

        localStorage.setItem('user', JSON.stringify(user));
        window.dispatchEvent(new Event('authChanged'));

        const roleId = Number(user?.role_id || 0);
        navigate(roleId === 1 ? '/admin' : '/', { replace: true });
      } catch (error) {
        console.error('SOCIAL AUTH ERROR:', error);

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setMessage(error.message || 'Đăng nhập bên thứ ba thất bại.');

        window.setTimeout(() => {
          navigate('/login', { replace: true });
        }, 1200);
      }
    };

    finishOAuthLogin();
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
