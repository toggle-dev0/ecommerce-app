import { isNeonAuthConfigured } from '@/lib/env';
import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import {
  getSessionUser,
  hasClaimedAdmin,
  requireCustomer,
  updateUserProfile,
} from '@/lib/store-data';
import { profileUpdateSchema } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const [user, adminClaimed] = await Promise.all([
      getSessionUser(request),
      hasClaimedAdmin(),
    ]);
    return jsonOk({
      user,
      adminClaimed,
      neonAuthConfigured: isNeonAuthConfigured(),
    });
  } catch {
    return jsonError('Unable to verify session.', 500);
  }
}

export async function PATCH(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireCustomer(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const updated = await updateUserProfile(auth.user.id, parsed.data);
    return jsonOk({ user: updated });
  } catch {
    return jsonError('Unable to update customer profile.', 500);
  }
}
