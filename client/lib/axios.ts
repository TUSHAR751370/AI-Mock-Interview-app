import axios from "axios";

const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  timeout: 30000,
});

// ── Request interceptor — attach token automatically ──────
axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      if (config.data instanceof FormData) {
        if (config.headers) {
          delete config.headers["Content-Type"];
          if (typeof (config.headers as any).delete === "function") {
            (config.headers as any).delete("Content-Type");
          }
        }
      } else if (config.headers && !config.headers["Content-Type"]) {
        config.headers["Content-Type"] = "application/json";
      }

      const token = localStorage.getItem("token");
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
    const reqUrl: string = error.config?.url || "";
    const skipRedirect =
      reqUrl.includes("/api/auth/login") ||
      reqUrl.includes("/api/auth/register") ||
      reqUrl.includes("/api/auth/change-password") ||
      reqUrl.includes("/api/auth/reset-password") ||
      reqUrl.includes("/api/auth/verify-email");

    if (error.response?.status === 401 && !skipRedirect) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        if (window.location.pathname !== "/login") {
          const reason =
            error.response?.data?.code === "SESSION_REVOKED"
              ? "?reason=session_revoked"
              : "";
          window.location.href = `/login${reason}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
