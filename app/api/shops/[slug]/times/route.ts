import { getTimes } from '@/lib/api';
import { getStore } from '@/lib/store.postgres';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return getTimes(getStore(), request, (await params).slug);
}
