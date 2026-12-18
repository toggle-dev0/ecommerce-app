'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatNgn, type OrderDTO } from '@/lib/types';

function VerifyContent() {
  const params = useSearchParams();
  const { clearCart } = useStore();

  const reference =
    params.get('reference') || params.get('trxref') || params.get('tx_ref') || '';
  const status = params.get('status') || 'success';

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reference) {
      setError('Missing Paystack payment reference.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function verify() {
      try {
        const res = await fetch('/api/checkout/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference, status }),
        });
        const data = (await res.json()) as {
          error?: string;
          order?: OrderDTO;
        };
        if (cancelled) return;

        if (!res.ok || !data.order) {
          setError(data.error || 'Unable to verify payment.');
        } else {
          setOrder(data.order);
          if (data.order.paymentStatus === 'PAID') {
            clearCart();
          }
        }
      } catch {
        if (!cancelled) setError('Network error while verifying transaction.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [reference, status, clearCart]);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-3">
        <p className="font-display text-3xl text-[#1C241E]">
          Verifying your payment...
        </p>
        <p className="text-sm text-[#5A635B]">
          Confirming Paystack transaction status and reserving inventory.
        </p>
      </div>
    );
  }

  if (error || !order || order.paymentStatus !== 'PAID') {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 text-center space-y-5">
          <XCircle className="w-10 h-10 text-[#DC2626] mx-auto" strokeWidth={1.5} />
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
              Payment Not Completed
            </h1>
            <p className="text-sm text-[#5A635B]">
              {error || 'Your payment was cancelled or declined before authorization.'}
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/checkout"
              className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors"
            >
              Try Checkout Again
            </Link>
            <Link
              href="/#catalog"
              className="px-5 py-2.5 text-xs font-medium bg-[#F1EFE9] text-[#1C241E] border border-[#E2DFD7] rounded-md"
            >
              Return to Shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-6">
        <div className="flex items-start gap-4 pb-6 border-b border-[#E2DFD7]">
          <CheckCircle2 className="w-8 h-8 text-[#16A34A] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="space-y-1">
            <p className="text-xs text-[#16A34A] font-medium">
              Payment Verified · Preparing Shipment
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
              Order {order.orderNumber} Confirmed
            </h1>
            <p className="text-sm text-[#5A635B]">
              Confirmation sent to {order.customerEmail}. Reference:{' '}
              <span className="font-mono-num text-[#1C241E]">{order.txRef}</span>
              {order.paystackTxId ? (
                <>
                  {' '}
                  · Transaction ID:{' '}
                  <span className="font-mono-num text-[#1C241E]">{order.paystackTxId}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-[#1C241E]">Formulations Ordered</h2>
          <div className="divide-y divide-[#E2DFD7] border border-[#E2DFD7] rounded-md">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="px-4 py-3 flex items-center justify-between text-sm"
              >
                <div>
                  <p className="font-medium text-[#1C241E]">{item.productName}</p>
                  <p className="text-xs text-[#5A635B] tabular-nums">
                    {item.productVolume} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-mono-num text-[#1C241E]">
                  {formatNgn(item.unitPriceNgn * item.quantity, order.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 text-sm">
          <div>
            <p className="text-xs font-semibold text-[#1C241E] mb-1">Delivery Address</p>
            <p className="text-xs text-[#5A635B] leading-relaxed">
              {order.customerName}
              <br />
              {order.shippingAddress}
              <br />
              {order.shippingCity}, {order.shippingState} {order.shippingPostal || ''}
              <br />
              {order.shippingCountry}
            </p>
          </div>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#5A635B]">
              <span>Subtotal</span>
              <span className="font-mono-num">
                {formatNgn(order.subtotalNgn, order.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#5A635B]">
              <span>Shipping</span>
              <span className="font-mono-num">
                {order.shippingNgn === 0
                  ? 'Complimentary'
                  : formatNgn(order.shippingNgn, order.currency)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-[#1C241E] pt-2 border-t border-[#E2DFD7]">
              <span>Total Paid</span>
              <span className="font-mono-num">
                {formatNgn(order.totalNgn, order.currency)}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E2DFD7] flex flex-wrap gap-3">
          <Link
            href="/#catalog"
            className="px-5 py-2.5 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors"
          >
            Continue Shopping
          </Link>
          <Link
            href="/account"
            className="px-5 py-2.5 text-xs font-medium bg-[#F1EFE9] text-[#1C241E] border border-[#E2DFD7] rounded-md"
          >
            View Order History
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-xl mx-auto px-6 py-20 text-center text-sm text-[#5A635B]">
          Verifying transaction...
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
