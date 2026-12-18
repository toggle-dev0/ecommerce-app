'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useStore } from './StoreProvider';
import {
  formatNgn,
  type CategoryDTO,
  type FulfillmentStatus,
  type OrderDTO,
  type ProductDTO,
  type ReviewDTO,
  type StoreSettingsDTO,
} from '@/lib/types';

type AdminTab = 'overview' | 'products' | 'orders' | 'reviews' | 'settings';

interface AdminReviewRow extends ReviewDTO {
  productName: string;
  productSlug: string;
}

interface AdminOverviewData {
  totalRevenueNgn: number;
  totalOrders: number;
  paidOrdersCount: number;
  pendingFulfillmentCount: number;
  lowStockCount: number;
  lowStockProducts: ProductDTO[];
  recentOrders: OrderDTO[];
  totalProducts: number;
  totalReviews: number;
  settings: StoreSettingsDTO;
  databaseMode: string;
}

const IMAGE_PRESETS = [
  { label: 'Botanical Cleanser (Frosted Glass)', url: '/images/product_botanical_cleanser_1797546925770.jpg' },
  { label: 'Vitamin C Serum (Amber Dropper)', url: '/images/product_vitamin_c_serum_1797546925670.jpg' },
  { label: 'Barrier Repair Cream (Ceramic Jar)', url: '/images/product_barrier_cream_1797546925091.jpg' },
  { label: 'Ceramide Body Lotion (Sage Pump)', url: '/images/product_ceramide_lotion_1797546926469.jpg' },
  { label: 'Rosehip Recovery Balm (Amber Jar)', url: '/images/product_rosehip_balm_1797546926825.jpg' },
  { label: 'Botanical Illustration Vessel', url: 'svg:chamomile-milk' },
];

export function AdminDashboardClient() {
  const { user, adminClaimed, authLoading, refreshAuth, refreshSettings } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auth / Claim form states
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFormError, setAuthFormError] = useState('');

  // Dashboard data
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [prodSubtitle, setProdSubtitle] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodIngredients, setProdIngredients] = useState('');
  const [prodSkinTypes, setProdSkinTypes] = useState('');
  const [prodVolume, setProdVolume] = useState('50 ml');
  const [prodPriceNgn, setProdPriceNgn] = useState('25000');
  const [prodStock, setProdStock] = useState('20');
  const [prodThreshold, setProdThreshold] = useState('5');
  const [prodImageUrl, setProdImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodArchived, setProdArchived] = useState(false);
  const [prodFeedback, setProdFeedback] = useState('');

  // Store settings form
  const [setStoreName, setSetStoreName] = useState('');
  const [setCurrency, setSetCurrency] = useState<'NGN' | 'USD' | 'GBP' | 'KES'>('NGN');
  const [setFlatShipping, setSetFlatShipping] = useState('3500');
  const [setFreeThreshold, setSetFreeThreshold] = useState('75000');
  const [setContactEmail, setSetContactEmail] = useState('');
  const [setBannerText, setSetBannerText] = useState('');
  const [setBannerActive, setSetBannerActive] = useState(true);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const data = (await res.json()) as {
        error?: string;
        overview?: AdminOverviewData;
        categories?: CategoryDTO[];
        products?: ProductDTO[];
        orders?: OrderDTO[];
        reviews?: AdminReviewRow[];
      };
      if (!res.ok) {
        setError(data.error || 'Unable to load vendor dashboard.');
        return;
      }
      if (data.overview) {
        setOverview(data.overview);
        setSetStoreName(data.overview.settings.storeName);
        setSetCurrency(
          (data.overview.settings.currency as 'NGN' | 'USD' | 'GBP' | 'KES') || 'NGN'
        );
        setSetFlatShipping(String(data.overview.settings.flatShippingNgn));
        setSetFreeThreshold(String(data.overview.settings.freeShippingThresholdNgn));
        setSetContactEmail(data.overview.settings.contactEmail);
        setSetBannerText(data.overview.settings.announcementText);
        setSetBannerActive(data.overview.settings.announcementActive);
      }
      if (data.categories) {
        setCategories(data.categories);
        setProdCategoryId((prev) => prev || data.categories?.[0]?.id || '');
      }
      if (data.products) setProducts(data.products);
      if (data.orders) setOrders(data.orders);
      if (data.reviews) setReviews(data.reviews);
    } catch {
      setError('Network error while loading vendor console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadDashboard();
    }
  }, [user, loadDashboard]);

  async function handleAdminAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthFormError('');

    try {
      const endpoint = adminClaimed ? '/api/auth/login' : '/api/auth/admin-claim';
      const payload = adminClaimed
        ? { email: authEmail, password: authPassword }
        : { name: authName, email: authEmail, password: authPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAuthFormError(data.error || 'Authentication failed.');
        return;
      }
      await refreshAuth();
    } catch {
      setAuthFormError('Network error during vendor authentication.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  function openNewProductForm() {
    setEditingProductId(null);
    setProdName('');
    setProdSlug('');
    setProdSubtitle('');
    setProdDescription('');
    setProdIngredients('');
    setProdSkinTypes('');
    setProdVolume('50 ml');
    setProdPriceNgn('24000');
    setProdStock('20');
    setProdThreshold('5');
    setProdImageUrl(IMAGE_PRESETS[0].url);
    setProdCategoryId(categories[0]?.id || '');
    setProdFeatured(false);
    setProdArchived(false);
    setProdFeedback('');
    setShowProductForm(true);
  }

  function openEditProductForm(p: ProductDTO) {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdSlug(p.slug);
    setProdSubtitle(p.subtitle);
    setProdDescription(p.description);
    setProdIngredients(p.keyIngredients);
    setProdSkinTypes(p.skinTypes);
    setProdVolume(p.volume);
    setProdPriceNgn(String(p.priceNgn));
    setProdStock(String(p.stock));
    setProdThreshold(String(p.lowStockThreshold));
    setProdImageUrl(p.imageUrl);
    setProdCategoryId(p.categoryId);
    setProdFeatured(p.isFeatured);
    setProdArchived(p.isArchived);
    setProdFeedback('');
    setShowProductForm(true);
  }

  async function handleProductSave(e: React.FormEvent) {
    e.preventDefault();
    setProdFeedback('');

    const payload = {
      name: prodName,
      slug: prodSlug,
      subtitle: prodSubtitle,
      description: prodDescription,
      keyIngredients: prodIngredients,
      skinTypes: prodSkinTypes,
      volume: prodVolume,
      priceNgn: Number(prodPriceNgn),
      stock: Number(prodStock),
      lowStockThreshold: Number(prodThreshold),
      imageUrl: prodImageUrl,
      categoryId: prodCategoryId,
      isFeatured: prodFeatured,
      isArchived: prodArchived,
    };

    const url = editingProductId
      ? `/api/admin/products/${editingProductId}`
      : '/api/admin/products';
    const method = editingProductId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setProdFeedback(data.error || 'Could not save product.');
      return;
    }

    setShowProductForm(false);
    await loadDashboard();
  }

  async function handleDeleteProduct(productId: string) {
    await fetch(`/api/admin/products/${productId}`, { method: 'DELETE' });
    await loadDashboard();
  }

  async function handleOrderStatusChange(
    orderId: string,
    fulfillmentStatus: FulfillmentStatus
  ) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fulfillmentStatus }),
    });
    if (res.ok) {
      await loadDashboard();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, fulfillmentStatus } : null));
      }
    }
  }

  async function handleToggleReviewVisibility(reviewId: string, isHidden: boolean) {
    await fetch(`/api/admin/reviews/${reviewId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isHidden }),
    });
    await loadDashboard();
  }

  async function handleDeleteReview(reviewId: string) {
    await fetch(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
    await loadDashboard();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsSavedMsg('');
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: setStoreName,
        currency: setCurrency,
        flatShippingNgn: Number(setFlatShipping),
        freeShippingThresholdNgn: Number(setFreeThreshold),
        contactEmail: setContactEmail,
        announcementText: setBannerText,
        announcementActive: setBannerActive,
      }),
    });
    if (res.ok) {
      setSettingsSavedMsg('Store settings saved.');
      await Promise.all([loadDashboard(), refreshSettings()]);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    await refreshAuth();
  }

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-20 text-sm text-[#5A635B]">
        Verifying vendor session...
      </div>
    );
  }

  // Unauthenticated -> Vendor Setup / Sign In Gate
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-16">
        <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-6">
          <div className="space-y-1">
            <p className="text-xs text-[#5A635B]">
              {adminClaimed ? 'Single-Vendor Access' : 'First-Run Store Setup'}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
              {adminClaimed ? 'Vendor Admin Sign In' : 'Claim Vendor Admin Account'}
            </h1>
            <p className="text-xs text-[#5A635B] leading-relaxed">
              {adminClaimed
                ? 'Sign in with your administrator credentials to manage products, orders, reviews, and store settings.'
                : 'No administrator account is configured yet. Create your vendor login to initialize access; this setup locks once claimed.'}
            </p>
          </div>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            {!adminClaimed && (
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1">
                  Vendor Name
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Kora Studio Owner"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1">
                Vendor Email
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="owner@korabotanicals.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
              />
            </div>

            {authFormError && (
              <p className="text-xs text-[#DC2626]">{authFormError}</p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 px-4 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'Authenticating...'
                : adminClaimed
                  ? 'Sign In to Console'
                  : 'Create Admin Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Signed in as CUSTOMER -> strict RBAC denial
  if (user.role !== 'ADMIN') {
    return (
      <div className="max-w-lg mx-auto px-6 py-16">
        <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-4">
          <p className="text-xs font-medium text-[#DC2626]">Access Restricted (403)</p>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
            Vendor Administrator Access Required
          </h1>
          <p className="text-sm text-[#5A635B]">
            You are currently signed in as a customer ({user.email}). Sign out to authenticate with a vendor administrator account.
          </p>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md cursor-pointer"
            >
              Sign Out
            </button>
            <Link
              href="/"
              className="px-4 py-2 text-xs font-medium bg-[#F1EFE9] text-[#1C241E] border border-[#E2DFD7] rounded-md"
            >
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'reviews', label: 'Reviews', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* 260px Sidebar Navigation */}
        <aside className="w-full lg:w-[250px] shrink-0 bg-white border border-[#E2DFD7] rounded-lg p-4 space-y-2">
          <div className="px-3 py-2 border-b border-[#E2DFD7] mb-2">
            <p className="text-xs text-[#5A635B]">Vendor Operations</p>
            <p className="text-sm font-semibold text-[#1C241E] truncate">{user.name}</p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#2F4F3E] text-white'
                    : 'text-[#5A635B] hover:bg-[#F1EFE9] hover:text-[#1C241E]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="pt-3 mt-3 border-t border-[#E2DFD7] space-y-1">
            <Link
              href="/"
              className="block px-3 py-2 text-xs text-[#5A635B] hover:text-[#1C241E]"
            >
              View Live Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#DC2626] hover:bg-[#DC2626]/5 rounded-md cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Workspace Viewport */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2DFD7]">
            <div>
              <p className="text-xs text-[#5A635B]">
                Vendor Console / {navItems.find((n) => n.id === tab)?.label}
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#1C241E] mt-0.5">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>

            {tab === 'products' && (
              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Formulation
              </button>
            )}
          </div>

          {error && (
            <div className="p-4 bg-white border border-[#DC2626]/40 text-xs text-[#DC2626] rounded-md">
              {error}
            </div>
          )}

          {loading && !overview ? (
            <div className="p-10 bg-white border border-[#E2DFD7] rounded-lg text-sm text-[#5A635B]">
              Loading store telemetry...
            </div>
          ) : null}

          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2DFD7] rounded-lg p-5">
                  <p className="text-xs text-[#5A635B]">Paid Revenue</p>
                  <p className="font-mono-num text-2xl font-semibold text-[#1C241E] mt-2">
                    {formatNgn(overview.totalRevenueNgn, overview.settings.currency)}
                  </p>
                  <p className="text-xs text-[#5A635B] mt-1 tabular-nums">
                    {overview.paidOrdersCount} settled orders
                  </p>
                </div>
                <div className="bg-white border border-[#E2DFD7] rounded-lg p-5">
                  <p className="text-xs text-[#5A635B]">Total Orders</p>
                  <p className="font-mono-num text-2xl font-semibold text-[#1C241E] mt-2">
                    {overview.totalOrders}
                  </p>
                  <p className="text-xs text-[#5A635B] mt-1 tabular-nums">
                    {overview.pendingFulfillmentCount} awaiting dispatch
                  </p>
                </div>
                <div className="bg-white border border-[#E2DFD7] rounded-lg p-5">
                  <p className="text-xs text-[#5A635B]">Active Catalog</p>
                  <p className="font-mono-num text-2xl font-semibold text-[#1C241E] mt-2">
                    {overview.totalProducts}
                  </p>
                  <p className="text-xs text-[#5A635B] mt-1 tabular-nums">
                    {overview.totalReviews} customer reviews
                  </p>
                </div>
                <div className="bg-white border border-[#E2DFD7] rounded-lg p-5">
                  <p className="text-xs text-[#5A635B]">Low-Stock Items</p>
                  <p
                    className={`font-mono-num text-2xl font-semibold mt-2 ${
                      overview.lowStockCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
                    }`}
                  >
                    {overview.lowStockCount}
                  </p>
                  <p className="text-xs text-[#5A635B] mt-1">
                    At or below threshold
                  </p>
                </div>
              </div>

              {overview.lowStockProducts.length > 0 && (
                <div className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E2DFD7] flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                      Low-Stock Formulations
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('products')}
                      className="text-xs font-medium text-[#2F4F3E] hover:underline cursor-pointer"
                    >
                      Restock in Products
                    </button>
                  </div>
                  <div className="divide-y divide-[#E2DFD7]">
                    {overview.lowStockProducts.map((p) => (
                      <div
                        key={p.id}
                        className="px-5 py-3 flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-medium text-[#1C241E]">{p.name}</span>
                          <span className="text-xs text-[#5A635B] ml-2">
                            {p.category.name} · {p.volume}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs font-medium text-[#D97706]">
                          {p.stock} left (min {p.lowStockThreshold})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2DFD7] flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-medium text-[#2F4F3E] hover:underline cursor-pointer"
                  >
                    View All Orders
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F9F8F5] text-xs text-[#5A635B] border-b border-[#E2DFD7]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Order</th>
                        <th className="px-5 py-3 font-medium">Customer</th>
                        <th className="px-5 py-3 font-medium">Payment</th>
                        <th className="px-5 py-3 font-medium">Fulfillment</th>
                        <th className="px-5 py-3 font-medium text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DFD7]">
                      {overview.recentOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#F9F8F5]">
                          <td className="px-5 py-3 font-mono-num text-xs font-medium text-[#1C241E]">
                            {o.orderNumber}
                          </td>
                          <td className="px-5 py-3 text-xs text-[#1C241E]">
                            {o.customerName}
                          </td>
                          <td className="px-5 py-3 text-xs text-[#5A635B]">
                            {o.paymentStatus}
                          </td>
                          <td className="px-5 py-3 text-xs font-medium text-[#2F4F3E]">
                            {o.fulfillmentStatus}
                          </td>
                          <td className="px-5 py-3 text-xs font-mono-num text-right text-[#1C241E]">
                            {formatNgn(o.totalNgn, o.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS */}
          {tab === 'products' && (
            <div className="space-y-6">
              {showProductForm && (
                <form
                  onSubmit={handleProductSave}
                  className="bg-white border border-[#E2DFD7] rounded-lg p-6 space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
                    <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
                      {editingProductId ? 'Edit Formulation' : 'New Skincare Formulation'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowProductForm(false)}
                      className="text-xs text-[#5A635B] hover:text-[#1C241E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Product Name</label>
                      <input
                        type="text"
                        required
                        value={prodName}
                        onChange={(e) => {
                          setProdName(e.target.value);
                          if (!editingProductId) {
                            setProdSlug(
                              e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '-')
                                .replace(/^-|-$/g, '')
                            );
                          }
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">URL Slug</label>
                      <input
                        type="text"
                        required
                        value={prodSlug}
                        onChange={(e) => setProdSlug(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Category</label>
                      <select
                        value={prodCategoryId}
                        onChange={(e) => setProdCategoryId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Volume / Size</label>
                      <input
                        type="text"
                        required
                        value={prodVolume}
                        onChange={(e) => setProdVolume(e.target.value)}
                        placeholder="50 ml"
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Price (NGN)</label>
                      <input
                        type="number"
                        required
                        min={500}
                        value={prodPriceNgn}
                        onChange={(e) => setProdPriceNgn(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-num bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">Stock</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={prodStock}
                          onChange={(e) => setProdStock(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono-num bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          Low Stock Alert
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          value={prodThreshold}
                          onChange={(e) => setProdThreshold(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono-num bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Subtitle</label>
                    <input
                      type="text"
                      required
                      value={prodSubtitle}
                      onChange={(e) => setProdSubtitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Description</label>
                    <textarea
                      rows={3}
                      required
                      value={prodDescription}
                      onChange={(e) => setProdDescription(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Key Ingredients
                      </label>
                      <input
                        type="text"
                        required
                        value={prodIngredients}
                        onChange={(e) => setProdIngredients(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Skin Type Notes
                      </label>
                      <input
                        type="text"
                        required
                        value={prodSkinTypes}
                        onChange={(e) => setProdSkinTypes(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Studio Image Preset
                      </label>
                      <select
                        value={
                          IMAGE_PRESETS.some((p) => p.url === prodImageUrl)
                            ? prodImageUrl
                            : ''
                        }
                        onChange={(e) => {
                          if (e.target.value) setProdImageUrl(e.target.value);
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      >
                        <option value="">Custom Image URL</option>
                        {IMAGE_PRESETS.map((preset) => (
                          <option key={preset.url} value={preset.url}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Image Path / URL
                      </label>
                      <input
                        type="text"
                        required
                        value={prodImageUrl}
                        onChange={(e) => setProdImageUrl(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prodFeatured}
                        onChange={(e) => setProdFeatured(e.target.checked)}
                      />
                      <span>Feature in Catalog</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prodArchived}
                        onChange={(e) => setProdArchived(e.target.checked)}
                      />
                      <span>Archived (hidden from storefront)</span>
                    </label>
                  </div>

                  {prodFeedback && (
                    <p className="text-xs text-[#DC2626]">{prodFeedback}</p>
                  )}

                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] cursor-pointer"
                    >
                      {editingProductId ? 'Save Changes' : 'Create Product'}
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F9F8F5] text-xs text-[#5A635B] border-b border-[#E2DFD7]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Formulation</th>
                        <th className="px-5 py-3 font-medium">Category</th>
                        <th className="px-5 py-3 font-medium text-right">Price</th>
                        <th className="px-5 py-3 font-medium text-right">Stock</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DFD7]">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F9F8F5]">
                          <td className="px-5 py-3">
                            <p className="font-medium text-[#1C241E]">{p.name}</p>
                            <p className="text-xs text-[#5A635B]">{p.volume}</p>
                          </td>
                          <td className="px-5 py-3 text-xs text-[#5A635B]">
                            {p.category.name}
                          </td>
                          <td className="px-5 py-3 text-xs font-mono-num text-right text-[#1C241E]">
                            {formatNgn(p.priceNgn)}
                          </td>
                          <td
                            className={`px-5 py-3 text-xs font-mono-num text-right font-medium ${
                              p.stock === 0
                                ? 'text-[#DC2626]'
                                : p.stock <= p.lowStockThreshold
                                  ? 'text-[#D97706]'
                                  : 'text-[#1C241E]'
                            }`}
                          >
                            {p.stock}
                          </td>
                          <td className="px-5 py-3 text-xs text-[#5A635B]">
                            {p.isArchived ? 'Archived' : 'Active'}
                          </td>
                          <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditProductForm(p)}
                              className="text-xs font-medium text-[#2F4F3E] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F9F8F5] text-xs text-[#5A635B] border-b border-[#E2DFD7]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Order</th>
                        <th className="px-5 py-3 font-medium">Customer</th>
                        <th className="px-5 py-3 font-medium">Payment</th>
                        <th className="px-5 py-3 font-medium">Fulfillment</th>
                        <th className="px-5 py-3 font-medium text-right">Total</th>
                        <th className="px-5 py-3 font-medium text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DFD7]">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#F9F8F5]">
                          <td className="px-5 py-3">
                            <p className="font-mono-num text-xs font-medium text-[#1C241E]">
                              {o.orderNumber}
                            </p>
                            <p className="text-xs text-[#5A635B]">
                              {new Date(o.createdAt).toLocaleDateString('en-NG')}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-xs">
                            <p className="font-medium text-[#1C241E]">{o.customerName}</p>
                            <p className="text-[#5A635B]">{o.customerEmail}</p>
                          </td>
                          <td className="px-5 py-3 text-xs">
                            <span
                              className={
                                o.paymentStatus === 'PAID'
                                  ? 'text-[#16A34A] font-medium'
                                  : o.paymentStatus === 'FAILED'
                                    ? 'text-[#DC2626]'
                                    : 'text-[#D97706]'
                              }
                            >
                              {o.paymentStatus}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <select
                              value={o.fulfillmentStatus}
                              onChange={(e) =>
                                handleOrderStatusChange(
                                  o.id,
                                  e.target.value as FulfillmentStatus
                                )
                              }
                              aria-label={`Update status for ${o.orderNumber}`}
                              className="px-2.5 py-1 text-xs bg-white border border-[#E2DFD7] rounded-md cursor-pointer"
                            >
                              <option value="PENDING">PENDING</option>
                              <option value="PAID">PAID</option>
                              <option value="PACKED">PACKED</option>
                              <option value="SHIPPED">SHIPPED</option>
                              <option value="DELIVERED">DELIVERED</option>
                              <option value="CANCELLED">CANCELLED</option>
                            </select>
                          </td>
                          <td className="px-5 py-3 text-xs font-mono-num text-right text-[#1C241E]">
                            {formatNgn(o.totalNgn, o.currency)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOrder(selectedOrder?.id === o.id ? null : o)
                              }
                              className="text-xs font-medium text-[#2F4F3E] hover:underline cursor-pointer"
                            >
                              {selectedOrder?.id === o.id ? 'Hide' : 'Inspect'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedOrder && (
                <div className="bg-white border border-[#E2DFD7] rounded-lg p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
                        Order {selectedOrder.orderNumber}
                      </h3>
                      <p className="text-xs font-mono-num text-[#5A635B]">
                        ref: {selectedOrder.txRef}
                        {selectedOrder.paystackTxId
                          ? ` · Paystack ID: ${selectedOrder.paystackTxId}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="text-xs text-[#5A635B] hover:text-[#1C241E] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                    <div className="space-y-1 text-[#5A635B]">
                      <p className="font-semibold text-[#1C241E]">Shipping Destination</p>
                      <p>{selectedOrder.customerName}</p>
                      <p>{selectedOrder.customerPhone}</p>
                      <p>{selectedOrder.shippingAddress}</p>
                      <p>
                        {selectedOrder.shippingCity}, {selectedOrder.shippingState}{' '}
                        {selectedOrder.shippingPostal || ''}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-semibold text-[#1C241E]">Line Items</p>
                      {selectedOrder.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-[#5A635B]">
                          <span>
                            {item.productName} ({item.productVolume}) × {item.quantity}
                          </span>
                          <span className="font-mono-num text-[#1C241E]">
                            {formatNgn(
                              item.unitPriceNgn * item.quantity,
                              selectedOrder.currency
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REVIEWS MODERATION */}
          {tab === 'reviews' && (
            <div className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden">
              {reviews.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#5A635B]">
                  No customer reviews submitted yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E2DFD7]">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A635B]">
                          <span className="font-semibold text-[#1C241E]">
                            {rev.authorName}
                          </span>
                          <span>·</span>
                          <span className="text-[#2F4F3E] font-medium">
                            {rev.productName}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">{rev.rating}/5 stars</span>
                          {rev.isHidden && (
                            <>
                              <span>·</span>
                              <span className="text-[#D97706] font-medium">Hidden</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm text-[#1C241E] leading-relaxed">
                          {rev.comment}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleReviewVisibility(rev.id, !rev.isHidden)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F9F8F5] border border-[#E2DFD7] rounded-md hover:bg-[#F1EFE9] cursor-pointer"
                        >
                          {rev.isHidden ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Show
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              Hide
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          aria-label="Delete review"
                          className="p-1.5 text-[#DC2626] hover:bg-[#DC2626]/5 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: STORE SETTINGS */}
          {tab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-[#E2DFD7] rounded-lg p-7 space-y-5 max-w-2xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1">
                    Store Name
                  </label>
                  <input
                    type="text"
                    required
                    value={setStoreName}
                    onChange={(e) => setSetStoreName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1">
                    Default Currency
                  </label>
                  <select
                    value={setCurrency}
                    onChange={(e) =>
                      setSetCurrency(e.target.value as 'NGN' | 'USD' | 'GBP' | 'KES')
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                  >
                    <option value="NGN">NGN (Nigerian Naira)</option>
                    <option value="USD">USD (US Dollar)</option>
                    <option value="GBP">GBP (British Pound)</option>
                    <option value="KES">KES (Kenyan Shilling)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1">
                    Flat Shipping Rate (NGN)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={setFlatShipping}
                    onChange={(e) => setSetFlatShipping(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1">
                    Free Shipping Threshold (NGN)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={setFreeThreshold}
                    onChange={(e) => setSetFreeThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1">
                  Concierge Contact Email
                </label>
                <input
                  type="email"
                  required
                  value={setContactEmail}
                  onChange={(e) => setSetContactEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1">
                  Announcement Banner Text
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={setBannerText}
                  onChange={(e) => setSetBannerText(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={setBannerActive}
                  onChange={(e) => setSetBannerActive(e.target.checked)}
                />
                <span>Display announcement banner across storefront</span>
              </label>

              {settingsSavedMsg && (
                <p className="text-xs text-[#16A34A]">{settingsSavedMsg}</p>
              )}

              <div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] cursor-pointer"
                >
                  Save Store Settings
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
