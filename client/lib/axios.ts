import axios from 'axios';

const axiosInstance = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
    timeout: 30000,
});

// ── Request interceptor — attach token automatically ──────
axiosInstance.interceptors.request.use(
    (config) => {
        // runs in browser only
        if (typeof window !== 'undefined') {
            if (config.data instanceof FormData) {
                // Let browser set multipart/form-data with boundary
                if (config.headers) {
                    delete config.headers['Content-Type'];
                    if (typeof (config.headers as any).delete === 'function') {
                        (config.headers as any).delete('Content-Type');
                    }
                }
            } else if (config.headers && !config.headers['Content-Type']) {
                config.headers['Content-Type'] = 'application/json';
            }

            const token = localStorage.getItem('token');
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// ── Response interceptor — handle 401 globally ────────────
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Clear stale auth data and redirect to login
            if (typeof window !== 'undefined') {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;