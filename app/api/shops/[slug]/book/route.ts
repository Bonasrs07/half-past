import { getBook } from '@/lib/api';
import { getStore } from '@/lib/store.postgres';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return getBook(getStore(), request, (await params).slug);
}
