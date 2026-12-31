import { postBooking } from '@/lib/api';
import { getStore } from '@/lib/store.postgres';

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return postBooking(getStore(), request, (await params).slug);
}
