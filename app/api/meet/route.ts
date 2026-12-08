import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute } from '@/server/portal-http';
import { AppError } from '@/server/lib/errors';
import { familyFor, shareLocation, stopSharing } from '@/server/services/meet';

// The graduate reads where their own family is (signed in).
export const GET = portalRoute({ rate: 120 }, async ({ account }) => {
  if (!account) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in');
  return familyFor(account);
});

const Share = z.object({
  g: z.string().max(20), guest: z.string().min(1).max(30), name: z.string().trim().min(1).max(40),
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), acc: z.number().min(0).max(100000).optional(),
});
// A family member shares from their invite page (no account: the invite link identifies them). Updates replace the row.
export const POST = portalRoute({ rate: 60 }, async ({ json }) => shareLocation(parse(Share, await json())));

// The family member stops sharing.
export const DELETE = portalRoute({ rate: 30 }, async ({ query }) => stopSharing(query.g ?? '', query.guest ?? ''));
