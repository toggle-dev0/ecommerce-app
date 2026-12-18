import { resolveAppBaseUrl } from '@/lib/env';
import { createPaystackCheckoutLink } from '@/lib/paystack';
import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import {
  createPendingOrderFromServerCatalog,
  getSessionUser,
} from '@/lib/store-data';
import { checkoutSchema } from '@/lib/types';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const sessionUser = await getSessionUser(request);

    const order = await createPendingOrderFromServerCatalog({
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
      err instanceof Error &&
      (err.message.includes('Insufficient stock') ||
        err.message.includes('unavailable'))
        ? err.message
        : 'Unable to initialize checkout.';
    return jsonError(msg, 400);
  }
}
