import { useCallback, useRef, useState } from 'react';

/* ---------------------------------------------------------
   useToast — hiển thị thông báo góc phải màn hình
   Dùng: const { toasts, showToast, ToastContainer } = useToast();
--------------------------------------------------------- */
export function useToast() {
    const [toasts, setToasts] = useState([]);
    const idRef = useRef(0);

    const showToast = useCallback((message, type = 'info') => {
        const id = ++idRef.current;
        setToasts((prev) => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3200);
    }, []);

    const ToastContainer = () => (
        <div className="ap-toast-wrap">
            {toasts.map((t) => (
                <div key={t.id} className={`ap-toast ${t.type}`}>{t.message}</div>
            ))}
        </div>
    );

    return { showToast, ToastContainer };
}
