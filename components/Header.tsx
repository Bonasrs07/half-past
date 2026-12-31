export function Header({ here }: { here: 'book' | 'owner' }) {
  return (
    <header className="top">
      <div>
        <p className="name">Half Past</p>
        <p>Demo booking desk. The shops, the people and the bookings are invented.</p>
      </div>
      <nav aria-label="Pages">
        {/* Plain links: both pages are static files, so there is nothing to prefetch. */}
        <a href="/" aria-current={here === 'book' ? 'page' : undefined}>
          Book a time
        </a>
        <a href="/owner" aria-current={here === 'owner' ? 'page' : undefined}>
          Owner’s book
        </a>
      </nav>
    </header>
  );
}
