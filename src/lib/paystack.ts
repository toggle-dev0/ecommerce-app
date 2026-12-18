import { constantTimeEqual } from './auth';
import { getEnv, isPaystackConfigured } from './env';

export interface PaystackInitInput {
  reference: string;
  amountNgn: number;
  currency: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  callbackUrl: string;
  orderNumber: string;
}

export interface PaystackInitResult {
  mode: 'live' | 'sandbox';
  paymentUrl: string;
}

export interface PaystackVerifiedTx {
  transactionId: string;
  reference: string;
  amountNgn: number;
  amountSubunit: number;
  currency: string;
  status: string;
}

export async function createPaystackCheckoutLink(
  input: PaystackInitInput
): Promise<PaystackInitResult> {
  if (!isPaystackConfigured()) {
    const sandboxUrl = `/checkout/sandbox?reference=${encodeURIComponent(
      input.reference
    )}&order=${encodeURIComponent(input.orderNumber)}&amount=${encodeURIComponent(
      String(input.amountNgn)
    )}`;
    return { mode: 'sandbox', paymentUrl: sandboxUrl };
  }

  const { PAYSTACK_SECRET_KEY } = getEnv();
  const amountSubunit = Math.round(input.amountNgn * 100);

  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.customerEmail,
      amount: amountSubunit,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        order_number: input.orderNumber,
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
      },
    }),
  });

  if (!res.ok) {
    throw new Error('Unable to initialize Paystack checkout.');
  }

  const json = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!json.status || !json.data?.authorization_url) {
    throw new Error('Paystack did not return an authorization URL.');
  }

  return {
    mode: 'live',
    paymentUrl: json.data.authorization_url,
  };
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerifiedTx | null> {
  if (!isPaystackConfigured()) {
    return null;
  }

  const { PAYSTACK_SECRET_KEY } = getEnv();
  const cleanRef = encodeURIComponent(reference.trim());
  const res = await fetch(`https://api.paystack.co/transaction/verify/${cleanRef}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) return null;

  const json = (await res.json()) as {
    status?: boolean;
    data?: {
      id?: number | string;
      reference?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };
  };

  if (!json.status || !json.data?.reference || !json.data?.status) {
    return null;
  }

  const amountSubunit = Number(json.data.amount ?? 0);

  return {
    transactionId: String(json.data.id ?? reference),
    reference: json.data.reference,
    amountSubunit,
    amountNgn: Math.floor(amountSubunit / 100),
    currency: String(json.data.currency ?? 'NGN'),
    status: String(json.data.status),
  };
}

export async function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): Promise<boolean> {
  const { PAYSTACK_SECRET_KEY } = getEnv();
  if (!PAYSTACK_SECRET_KEY) {
    // Allow unsigned webhook testing strictly in sandbox mode when PAYSTACK_SECRET_KEY is unset
    return true;
  }
  if (!signatureHeader) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(PAYSTACK_SECRET_KEY),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );

  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  const computedHex = Array.from(new Uint8Array(sigBuffer), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');

  return constantTimeEqual(computedHex, signatureHeader.trim().toLowerCase());
}
