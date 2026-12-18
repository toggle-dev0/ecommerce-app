'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatNgn } from '@/lib/types';

function SandboxContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { settings } = useStore();

  const reference = params.get('reference') || params.get('tx_ref') || '';
  const orderNumber = params.get('order') || '';
  const amount = Number(params.get('amount') || '0');
  const [processing, setProcessing] = useState(false);

  async function handleSimulateOutcome(outcome: 'success' | 'cancelled') {
    setProcessing(true);
    const simulatedTxId = `ps_sim_${Date.now()}`;

    if (outcome === 'success') {
      // Exercise the Paystack webhook path in sandbox mode before redirect
      await fetch('/api/webhooks/paystack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'charge.success',
          data: {
            id: simulatedTxId,
            reference,
            status: 'success',
            amount: Math.round(amount * 100),
            currency: settings.currency,
          },
        }),
      }).catch(() => null);
    }

    router.push(
      `/checkout/verify?status=${outcome}&reference=${encodeURIComponent(
        reference
      )}&trxref=${encodeURIComponent(reference)}`
    );
  }

  return (
    <div className="max-w-lg mx-auto px-6 py-16">
      <div className="bg-white border border-[#E2DFD7] rounded-lg p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2DFD7]">
          <ShieldCheck className="w-6 h-6 text-[#2F4F3E]" />
          <div>
            <p className="text-xs text-[#5A635B]">Paystack Sandbox Checkout</p>
            <h1 className="font-display text-2xl font-semibold text-[#1C241E]">
              Authorize Test Payment
            </h1>
          </div>
        </div>

        <div className="space-y-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md p-4">
          <div className="flex justify-between">
            <span className="text-[#5A635B]">Order Reference</span>
            <span className="font-mono-num text-[#1C241E]">{orderNumber || 'Pending'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5A635B]">Paystack Reference</span>
            <span className="font-mono-num text-xs text-[#1C241E]">{reference}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#E2DFD7] font-semibold">
            <span className="text-[#1C241E]">Amount Due</span>
            <span className="font-mono-num text-[#2F4F3E]">
              {formatNgn(amount, settings.currency)}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#5A635B] leading-relaxed">
          Live Paystack API keys are not configured in this preview environment. Confirming below executes the same idempotent webhook and verification flow used in production.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={processing || !reference}
            onClick={() => handleSimulateOutcome('success')}
            className="flex-1 py-3 px-4 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {processing ? 'Processing...' : 'Complete Payment'}
          </button>
          <button
            type="button"
            disabled={processing || !reference}
            onClick={() => handleSimulateOutcome('cancelled')}
            className="py-3 px-4 text-sm font-medium bg-[#F1EFE9] text-[#1C241E] border border-[#E2DFD7] rounded-md hover:bg-[#E7E4DC] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SandboxCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-lg mx-auto px-6 py-16 text-sm text-[#5A635B]">
          Loading payment authorization...
        </div>
      }
    >
      <SandboxContent />
    </Suspense>
  );
}
