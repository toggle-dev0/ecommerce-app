import { resolveAppBaseUrl } from '@/lib/env';
import { createPaystackCheckoutLink } from '@/lib/paystack';
import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import {
  createPendingOrderFromServerCatalog,
  DatabasePersistenceError,
  getSessionUser,
} from '@/lib/store-data';
import { checkoutSchema } from '@/lib/types';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON request payload.', 400);
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodIssue(parsed.error), 400);
  }

  let order;
  try {
    const sessionUser = await getSessionUser(request);

    // Always persist the pending order to Neon before calling Paystack
    order = await createPendingOrderFromServerCatalog({
      userId: sessionUser?.id ?? null,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      customerPhone: parsed.data.customerPhone,
      shippingAddress: parsed.data.shippingAddress,
      shippingCity: parsed.data.shippingCity,
      shippingState: parsed.data.shippingState,
      shippingPostal: parsed.data.shippingPostal,
      shippingCountry: parsed.data.shippingCountry,
      items: parsed.data.items,
    });
  } catch (err) {
    if (err instanceof DatabasePersistenceError) {
      return jsonError(
        'Database error: unable to save your pending order before payment. Please try again.',
        500
      );
    }
    const msg =
      err instanceof Error &&
      (err.message.includes('Insufficient stock') ||
        err.message.includes('unavailable') ||
        err.message.includes('no longer available'))
        ? err.message
        : null;
    if (msg) {
      return jsonError(msg, 400);
    }
    return jsonError(
      'Unable to save pending order to database. Payment was not started.',
      500
    );
  }

  try {
    const baseUrl = resolveAppBaseUrl(request.url, request.headers);
    const callbackUrl = `${baseUrl}/checkout/verify`;

    const paystack = await createPaystackCheckoutLink({
      reference: order.txRef,
      amountNgn: order.totalNgn,
      currency: order.currency,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      callbackUrl,
      orderNumber: order.orderNumber,
    });

    return jsonOk(
      {
        order,
        paymentUrl: paystack.paymentUrl,
        gatewayMode: paystack.mode,
      },
      201
    );
  } catch (err) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to initialize Paystack checkout.';
    return jsonError(msg, 502);
  }
}
