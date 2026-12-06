import { route } from '@/server/http';
import { notFound } from '@/server/lib/errors';
import { findGraduate, isFemale } from '@/server/data/files';

// Look up one graduate by graduate ID or student ID. Rate limited so IDs cannot be enumerated quickly.
export const GET = route<{ id: string }>({ public: true, rate: { max: 30 } }, async ({ params }) => {
  const g = findGraduate(decodeURIComponent(params.id).slice(0, 40));
  if (!g) throw notFound('Graduate');
  return { ...g, female: isFemale(g) };
});
