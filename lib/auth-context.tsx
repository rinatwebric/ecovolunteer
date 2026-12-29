import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import { supabase } from "./supabase";
import { isDemoMode } from "./data-mode";
import { getCurrentMonthKey, getCurrentWeekKey } from "./date-keys";
import { queryClient } from "./query-client";
import { getDb, genId } from "./demo/store";
import { demoCredentials, getDemoUserId, setDemoUserId, DEMO_ACCOUNTS } from "./demo/session";
import { getCurrentLanguage, tCurrent } from "./i18n";
import { usePreferences } from "./preferences";

interface AuthUser {
  id: string;
  username: string;
  name: string;
  city: string | null;
  avatarUrl: string | null;
  pointsTotal: number;
  pointsWeek: number;
  pointsMonth: number;
  isAdmin: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string, city?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginAsDemo: (role: "user" | "admin") => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const isSameUser = (a: AuthUser | null, b: AuthUser | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.id === b.id &&
    a.username === b.username &&
    a.name === b.name &&
    a.city === b.city &&
    a.avatarUrl === b.avatarUrl &&
    a.pointsTotal === b.pointsTotal &&
    a.pointsWeek === b.pointsWeek &&
    a.pointsMonth === b.pointsMonth &&
    a.isAdmin === b.isAdmin);

const mapAuthUser = (data: any): AuthUser => ({
  id: data.id,
  username: data.username,
  name: getCurrentLanguage() === "ru" && data.name_ru ? data.name_ru : data.name,
  city: getCurrentLanguage() === "ru" && data.city_ru ? data.city_ru : data.city,
  avatarUrl: data.avatar_url,
  pointsTotal: data.points_total ?? 0,
  // Stored week/month points belong to the period in week_key/month_key;
  // outside that period they must read as zero, not as "this week".
  pointsWeek: data.week_key === getCurrentWeekKey() ? data.points_week ?? 0 : 0,
  pointsMonth: data.month_key === getCurrentMonthKey() ? data.points_month ?? 0 : 0,
  isAdmin: data.is_admin ?? false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { language } = usePreferences();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      if (isDemoMode) {
        const userId = getDemoUserId();
        if (!userId) {
          setUser(null);
          return;
        }
        const profile = getDb().profiles.find((p) => p.id === userId);
        const nextUser = profile ? mapAuthUser(profile) : null;
        setUser((prev) => (isSameUser(prev, nextUser) ? prev : nextUser));
        return;
      }

      const session = await supabase.auth.getSession();
      const authUser = session.data.session?.user;
      if (!authUser) {
        setUser(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id,username,name,city,avatar_url,points_total,points_week,points_month,week_key,month_key,is_admin")
        .eq("id", authUser.id)
        .single();
      if (error || !data) {
        setUser(null);
        return;
      }

      const nextUser = mapAuthUser(data);
      setUser((prev) => (isSameUser(prev, nextUser) ? prev : nextUser));
    } catch {
      setUser(null);
    }
  }, []);

  // Demo profile name/city have language twins — re-map on switch.
  useEffect(() => {
    if (user) void refreshUser();
  }, [language, refreshUser, user]);

  useEffect(() => {
    refreshUser().finally(() => setIsLoading(false));
    if (isDemoMode) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      refreshUser();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (isDemoMode) {
        const expected = demoCredentials.get(email);
        const profile = getDb().profiles.find((p) => p.username === email);
        if (!profile || expected !== password) {
          throw new Error(tCurrent("error.invalidDemoCredentials"));
        }
        setDemoUserId(profile.id);
        queryClient.clear();
        await refreshUser();
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        throw new Error(error.message || tCurrent("error.loginFailed"));
      }
      queryClient.clear();
      await refreshUser();
    },
    [refreshUser]
  );

  const register = useCallback(
    async (email: string, password: string, fullName: string, city?: string) => {
      if (isDemoMode) {
        const db = getDb();
        if (db.profiles.some((p) => p.username === email)) {
          throw new Error(tCurrent("error.emailTaken"));
        }
        const profile = {
          id: genId("demo-user"),
          username: email,
          name: fullName,
          city: city || null,
          avatar_url: null,
          points_total: 0,
          points_week: 0,
          points_month: 0,
          week_key: getCurrentWeekKey(),
          month_key: getCurrentMonthKey(),
          is_admin: false,
          created_at: new Date().toISOString(),
        };
        db.profiles.push(profile);
        demoCredentials.set(email, password);
        setDemoUserId(profile.id);
        queryClient.clear();
        await refreshUser();
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) {
        throw new Error(error.message || tCurrent("error.registerFailed"));
      }
      const userId = data.user?.id;
      if (!userId) {
        throw new Error(tCurrent("error.createUserFailed"));
      }
      // With "confirm email" enabled there is no session yet: the profile
      // row is created by the auth trigger (see supabase/schema.sql) and
      // inserting it here would be rejected by RLS.
      if (!data.session?.access_token) {
        throw new Error(tCurrent("error.confirmEmail"));
      }
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: userId,
            username: email,
            name: fullName,
            city: city || null,
          },
          { onConflict: "id" }
        );
      if (profileError) {
        throw new Error(profileError.message || tCurrent("error.createProfileFailed"));
      }
      queryClient.clear();
      await refreshUser();
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    if (isDemoMode) {
      setDemoUserId(null);
      queryClient.clear();
      setUser(null);
      return;
    }
    await supabase.auth.signOut();
    queryClient.clear();
    setUser(null);
  }, []);

  const loginAsDemo = useCallback(
    async (role: "user" | "admin") => {
      if (!isDemoMode) {
        throw new Error(tCurrent("error.demoLoginOnlyDemo"));
      }
      setDemoUserId(role === "admin" ? DEMO_ACCOUNTS.admin.id : DEMO_ACCOUNTS.volunteer.id);
      queryClient.clear();
      await refreshUser();
    },
    [refreshUser]
  );

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, refreshUser, loginAsDemo }),
    [user, isLoading, login, register, logout, refreshUser, loginAsDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error(tCurrent("error.useAuthProvider"));
  return ctx;
}
