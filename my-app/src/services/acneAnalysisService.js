import axios from 'axios';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    'https://ellybeauty-api.onrender.com/api';

const acneAnalysisApi = axios.create({
    baseURL: API_BASE_URL,
    timeout: 300000,
    headers: {
        Accept: 'application/json',
    },
});

const REQUIRED_ZONES = [
    'tran',
    'mui',
    'ma_trai',
    'cam',
    'ma_phai',
];

function getFile(photoValue) {
    if (photoValue instanceof File) {
        return photoValue;
    }

    if (photoValue?.file instanceof File) {
        return photoValue.file;
    }

    return null;
}

export async function analyzeAcneImages(
    photos,
    {
        skinType = 'normal',
        conf = 0.25,
        imgsz = 960,
        token = null,
    } = {}
) {
    const formData = new FormData();

    for (const zoneCode of REQUIRED_ZONES) {
        const file = getFile(
            photos?.[zoneCode]
        );

        if (!file) {
            throw new Error(
                `Thiếu ảnh vùng ${zoneCode}.`
            );
        }

        formData.append(
            `images[${zoneCode}]`,
            file
        );
    }

    formData.append(
        'skin_type',
        skinType
    );

    formData.append(
        'conf',
        String(conf)
    );

    formData.append(
        'imgsz',
        String(imgsz)
    );

    const headers = {};

    if (token) {
        headers.Authorization = (
            `Bearer ${token}`
        );
    }

    const response = await acneAnalysisApi.post(
        '/skin-analysis/analyze',
        formData,
        {
            headers,
        }
    );

    return response.data;
}
