import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, ApiError, type ApiRequestOptions } from "@/shared/api/client";
import type {
  AuthUser,
  Brand,
  Category,
  StoreBootstrapResponse,
  StoreSettings,
} from "@/shared/api/types";
import { FALLBACK_SETTINGS } from "@/shared/config/fallbackData";
import { getTelegramInitData } from "@/shared/telegram/tgClient";
import {
  readStorageString,
  removeStorageItem,
  writeStorageString,
} from "@/shared/utils/storage";

const ADMIN_TOKEN_KEY = "atlete_admin_bearer_v1";

export type AdminAuthStatus = "checking" | "otp" | "denied" | "authenticated";

interface AdminMeta {
  brands: Brand[];
  categories: Category[];
}

interface AdminContextValue {
  authStatus: AdminAuthStatus;
  authError: string;
  deniedTelegramId: number | null;
  user: AuthUser | null;
  meta: AdminMeta;
  storeSettings: StoreSettings;
  setStoreSettings: (s: StoreSettings) => void;
  loginWithOtp: (code: string) => Promise<void>;
  logout: () => void;
  refreshMeta: () => Promise<void>;
  adminFetch: <T>(url: string, options?: ApiRequestOptions) => Promise<T>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string>(() => readStorageString(ADMIN_TOKEN_KEY));
  const initialTokenRef = useRef(token);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>("checking");
  const [authError, setAuthError] = useState("");
  const [deniedTelegramId, setDeniedTelegramId] = useState<number | null>(null);
  const [meta, setMeta] = useState<AdminMeta>({ brands: [], categories: [] });
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);

  const adminFetch = useCallback(
    async <T,>(url: string, options: ApiRequestOptions = {}): Promise<T> => {
      return apiRequest<T>(url, {
        ...options,
        bearerToken: options.bearerToken ?? (token || undefined),
      });
    },
    [token]
  );

  const loadMetaWithToken = useCallback(async (activeToken?: string) => {
    try {
      const [metaData, bootstrap] = await Promise.all([
        apiRequest<AdminMeta>("/api/admin/products/meta", {
          bearerToken: activeToken || undefined,
        }),
        apiRequest<StoreBootstrapResponse>("/api/store/bootstrap"),
      ]);
      setMeta(metaData);
      if (bootstrap.settings) {
        setStoreSettings(bootstrap.settings);
      }
    } catch {
      // Non-fatal fallback
    }
  }, []);

  const refreshMeta = useCallback(async () => {
    await loadMetaWithToken(token);
  }, [loadMetaWithToken, token]);

  const enterAuthenticated = useCallback(
    async (auth: AuthUser) => {
      const nextToken = auth.token || token;
      if (auth.token) {
        setToken(auth.token);
        writeStorageString(ADMIN_TOKEN_KEY, auth.token);
      }
      setUser(auth);
      setAuthError("");
      setAuthStatus("authenticated");
      await loadMetaWithToken(nextToken);
    },
    [token, loadMetaWithToken]
  );

  useEffect(() => {
    let cancelled = false;

    async function completeAuth(auth: AuthUser) {
      const nextToken = auth.token || initialTokenRef.current;
      if (auth.token) {
        setToken(auth.token);
        writeStorageString(ADMIN_TOKEN_KEY, auth.token);
      }
      setUser(auth);
      setAuthError("");
      setAuthStatus("authenticated");
      await loadMetaWithToken(nextToken);
    }

    async function authenticate() {
      const initData = getTelegramInitData();
      if (initData) {
        try {
          const auth = await apiRequest<AuthUser>("/api/auth/telegram", {
            method: "POST",
            body: { init_data: initData },
          });
          if (cancelled) return;
          if (auth.role !== "admin" && auth.role !== "moderator") {
            setDeniedTelegramId(auth.telegram_id);
            setAuthStatus("denied");
            return;
          }
          await completeAuth(auth);
          return;
        } catch (err) {
          if (cancelled) return;
          setAuthError(err instanceof ApiError ? err.message : "Telegram auth failed");
          setAuthStatus("otp");
          return;
        }
      }

      if (initialTokenRef.current) {
        try {
          const me = await apiRequest<AuthUser>("/api/auth/me", {
            bearerToken: initialTokenRef.current,
          });
          if (cancelled) return;
          await completeAuth(me);
          return;
        } catch {
          if (cancelled) return;
          setToken("");
          removeStorageItem(ADMIN_TOKEN_KEY);
        }
      }

      if (!cancelled) {
        setAuthStatus("otp");
      }
    }

    void authenticate();
    return () => {
      cancelled = true;
    };
  }, [loadMetaWithToken]);

  const loginWithOtp = useCallback(
    async (code: string) => {
      setAuthError("");
      try {
        const auth = await apiRequest<AuthUser>("/api/auth/otp-login", {
          method: "POST",
          body: { code: code.trim() },
        });
        await enterAuthenticated(auth);
      } catch (err) {
        setAuthError(err instanceof ApiError ? err.message : "Login failed");
        throw err;
      }
    },
    [enterAuthenticated]
  );

  const logout = useCallback(() => {
    setToken("");
    setUser(null);
    setAuthError("");
    removeStorageItem(ADMIN_TOKEN_KEY);
    setAuthStatus("otp");
  }, []);

  const value = useMemo<AdminContextValue>(
    () => ({
      authStatus,
      authError,
      deniedTelegramId,
      user,
      meta,
      storeSettings,
      setStoreSettings,
      loginWithOtp,
      logout,
      refreshMeta,
      adminFetch,
    }),
    [
      authStatus,
      authError,
      deniedTelegramId,
      user,
      meta,
      storeSettings,
      loginWithOtp,
      logout,
      refreshMeta,
      adminFetch,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider");
  return ctx;
}
