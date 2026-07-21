// Service gọi trực tiếp lipstick_service (FastAPI) để lấy vùng môi (lip mask).
// lipstick_service/app.py đã tự cấu hình CORS cho phép gọi thẳng từ Vite (localhost:5173),
// nên không cần đi qua Laravel như AcneAnalysisController.
//
// Đổi VITE_LIP_AI_URL trong file .env của frontend nếu bạn chạy FastAPI ở cổng khác 8002,
// ví dụ: VITE_LIP_AI_URL=http://127.0.0.1:8002

const LIP_AI_URL =
    import.meta.env.VITE_LIP_AI_URL || 'http://127.0.0.1:8002';

/**
 * Gửi 1 ảnh khuôn mặt lên lipstick_service để nhận về mask vùng môi.
 * @param {File} imageFile
 * @returns {Promise<{success:boolean, data:{image_width:number, image_height:number, mouth_box:object, lip_mask_data_url:string}}>}
 */
export async function analyzeLips(imageFile) {
    if (!(imageFile instanceof File)) {
        throw new Error('Bạn chưa chọn ảnh hợp lệ.');
    }

    const formData = new FormData();
    formData.append('image', imageFile);

    const response = await fetch(`${LIP_AI_URL}/api/lips/analyze`, {
        method: 'POST',
        body: formData,
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        const message =
            payload?.detail || payload?.message || 'AI không thể xử lý ảnh.';
        throw new Error(message);
    }

    return payload;
}