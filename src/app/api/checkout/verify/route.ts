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

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = verifyPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const { reference, status } = parsed.data;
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

    if (isPaystackConfigured()) {
      const verified = await verifyPaystackTransaction(reference);
      if (!verified || verified.status !== 'success' || verified.reference !== reference) {
        await markOrderPaymentFailed(reference);
        return jsonError('Payment could not be verified with Paystack.', 400);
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

    // Sandbox verification path when PAYSTACK_SECRET_KEY is not configured
    const result = await confirmOrderPaymentIdempotently({
      txRef: reference,
      paystackTxId: `sandbox_${reference}`,
      chargedAmount: existingOrder.totalNgn,
      chargedCurrency: existingOrder.currency,
      eventKey: `sandbox_${reference}`,
    });

    return jsonOk({ ...result, gatewayMode: 'sandbox' });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes('Insufficient stock')
        ? err.message
        : 'Unable to verify payment.';
    return jsonError(msg, 400);
  }
}
