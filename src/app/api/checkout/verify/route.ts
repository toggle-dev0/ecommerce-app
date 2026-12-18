import { z } from 'zod';
import { isPaystackConfigured } from '@/lib/env';
import { verifyPaystackTransaction } from '@/lib/paystack';
import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import {
  confirmOrderPaymentIdempotently,
  getOrderByTxRef,
  markOrderPaymentFailed,
} from '@/lib/store-data';

const verifyPayloadSchema = z.object({
  reference: z.string().trim().min(4).max(120),
  status: z.string().trim().max(40).optional().default('success'),
});

async function handleVerifyReference(reference: string, status: string) {
  const existingOrder = await getOrderByTxRef(reference);
  if (!existingOrder) {
    return jsonError('Order not found.', 404);
  }

  if (existingOrder.paymentStatus === 'PAID') {
    return jsonOk({ order: existingOrder, alreadyProcessed: true });
  }

  if (status === 'cancelled' || status === 'failed' || status === 'abandoned') {
    await markOrderPaymentFailed(reference);
    const refreshed = await getOrderByTxRef(reference);
    return jsonOk({ order: refreshed, cancelled: true });
  }

  // Order is still pending: verify directly with Paystack GET /transaction/verify/{reference}
  if (isPaystackConfigured()) {
    const verified = await verifyPaystackTransaction(reference);
    if (!verified || verified.reference !== reference) {
      return jsonError('Unable to reach Paystack verification API. Please retry.', 502);
    }
    if (verified.status !== 'success') {
      if (
        verified.status === 'failed' ||
        verified.status === 'abandoned' ||
        verified.status === 'reversed'
      ) {
        await markOrderPaymentFailed(reference);
      }
      return jsonError(
        `Payment status is "${verified.status}". Order has not been marked as paid.`,
        400
      );
    }

    const result = await confirmOrderPaymentIdempotently({
      txRef: reference,
      paystackTxId: verified.transactionId,
      chargedAmount: verified.amountNgn,
      chargedCurrency: verified.currency,
      eventKey: `ps_tx_${verified.transactionId}`,
    });

    return jsonOk(result);
  }

  // Sandbox verification fallback when PAYSTACK_SECRET_KEY is not configured
  const result = await confirmOrderPaymentIdempotently({
    txRef: reference,
    paystackTxId: `sandbox_${reference}`,
    chargedAmount: existingOrder.totalNgn,
    chargedCurrency: existingOrder.currency,
    eventKey: `sandbox_${reference}`,
  });

  return jsonOk({ ...result, gatewayMode: 'sandbox' });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const reference =
      url.searchParams.get('reference') ||
      url.searchParams.get('trxref') ||
      url.searchParams.get('tx_ref') ||
      '';
    const status = url.searchParams.get('status') || 'success';

    const parsed = verifyPayloadSchema.safeParse({ reference, status });
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    return await handleVerifyReference(parsed.data.reference, parsed.data.status);
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes('Insufficient stock')
        ? err.message
        : 'Unable to verify payment.';
    return jsonError(msg, 400);
  }
}

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = verifyPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    return await handleVerifyReference(parsed.data.reference, parsed.data.status);
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes('Insufficient stock')
        ? err.message
        : 'Unable to verify payment.';
    return jsonError(msg, 400);
  }
}
