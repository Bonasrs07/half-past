import { Header } from '@/components/Header';
import { BookingDesk } from '@/components/BookingDesk';

export default function BookPage() {
  return (
    <>
      <Header here="book" />
      <main>
        <BookingDesk />
      </main>
    </>
  );
}
