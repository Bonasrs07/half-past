import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { OwnersBook } from '@/components/OwnersBook';

export const metadata: Metadata = { title: "The owner's book, Half Past demo" };

export default function OwnerPage() {
  return (
    <>
      <Header here="owner" />
      <main>
        <OwnersBook />
      </main>
    </>
  );
}
