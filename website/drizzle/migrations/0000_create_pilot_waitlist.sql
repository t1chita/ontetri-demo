CREATE TABLE public.waitlist (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
 whatsapp text NOT NULL CHECK (whatsapp ~ '^\+[0-9]{8,15}$'),
 city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100),
 current_service text NOT NULL CHECK (current_service IN ('Ria','Western Union','MoneyGram','Intelexpress','bank','other')),
 monthly_amount text NOT NULL CHECK (monthly_amount IN ('under_200','200_500','over_500')),
 consent boolean NOT NULL CHECK (consent = true),
 privacy_version text NOT NULL DEFAULT '2026-11-28',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.waitlist TO anon, authenticated;
GRANT ALL ON public.waitlist TO service_role;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors may join pilot with consent" ON public.waitlist FOR INSERT TO anon, authenticated WITH CHECK (consent = true);