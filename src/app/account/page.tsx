'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LogOut, Package } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatNgn, type OrderDTO } from '@/lib/types';

export default function AccountPage() {
  const { user, authLoading, refreshAuth, neonAuthConfigured } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileState, setProfileState] = useState('');
  const [profilePostal, setProfilePostal] = useState('');
  const [profileSaved, setProfileSaved] = useState('');

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/orders/my', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { orders: OrderDTO[] };
        setOrders(data.orders || []);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || '');
    setProfileAddress(user.addressLine1 || '');
    setProfileCity(user.city || '');
    setProfileState(user.state || '');
    setProfilePostal(user.postalCode || '');
    if (user.role === 'CUSTOMER') {
      loadOrders();
    }
  }, [user, loadOrders]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setAuthError('');

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register' ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      await refreshAuth();
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaved('');
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: profileName,
        phone: profilePhone,
        addressLine1: profileAddress,
        city: profileCity,
        state: profileState,
        postalCode: profilePostal,
        country: 'Nigeria',
      }),
    });
    if (res.ok) {
      await refreshAuth();
      setProfileSaved('Shipping details saved.');
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    await refreshAuth();
  }

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-sm text-[#5A635B]">
        Loading account...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-16">
        <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-6">
          <div className="space-y-1">
            <p className="text-xs text-[#5A635B]">
              {neonAuthConfigured ? 'Neon Managed Auth' : 'Customer Account'}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h1>
          </div>

          <div className="grid grid-cols-2 p-1 bg-[#F1EFE9] rounded-md border border-[#E2DFD7]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthError('');
              }}
              className={`py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#1C241E]' : 'text-[#5A635B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthError('');
              }}
              className={`py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#1C241E]' : 'text-[#5A635B]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Amara Okafor"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
              />
            </div>

            {authError && <p className="text-xs text-[#DC2626]">{authError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Customer Account'}
            </button>
          </form>

          <p className="text-xs text-[#5A635B] pt-3 border-t border-[#E2DFD7]">
            Store owner?{' '}
            <Link href="/admin" className="text-[#2F4F3E] font-medium underline">
              Open Vendor Admin Console
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (user.role === 'ADMIN') {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-5">
          <p className="text-xs text-[#5A635B]">Vendor Session Active</p>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
            Signed in as {user.name}
          </h1>
          <p className="text-sm text-[#5A635B]">
            Your account carries store administrator permissions for catalog, fulfillment, review moderation, and store settings.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/admin"
              className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors"
            >
              Go to Vendor Admin Console
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#F1EFE9] text-[#1C241E] border border-[#E2DFD7] rounded-md cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2DFD7]">
        <div>
          <p className="text-xs text-[#5A635B]">Customer Account · {user.email}</p>
          <h1 className="font-display text-4xl font-semibold text-[#1C241E] mt-1">
            {user.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E2DFD7] text-[#1C241E] rounded-md hover:bg-[#F1EFE9] transition-colors cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Saved Shipping Details */}
        <form
          onSubmit={handleProfileSave}
          className="lg:col-span-5 bg-white border border-[#E2DFD7] rounded-lg p-7 space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
            Saved Shipping Details
          </h2>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="+234 803 000 0000"
              className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1">
              Street Address
            </label>
            <input
              type="text"
              value={profileAddress}
              onChange={(e) => setProfileAddress(e.target.value)}
              placeholder="14 Admiralty Way, Lekki Phase 1"
              className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1">City</label>
              <input
                type="text"
                value={profileCity}
                onChange={(e) => setProfileCity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1">State</label>
              <input
                type="text"
                value={profileState}
                onChange={(e) => setProfileState(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1">
                Postal
              </label>
              <input
                type="text"
                value={profilePostal}
                onChange={(e) => setProfilePostal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md"
              />
            </div>
          </div>

          {profileSaved && <p className="text-xs text-[#16A34A]">{profileSaved}</p>}

          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors cursor-pointer"
          >
            Save Address
          </button>
        </form>

        {/* Order History */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
            Order History
          </h2>

          {ordersLoading ? (
            <div className="p-8 bg-white border border-[#E2DFD7] rounded-lg text-sm text-[#5A635B]">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-10 bg-white border border-[#E2DFD7] rounded-lg text-center space-y-3">
              <Package className="w-7 h-7 text-[#5A635B] mx-auto" strokeWidth={1.5} />
              <p className="font-display text-2xl text-[#1C241E]">No orders placed yet</p>
              <p className="text-sm text-[#5A635B]">
                Orders placed while signed in appear here with live fulfillment tracking.
              </p>
              <Link
                href="/#catalog"
                className="inline-flex items-center px-5 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md"
              >
                Explore Formulations
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="bg-white border border-[#E2DFD7] rounded-lg p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2DFD7]">
                  <div>
                    <p className="font-mono-num text-sm font-semibold text-[#1C241E]">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-[#5A635B]">
                      {new Date(order.createdAt).toLocaleDateString('en-NG', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      · Payment: {order.paymentStatus}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-medium text-[#2F4F3E]">
                      Status: {order.fulfillmentStatus}
                    </span>
                    <p className="font-mono-num text-sm font-semibold text-[#1C241E]">
                      {formatNgn(order.totalNgn, order.currency)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[#5A635B]">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        {item.productName} ({item.productVolume}) × {item.quantity}
                      </span>
                      <span className="font-mono-num text-[#1C241E]">
                        {formatNgn(item.unitPriceNgn * item.quantity, order.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
