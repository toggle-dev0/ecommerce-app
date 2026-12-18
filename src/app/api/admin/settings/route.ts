import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import { requireAdmin, updateStoreSettings } from '@/lib/store-data';
import { storeSettingsSchema } from '@/lib/types';

export async function PUT(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireAdmin(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const body = await request.json();
    const parsed = storeSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const settings = await updateStoreSettings(parsed.data);
    return jsonOk({ settings });
  } catch {
    return jsonError('Unable to save store settings.', 400);
  }
}
