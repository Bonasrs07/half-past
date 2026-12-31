import { deleteBooking } from '@/lib/api';
import { getStore } from '@/lib/store.postgres';

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  return deleteBooking(getStore(), request, (await params).code);
}
