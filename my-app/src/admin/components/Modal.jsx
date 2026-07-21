import { useEffect } from 'react';

/* ---------------------------------------------------------
   Modal — dùng chung cho các popup Xem / Sửa / Xoá
--------------------------------------------------------- */
export default function Modal({ title, onClose, children, footer, wide = false }) {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="ap-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className={`ap-modal ${wide ? 'ap-modal--wide' : ''}`}>
                <div className="ap-modal-header">
                    <h3>{title}</h3>
                    <button type="button" className="ap-modal-close" onClick={onClose} aria-label="Đóng">✕</button>
                </div>
                <div className="ap-modal-body">{children}</div>
                {footer && <div className="ap-modal-footer">{footer}</div>}
            </div>
        </div>
    );
}
