import axios from 'axios';
import { API_URL } from '../config/environment';

const api = axios.create({
  baseURL: API_URL,

  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use(
    (config) => {
        const language = localStorage.getItem('language') || 'vi';
        config.headers['Accept-Language'] = language;
        
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {

        if (error.response) {
            console.error('API Error:', error.response.data);
        } else if (error.request) {
            console.error('Network Error:', error.request);
        } else {
            console.error('Error:', error.message);
        }
        return Promise.reject(error);
    }
);

export default api;