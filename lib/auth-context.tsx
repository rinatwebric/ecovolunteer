import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from "react";
import { supabase } from "./supabase";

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
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const session = await supabase.auth.getSession();
      const authUser = session.data.session?.user;
      if (!authUser) {
        setUser(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id,username,name,city,avatar_url,points_total,points_week,points_month,is_admin")
        .eq("id", authUser.id)
        .single();
      if (error || !data) {
        setUser(null);
        return;
      }

      setUser({
        id: data.id,
        username: data.username,
        name: data.name,
        city: data.city,
        avatarUrl: data.avatar_url,
        pointsTotal: data.points_total ?? 0,
        pointsWeek: data.points_week ?? 0,
        pointsMonth: data.points_month ?? 0,
        isAdmin: data.is_admin ?? false,
      });
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setIsLoading(false));
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      refreshUser();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      throw new Error(error.message || "Не удалось войти");
    }
    await refreshUser();
  };

  const register = async (email: string, password: string, fullName: string, city?: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) {
      throw new Error(error.message || "Не удалось зарегистрироваться");
    }
    const userId = data.user?.id;
    if (!userId) {
      throw new Error("Не удалось создать пользователя");
    }
    const { error: profileError } = await supabase.from("profiles").insert({
      id: userId,
      username: email,
      name: fullName,
      city: city || null,
    });
    if (profileError) {
      throw new Error(profileError.message || "Не удалось создать профиль");
    }
    await refreshUser();
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, refreshUser }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth должен использоваться внутри AuthProvider");
  return ctx;
}
