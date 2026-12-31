import { Header } from '@/components/Header';

export default function NotFound() {
  return (
    <>
      <Header here="book" />
      <main>
        <h1>Nothing stops here.</h1>
        <p>
          This page does not exist. <a href="/">Go to the booking desk</a>
        </p>
      </main>
    </>
  );
}
