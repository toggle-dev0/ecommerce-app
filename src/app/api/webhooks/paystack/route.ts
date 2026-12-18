import { isPaystackConfigured } from '@/lib/env';
import {
  verifyPaystackTransaction,
  verifyPaystackWebhookSignature,
} from '@/lib/paystack';
import { jsonError, jsonOk } from '@/lib/http';
import {
  confirmOrderPaymentIdempotently,
  getOrderByTxRef,
  markOrderPaymentFailed,
} from '@/lib/store-data';

interface PaystackWebhookBody {
  event?: string;
  data?: {
    id?: number | string;
    reference?: string;
    status?: string;
    amount?: number;
    currency?: string;
  };
}

export async function POST(request: Request) {
  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonError('Invalid request body.', 400);
  }

  const signature = request.headers.get('x-paystack-signature');
  const signatureValid = await verifyPaystackWebhookSignature(rawBody, signature);
  if (!signatureValid) {
    return jsonError('Invalid Paystack webhook signature.', 401);
  }

  try {
    const payload = JSON.parse(rawBody) as PaystackWebhookBody;
    const eventName = payload?.event || '';
    const reference = payload?.data?.reference ? String(payload.data.reference) : '';
    const txId = payload?.data?.id ? String(payload.data.id) : '';

    if (!reference) {
      return jsonOk({ received: true, ignored: true });
    }

    if (eventName === 'charge.failed') {
      await markOrderPaymentFailed(reference);
      return jsonOk({ received: true, status: 'failed' });
    }

    if (eventName !== 'charge.success') {
      return jsonOk({ received: true, ignored: true });
    }

    if (isPaystackConfigured()) {
      const verified = await verifyPaystackTransaction(reference);
      if (!verified || verified.status !== 'success' || verified.reference !== reference) {
        return jsonError('Transaction verification mismatch.', 400);
      }

      const result = await confirmOrderPaymentIdempotently({
        txRef: verified.reference,
        paystackTxId: verified.transactionId,
        chargedAmount: verified.amountNgn,
        chargedCurrency: verified.currency,
        eventKey: `ps_tx_${verified.transactionId}`,
      });

      return jsonOk({ received: true, alreadyProcessed: result.alreadyProcessed });
    }

    // Sandbox webhook handling
    const order = await getOrderByTxRef(reference);
    if (!order) {
      return jsonOk({ received: true, ignored: true });
    }

    const chargedNgn =
      typeof payload.data?.amount === 'number'
        ? Math.floor(payload.data.amount / 100)
        : order.totalNgn;

    const result = await confirmOrderPaymentIdempotently({
      txRef: reference,
      paystackTxId: txId || `sandbox_${reference}`,
      chargedAmount: chargedNgn,
      chargedCurrency: String(payload.data?.currency ?? order.currency),
      eventKey: `sandbox_${reference}`,
    });

    return jsonOk({ received: true, alreadyProcessed: result.alreadyProcessed });
  } catch {
    return jsonError('Webhook processing error.', 500);
  }
}
