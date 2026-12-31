"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import axiosInstance from "@/lib/axios";
import {
  clearAuth,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken,
  StoredUser,
} from "@/lib/auth";

export interface RegisterResult {
  requiresVerification?: boolean;
  message?: string;
  verificationUrl?: string;
}

export interface LoginSecurityInfo {
  sessionReplaced?: boolean;
  suspiciousActivity?: boolean;
  alertsTriggered?: string[];
  passwordExpired?: boolean;
  passwordAgeDays?: number;
}

interface AuthContextValue {
  user: StoredUser | null;
  token: string | null;
  isLoading: boolean;
  isLoggedIn: boolean;
  loginSecurity: LoginSecurityInfo | null;
  clearLoginSecurity: () => void;
  hasPermission: (permission: string) => boolean;
  hasRole: (...roles: string[]) => boolean;
  login: (email: string, password: string) => Promise<LoginSecurityInfo | null>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loginSecurity, setLoginSecurity] = useState<LoginSecurityInfo | null>(
    null
  );

  useEffect(() => {
    const storedToken = getToken();
    const storedUser = getStoredUser();

    if (storedToken && storedUser) {
      setTokenState(storedToken);
      setUser(storedUser);
    }

    setIsLoading(false);
  }, []);

  const clearLoginSecurity = useCallback(() => setLoginSecurity(null), []);

  const login = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.post("/api/auth/login", {
          email,
          password,
        });

        setToken(data.token);
        setStoredUser(data.user);
        setTokenState(data.token);
        setUser(data.user);
        setLoginSecurity(data.security || null);

        if (data.security?.passwordExpired) {
          router.push("/dashboard?tab=security");
        } else {
          router.push("/dashboard");
        }
        return data.security || null;
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.post("/api/auth/register", {
          name,
          email,
          password,
        });

        if (data.requiresVerification) {
          return {
            requiresVerification: true,
            message: data.message,
            verificationUrl: data.verificationUrl,
          };
        }

        if (data.token && data.user) {
          setToken(data.token);
          setStoredUser(data.user);
          setTokenState(data.token);
          setUser(data.user);
          router.push("/dashboard");
        }

        return { message: data.message };
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const logout = useCallback(async () => {
    try {
      if (getToken()) {
        await axiosInstance.post("/api/auth/logout");
      }
    } catch {
      // ignore if token already expired/revoked
    } finally {
      clearAuth();
      setTokenState(null);
      setUser(null);
      setLoginSecurity(null);
      router.push("/");
    }
  }, [router]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get("/api/auth/me");
      setStoredUser(data.user);
      setUser(data.user);
    } catch {
      await logout();
    }
  }, [logout]);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      const perms = user.permissions || [];
      if (perms.length > 0) return perms.includes(permission);
      // Fallback for legacy stored sessions before refresh
      const role = (user.role || "student").toLowerCase();
      if (role === "admin") return true;
      if (role === "mentor") {
        return !permission.startsWith("admin:");
      }
      return (
        !permission.startsWith("admin:") && !permission.startsWith("mentor:")
      );
    },
    [user]
  );

  const hasRole = useCallback(
    (...roles: string[]) => {
      if (!user) return false;
      const current = (user.role || "student").toLowerCase();
      return roles.map((r) => r.toLowerCase()).includes(current);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isLoggedIn: !!token && !!user,
      loginSecurity,
      clearLoginSecurity,
      hasPermission,
      hasRole,
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      token,
      isLoading,
      loginSecurity,
      clearLoginSecurity,
      hasPermission,
      hasRole,
      login,
      register,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext };
