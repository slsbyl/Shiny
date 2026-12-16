import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerSessionHooks } from "@/lib/api";
import { authApi, type Session } from "@/api/auth";
import { isObject, LEGACY_KEYS, readJson, removeKey, STORAGE_KEYS, writeJson } from "@/lib/storage";
import type { User } from "@/types";

/**
 * One place that owns sign-in state (customers and staff).
 * The role stored here only decides what the UI shows; every protected call is
 * authorised again by the server.
 */

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isStaff: boolean;
  /** True until a stored session has been checked against the server. */
  isRestoring: boolean;
  signIn: (session: Session) => void;
  signOut: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const isSession = (value: unknown): value is Session =>
  isObject(value) &&
  typeof value.token === "string" &&
  isObject(value.user) &&
  typeof value.user._id === "string" &&
  typeof value.user.role === "string";

const clearLegacyKeys = () => LEGACY_KEYS.forEach(removeKey);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(() => readJson(STORAGE_KEYS.session, isSession));
  const [isRestoring, setIsRestoring] = useState(() => session !== null);

  // Refs let the HTTP interceptors read the latest token without re-registering.
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const signOut = useCallback(() => {
    removeKey(STORAGE_KEYS.session);
    setSession(null);
  }, []);

  // Registered during render (not in an effect) because children's effects run first and
  // may already be issuing authenticated requests.
  registerSessionHooks({ getToken: () => sessionRef.current?.token ?? null, onUnauthorized: signOut });

  useEffect(clearLegacyKeys, []);

  const signIn = useCallback((next: Session) => {
    writeJson(STORAGE_KEYS.session, next);
    setSession(next);
  }, []);

  const refreshUser = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    try {
      const user = await authApi.me();
      const next = { token: current.token, user };
      writeJson(STORAGE_KEYS.session, next);
      setSession(next);
    } catch {
      // 401s are handled by the interceptor; other failures (offline) keep the cached user.
    }
  }, []);

  // Re-validate stored sessions once on load so a revoked token or changed role is noticed.
  useEffect(() => {
    let active = true;
    if (sessionRef.current) {
      refreshUser().finally(() => active && setIsRestoring(false));
    }
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const value = useMemo<AuthContextValue>(() => {
    const user = session?.user ?? null;
    return {
      user,
      isAuthenticated: user !== null,
      isStaff: user?.role === "owner" || user?.role === "admin",
      isRestoring,
      signIn,
      signOut,
      refreshUser,
    };
  }, [session, isRestoring, signIn, signOut, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
