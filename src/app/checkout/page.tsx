'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { ProductVisual } from '@/components/ProductVisual';
import { useStore } from '@/components/StoreProvider';
import { formatNgn } from '@/lib/types';

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, cartSubtotalNgn, settings, user } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('');
  const [shippingPostal, setShippingPostal] = useState('');
  const [shippingCountry, setShippingCountry] = useState('Nigeria');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || user.name);
    setCustomerEmail((prev) => prev || user.email);
    setCustomerPhone((prev) => prev || user.phone || '');
    setShippingAddress((prev) => prev || user.addressLine1 || '');
    setShippingCity((prev) => prev || user.city || '');
    setShippingState((prev) => prev || user.state || '');
    setShippingPostal((prev) => prev || user.postalCode || '');
    setShippingCountry((prev) => prev || user.country || 'Nigeria');
  }, [user]);

  const shippingNgn =
    cartSubtotalNgn >= settings.freeShippingThresholdNgn ? 0 : settings.flatShippingNgn;
  const estimatedTotalNgn = cartSubtotalNgn + shippingNgn;

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingPostal,
          shippingCountry,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        paymentUrl?: string;
      };

      if (!res.ok || !data.paymentUrl) {
        setError(data.error || 'Unable to start Paystack checkout.');
        setSubmitting(false);
        return;
      }

      if (data.paymentUrl.startsWith('/')) {
        router.push(data.paymentUrl);
      } else {
        window.location.href = data.paymentUrl;
      }
    } catch {
      setError('Network error while preparing your order.');
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#1C241E]">
          Your bag is empty
        </h1>
        <p className="text-sm text-[#5A635B]">
          Add botanical formulations to your bag before proceeding to checkout.
        </p>
        <Link
          href="/#catalog"
          className="inline-flex items-center px-6 py-3 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors"
        >
          Return to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-8 pb-6 border-b border-[#E2DFD7] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A635B]">Guest or Customer Checkout</p>
          <h1 className="font-display text-4xl font-semibold text-[#1C241E] mt-1">
            Shipping & Payment
          </h1>
        </div>
        {!user && (
          <p className="text-xs text-[#5A635B]">
            Have an account?{' '}
            <Link href="/account" className="text-[#2F4F3E] font-medium underline">
              Sign in to pre-fill address
            </Link>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <form
          onSubmit={handleCheckoutSubmit}
          className="lg:col-span-7 bg-white border border-[#E2DFD7] rounded-lg p-7 space-y-6"
        >
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
              Contact Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Amara Okafor"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="amara@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Phone Number (for courier dispatch)
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+234 803 000 0000"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
              />
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#E2DFD7]">
            <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
              Delivery Address
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Street Address
              </label>
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="14 Admiralty Way, Lekki Phase 1"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="Lagos"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  State
                </label>
                <input
                  type="text"
                  required
                  value={shippingState}
                  onChange={(e) => setShippingState(e.target.value)}
                  placeholder="Lagos"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                  Postal Code (optional)
                </label>
                <input
                  type="text"
                  value={shippingPostal}
                  onChange={(e) => setShippingPostal(e.target.value)}
                  placeholder="105102"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Country
              </label>
              <input
                type="text"
                required
                value={shippingCountry}
                onChange={(e) => setShippingCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md focus:outline-none focus:border-[#2F4F3E]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3.5 text-xs text-[#DC2626] bg-[#DC2626]/5 border border-[#DC2626]/30 rounded-md">
              {error}
            </div>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {submitting
                ? 'Creating Secure Order...'
                : `Pay ${formatNgn(estimatedTotalNgn, settings.currency)} with Paystack`}
            </button>
            <p className="text-xs text-center text-[#5A635B]">
              Order totals and stock availability are verified server-side prior to payment authorization.
            </p>
          </div>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#E2DFD7] rounded-lg p-7 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#1C241E] border-b border-[#E2DFD7] pb-4">
            Order Summary
          </h2>

          <div className="space-y-4">
            {cart.map((item) => (
              <div key={item.productId} className="flex items-center gap-3.5">
                <div className="w-16 h-14 rounded-md overflow-hidden border border-[#E2DFD7] bg-[#EFECE4] shrink-0">
                  <ProductVisual
                    imageUrl={item.imageUrl}
                    name={item.name}
                    volume={item.volume}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1C241E] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#5A635B] tabular-nums">
                    {item.volume} · Qty {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-mono-num text-[#1C241E]">
                  {formatNgn(item.priceNgn * item.quantity, settings.currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E2DFD7] space-y-2 text-sm">
            <div className="flex justify-between text-[#5A635B]">
              <span>Subtotal</span>
              <span className="font-mono-num text-[#1C241E]">
                {formatNgn(cartSubtotalNgn, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#5A635B]">
              <span>Shipping</span>
              <span className="font-mono-num text-[#1C241E]">
                {shippingNgn === 0
                  ? 'Complimentary'
                  : formatNgn(shippingNgn, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#1C241E] pt-3 border-t border-[#E2DFD7]">
              <span>Total</span>
              <span className="font-mono-num">
                {formatNgn(estimatedTotalNgn, settings.currency)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
