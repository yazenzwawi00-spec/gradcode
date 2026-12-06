import { z } from 'zod';
import { route, parse } from '@/server/http';
import { importStudents } from '@/server/services/students';

export const POST = route({ perm: 'student.write' }, async ({ json, actor }) => {
  const b = parse(z.object({ csv: z.string().min(1).max(5_000_000), dry_run: z.boolean().default(false) }), await json());
  return importStudents(b.csv, b.dry_run, actor);
});
