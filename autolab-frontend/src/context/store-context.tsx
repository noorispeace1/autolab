"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import type { AuthUser, CartItem, Language } from "@/types/catalog";

interface RegisterInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

export interface AuthActionResult {
  ok: boolean;
  code?: string;
  error?: string;
  isAdmin?: boolean;
  adminToken?: string;
}

interface StoreContextValue {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  lang: Language;
  setLang: (lang: Language) => void;
  user: AuthUser | null;
  authLoading: boolean;
  loginUser: (input: LoginInput) => Promise<AuthActionResult>;
  registerUser: (input: RegisterInput) => Promise<AuthActionResult>;
  logoutUser: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = "autolab-cart-v1";
const LANG_STORAGE_KEY = "autolab-lang-v1";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lang, setLangState] = useState<Language>("en");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate cart, language, and verified server session cookie
  useEffect(() => {
    const controller = new AbortController();

    const frame = requestAnimationFrame(async () => {
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) setItems(parsed);
        }
        const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
        if (savedLang === "bn" || savedLang === "en") {
          setLangState(savedLang);
        }
        // Clean up any legacy demo localStorage user keys
        localStorage.removeItem("autolab-user-v1");
        localStorage.removeItem("autolab-accounts-v1");
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }

      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data?.user ?? null);
        } else {
          setUser(null);
        }
      } catch {
        // Ignore abort / network errors
      } finally {
        if (!controller.signal.aborted) {
          setAuthLoading(false);
        }
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, hydrated]);

  const setLang = useCallback((nextLang: Language) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const registerUser = useCallback(
    async ({
      name,
      email,
      phone,
      password,
    }: RegisterInput): Promise<AuthActionResult> => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, email, phone, password }),
        });
        const data = await res.json();

        if (!res.ok || !data?.ok) {
          return {
            ok: false,
            error: data?.error || "Could not create account. Please try again.",
          };
        }

        setUser(data.user);
        if (data.adminToken && typeof window !== "undefined") {
          try {
            localStorage.setItem("autolab_admin_token", data.adminToken);
          } catch {
            // Ignore storage errors
          }
        }
        return {
          ok: true,
          isAdmin: Boolean(data.isAdmin),
          adminToken: data.adminToken,
        };
      } catch {
        return {
          ok: false,
          error: "Network error while creating account. Please try again.",
        };
      }
    },
    []
  );

  const loginUser = useCallback(
    async ({ email, password }: LoginInput): Promise<AuthActionResult> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();

        if (!res.ok || !data?.ok) {
          return {
            ok: false,
            code: data?.code,
            error:
              data?.error ||
              "Account not registered or password incorrect. Please register first.",
          };
        }

        setUser(data.user);
        if (data.adminToken && typeof window !== "undefined") {
          try {
            localStorage.setItem("autolab_admin_token", data.adminToken);
          } catch {
            // Ignore storage errors
          }
        }
        return {
          ok: true,
          isAdmin: Boolean(data.isAdmin),
          adminToken: data.adminToken,
        };
      } catch {
        return {
          ok: false,
          error: "Sign in failed. Please check your connection and try again.",
        };
      }
    },
    []
  );

  const logoutUser = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors
    }
    try {
      localStorage.removeItem("autolab_admin_token");
    } catch {
      // Ignore storage errors
    }
    setUser(null);
    toast.success("Signed out successfully");
  }, []);

  const addItem = useCallback(
    (incoming: Omit<CartItem, "quantity"> & { quantity?: number }) => {
      const qty = Math.max(1, incoming.quantity ?? 1);
      setItems((prev) => {
        const existing = prev.find((i) => i._id === incoming._id);
        if (existing) {
          return prev.map((i) =>
            i._id === incoming._id ? { ...i, quantity: i.quantity + qty } : i
          );
        }
        return [
          ...prev,
          {
            _id: incoming._id,
            title: incoming.title,
            slug: incoming.slug,
            price: incoming.price,
            image: incoming.image,
            quantity: qty,
          },
        ];
      });
      toast.success(`${qty} × ${incoming.title} added to bag`);
    },
    []
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i._id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i._id !== id));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i._id === id ? { ...i, quantity } : i))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const totalPrice = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      items,
      totalItems,
      totalPrice,
      isCartOpen,
      setIsCartOpen,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      lang,
      setLang,
      user,
      authLoading,
      loginUser,
      registerUser,
      logoutUser,
    }),
    [
      items,
      totalItems,
      totalPrice,
      isCartOpen,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      lang,
      setLang,
      user,
      authLoading,
      loginUser,
      registerUser,
      logoutUser,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used within StoreProvider");
  }
  return ctx;
}
