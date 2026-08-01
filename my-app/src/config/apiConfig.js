const LOCAL_API_URL = "http://127.0.0.1:8000/api";
const PRODUCTION_API_URL = "https://ellybeauty-api.onrender.com/api";

const LOCAL_LIP_AI_URL = "http://127.0.0.1:8002";
const PRODUCTION_LIP_AI_URL = "https://ellybeauty-lip-ai.onrender.com";

const trimTrailingSlashes = (value) => String(value || "").replace(/\/+$/, "");

const configuredApiUrl =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL;

export const API_URL = trimTrailingSlashes(
    configuredApiUrl ||
    (import.meta.env.DEV ? LOCAL_API_URL : PRODUCTION_API_URL)
);

export const BACKEND_URL = API_URL.replace(/\/api$/, "");

export const LIP_AI_URL = trimTrailingSlashes(
    import.meta.env.VITE_LIP_AI_URL ||
    (import.meta.env.DEV ? LOCAL_LIP_AI_URL : PRODUCTION_LIP_AI_URL)
);
