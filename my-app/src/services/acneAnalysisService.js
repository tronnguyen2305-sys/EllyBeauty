import axios from 'axios';
import { API_URL as API_BASE_URL } from '../config/environment';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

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
                runtimeTr(`Thiếu ảnh vùng ${zoneCode}.`, `Missing image for facial zone ${zoneCode}.`)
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

    const headers = { 'Accept-Language': getCurrentLanguage() };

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
