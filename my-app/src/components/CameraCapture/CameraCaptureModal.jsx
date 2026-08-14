import { useEffect, useRef, useState } from 'react';
import './CameraCaptureModal.css';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Modal mở camera thật của thiết bị (qua getUserMedia) để chụp ảnh trực tiếp,
 * thay vì chỉ mở trình chọn file. Dùng chung cho SkinAnalysis và LipstickTryOn.
 *
 * Props:
 * - open: boolean - có hiển thị modal hay không
 * - title: string - tiêu đề modal
 * - onCapture(file: File): gọi khi người dùng bấm chụp, trả về 1 File ảnh JPEG
 * - onClose(): gọi khi đóng modal (bấm X, chụp xong, hoặc bấm ra ngoài)
 */
export default function CameraCaptureModal({ open, title, onCapture, onClose }) {
    const { tr } = useTranslation();
    const modalTitle = title || tr('Chụp ảnh', 'Take photo');
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [error, setError] = useState('');
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!open) return undefined;

        setError('');
        setReady(false);

        if (!navigator.mediaDevices?.getUserMedia) {
            setError(tr('Trình duyệt của bạn không hỗ trợ mở camera. Hãy dùng "Tải ảnh" thay thế.', 'Your browser does not support camera access. Please use "Upload photo" instead.'));
            return undefined;
        }

        let cancelled = false;

        navigator.mediaDevices
            .getUserMedia({ video: { facingMode: 'user' }, audio: false })
            .then((stream) => {
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
                setReady(true);
            })
            .catch(() => {
                if (!cancelled) {
                    setError(
                        tr('Không thể truy cập camera. Hãy cho phép quyền camera cho trang này trên trình duyệt, hoặc dùng "Tải ảnh" thay thế.', 'Unable to access the camera. Please allow camera permission for this site, or use "Upload photo" instead.')
                    );
                }
            });

        return () => {
            cancelled = true;
            streamRef.current?.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        };
    }, [open]);

    const stopStream = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
    };

    const handleClose = () => {
        stopStream();
        onClose?.();
    };

    const handleShutter = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) return;

        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);

        canvas.toBlob(
            (blob) => {
                if (!blob) return;
                const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
                stopStream();
                onCapture(file);
                onClose?.();
            },
            'image/jpeg',
            0.92
        );
    };

    if (!open) return null;

    return (
        <div className="cam-overlay" role="dialog" aria-modal="true" onClick={handleClose}>
            <div className="cam-modal" onClick={(e) => e.stopPropagation()}>
                <div className="cam-header">
                    <h3>{modalTitle}</h3>
                    <button type="button" className="cam-close" onClick={handleClose} aria-label={tr('Đóng', 'Close')}>
                        ✕
                    </button>
                </div>

                <div className="cam-video-wrap">
                    {error ? (
                        <div className="cam-error">{error}</div>
                    ) : (
                        <video ref={videoRef} autoPlay playsInline muted className="cam-video" />
                    )}
                </div>

                {!error && (
                    <div className="cam-controls">
                        <button
                            type="button"
                            className="cam-shutter"
                            onClick={handleShutter}
                            disabled={!ready}
                            aria-label={tr('Chụp ảnh', 'Take photo')}
                        >
                            <span className="cam-shutter-inner" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}