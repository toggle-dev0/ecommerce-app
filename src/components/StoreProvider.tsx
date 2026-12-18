'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { ProductVisual } from './ProductVisual';
import { formatNgn, type ProductDTO, type PublicUser, type StoreSettingsDTO } from '@/lib/types';

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  volume: string;
  priceNgn: number;
  imageUrl: string;
  stock: number;
  quantity: number;
}

interface StoreContextValue {
  user: PublicUser | null;
  adminClaimed: boolean;
  neonAuthConfigured: boolean;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  settings: StoreSettingsDTO;
  refreshSettings: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalNgn: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addToCart: (product: ProductDTO, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
}

const CART_STORAGE_KEY = 'kora_botanicals_cart_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  initialSettings,
  children,
}: {
  initialSettings: StoreSettingsDTO;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [neonAuthConfigured, setNeonAuthConfigured] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [settings, setSettings] = useState<StoreSettingsDTO>(initialSettings);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          user: PublicUser | null;
          adminClaimed: boolean;
          neonAuthConfigured: boolean;
        };
        setUser(data.user);
        setAdminClaimed(data.adminClaimed);
        setNeonAuthConfigured(data.neonAuthConfigured);
      }
    } catch {
      // Keep non-blocking guest state
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { settings: StoreSettingsDTO };
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // Keep initial settings
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(parsed.filter((item) => item && item.productId && item.quantity > 0));
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setCartHydrated(true);
    }
  }, [refreshAuth]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota issues
    }
  }, [cart, cartHydrated]);

  const addToCart = useCallback((product: ProductDTO, qty = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + qty);
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: nextQty, priceNgn: product.priceNgn, stock: product.stock }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          volume: product.volume,
          priceNgn: product.priceNgn,
          imageUrl: product.imageUrl,
          stock: product.stock,
          quantity: Math.min(product.stock, Math.max(1, qty)),
        },
      ];
    });
    setDrawerOpen(true);
  }, []);

  const updateCartQty = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(Math.max(1, qty), Math.max(1, i.stock)) }
          : i
      );
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalNgn = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceNgn * item.quantity, 0),
    [cart]
  );

  const freeShippingRemaining = Math.max(
    0,
    settings.freeShippingThresholdNgn - cartSubtotalNgn
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      adminClaimed,
      neonAuthConfigured,
      authLoading,
      refreshAuth,
      settings,
      refreshSettings,
      cart,
      cartCount,
      cartSubtotalNgn,
      drawerOpen,
      setDrawerOpen,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    }),
    [
      user,
      adminClaimed,
      neonAuthConfigured,
      authLoading,
      refreshAuth,
      settings,
      refreshSettings,
      cart,
      cartCount,
      cartSubtotalNgn,
      drawerOpen,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}

      {/* Slide-Over Shopping Bag Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1C241E]/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
          <div className="fixed inset-0" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-full max-w-md bg-[#F9F8F5] h-full flex flex-col border-l border-[#E2DFD7]">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E2DFD7] bg-white">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#2F4F3E]" strokeWidth={1.75} />
                <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
                  Your Bag ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close bag"
                className="p-2 text-[#5A635B] hover:text-[#1C241E] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length > 0 && settings.freeShippingThresholdNgn > 0 && (
              <div className="px-6 py-3 bg-[#F1EFE9] border-b border-[#E2DFD7] text-xs text-[#5A635B]">
                {freeShippingRemaining === 0 ? (
                  <span className="text-[#2F4F3E] font-medium">
                    Complimentary nationwide shipping unlocked
                  </span>
                ) : (
                  <span>
                    Add{' '}
                    <span className="font-mono-num text-[#1C241E] font-medium">
                      {formatNgn(freeShippingRemaining, settings.currency)}
                    </span>{' '}
                    more for complimentary shipping
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
              {cart.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <p className="font-display text-2xl text-[#1C241E]">
                    Your apothecary bag is empty
                  </p>
                  <p className="text-sm text-[#5A635B] max-w-xs mx-auto">
                    Explore our botanical cleansers, serums, and barrier creams to build your ritual.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex items-center justify-center px-6 py-2.5 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Browse Formulations
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex gap-4 pb-5 border-b border-[#E2DFD7] last:border-b-0"
                  >
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="w-24 h-20 rounded-md overflow-hidden border border-[#E2DFD7] shrink-0 bg-[#EFECE4]"
                    >
                      <ProductVisual
                        imageUrl={item.imageUrl}
                        name={item.name}
                        volume={item.volume}
                      />
                    </Link>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setDrawerOpen(false)}
                            className="text-sm font-semibold text-[#1C241E] hover:text-[#2F4F3E] leading-snug"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[#5A635B] hover:text-[#DC2626] p-1 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-[#5A635B] mt-0.5">{item.volume}</p>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E2DFD7] bg-white rounded-md">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="px-2.5 py-1.5 text-[#5A635B] hover:text-[#1C241E] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-mono-num text-[#1C241E]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                            disabled={item.quantity >= item.stock}
                            aria-label="Increase quantity"
                            className="px-2.5 py-1.5 text-[#5A635B] hover:text-[#1C241E] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-mono-num font-medium text-[#1C241E]">
                          {formatNgn(item.priceNgn * item.quantity, settings.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 bg-white border-t border-[#E2DFD7] space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#5A635B]">
                    <span>Subtotal</span>
                    <span className="font-mono-num text-[#1C241E] font-medium">
                      {formatNgn(cartSubtotalNgn, settings.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-[#5A635B]">
                    <span>Estimated Shipping</span>
                    <span className="font-mono-num">
                      {cartSubtotalNgn >= settings.freeShippingThresholdNgn
                        ? 'Complimentary'
                        : formatNgn(settings.flatShippingNgn, settings.currency)}
                    </span>
                  </div>
                </div>
                <Link
                  href="/checkout"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full inline-flex items-center justify-center px-6 py-3 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors whitespace-nowrap"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
