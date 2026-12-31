-- Two invented shops. Docker loads this same file into Postgres.
-- 540 is 9:00. The last value of a shop is the SHA-256 of its owner's key.
INSERT INTO shops (id, slug, name, time_zone, opens_at, closes_at, closed_on, owner_key_hash) VALUES
  ('clocks', 'pell-street-clocks', 'Pell Street Clocks', 'Europe/Lisbon', 540, 1080, 0, '388b08e3d6b580108673a865498d1e915ffccbed3ebd3badf1a6ed3fe98fe798'),
  ('dogs', 'marrow-lane-dogs', 'Marrow Lane Dogs', 'America/Sao_Paulo', 480, 1020, 1, 'e4eac9e18d527d8c233ea1ac0cd4f9a1659f673245ef6f88b0e8052185cb6f01');

INSERT INTO staff (id, shop_id, name, break_at) VALUES
  ('ines', 'clocks', 'Ines Varga', 780),
  ('tobias', 'clocks', 'Tobias Reed', 720),
  ('odile', 'dogs', 'Odile Marsh', 720),
  ('kofi', 'dogs', 'Kofi Lund', 780);

INSERT INTO services (id, shop_id, name, minutes) VALUES
  ('battery', 'clocks', 'Battery and strap', 15),
  ('estimate', 'clocks', 'Repair estimate', 30),
  ('tuning', 'clocks', 'Wall clock tuning', 60),
  ('nails', 'dogs', 'Nail trim', 15),
  ('bath', 'dogs', 'Bath and brush', 45),
  ('groom', 'dogs', 'Full groom', 90);
