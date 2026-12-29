import { NextRequest, NextResponse } from 'next/server';
import { districtByName, homeTravel } from '@/lib/explore/home';
import { locationNameMaps } from '@/lib/members-store';

/** GET /api/explore/near?from=mymensingh  or  ?district_id=1 : six places for the home page. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  let from = q.get('from');
  const id = Number(q.get('district_id'));
  if (!from && id) from = districtByName((await locationNameMaps()).district.get(id));
  return NextResponse.json(homeTravel(from), { headers: { 'Cache-Control': 'public, max-age=1800' } });
}
