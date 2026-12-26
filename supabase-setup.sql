-- Run once in Supabase SQL Editor for newsletter persistence & live stock tracking
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  source TEXT DEFAULT 'footer',
  subscribed_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon insert newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Allow anon insert newsletter"
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon update newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Allow anon update newsletter"
  ON public.newsletter_subscribers
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.inventory (
  product_id TEXT NOT NULL,
  size TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, size)
);

ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read inventory" ON public.inventory;
CREATE POLICY "Allow public read inventory"
  ON public.inventory
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Allow anon upsert inventory" ON public.inventory;
CREATE POLICY "Allow anon upsert inventory"
  ON public.inventory
  FOR INSERT
  TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon update inventory" ON public.inventory;
CREATE POLICY "Allow anon update inventory"
  ON public.inventory
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

INSERT INTO public.inventory (product_id, size, stock) VALUES
  ('otg-liberty-jersey', 'S', 3),
  ('otg-liberty-jersey', 'M', 10),
  ('otg-liberty-jersey', 'L', 7),
  ('otg-liberty-jersey', 'XL', 2),
  ('otg-liberty-jersey', 'XXL', 1),
  ('otg-nocturne', 'S', 3),
  ('otg-nocturne', 'M', 10),
  ('otg-nocturne', 'L', 7),
  ('otg-nocturne', 'XL', 2),
  ('otg-nocturne', 'XXL', 1),
  ('otg-plain-tee', 'S', 3),
  ('otg-plain-tee', 'M', 10),
  ('otg-plain-tee', 'L', 7),
  ('otg-plain-tee', 'XL', 2),
  ('otg-plain-tee', 'XXL', 1)
ON CONFLICT (product_id, size) DO UPDATE SET stock = EXCLUDED.stock;
