import MapClient from '@/components/MapClient';
import { getAreaRatings } from '@/lib/store';
import { publicPlaces } from '@/lib/map-places';

export const dynamic = 'force-dynamic';

export default async function MapPage() {
  const [incidents, ratings] = await Promise.all([publicPlaces(), getAreaRatings()]);
  return <MapClient incidents={incidents} ratings={ratings} />;
}
