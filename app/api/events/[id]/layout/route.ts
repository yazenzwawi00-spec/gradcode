import { route, uuidParam } from '@/server/http';
import { exportLayout } from '@/server/services/seating';
import { NextResponse } from 'next/server';

export const GET = route<{ id: string }>({ perm: 'seating.read' }, async ({ params }) =>
  NextResponse.json(await exportLayout(uuidParam(params.id)), { headers: { 'content-disposition': 'attachment; filename="venue-layout.json"' } }));
