import { LIP_AI_URL } from '../config/environment';
import { runtimeTr } from '../i18n/runtime';

/**
 * Gửi 1 ảnh khuôn mặt lên lipstick_service để nhận về mask vùng môi.
 * @param {File} imageFile
 * @returns {Promise<{success:boolean, data:{image_width:number, image_height:number, mouth_box:object, lip_mask_data_url:string}}>}
 */
export async function analyzeLips(imageFile) {
    if (!(imageFile instanceof File)) {
        throw new Error(runtimeTr('Bạn chưa chọn ảnh hợp lệ.', 'No valid image was selected.'));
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
            payload?.detail || payload?.message || runtimeTr('AI không thể xử lý ảnh.', 'AI could not process the image.');
        throw new Error(message);
    }

    return payload;
}