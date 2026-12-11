CREATE TABLE public.pitch_insights (
  pitch_id uuid PRIMARY KEY REFERENCES public.pitches(id) ON DELETE CASCADE,
  prompts jsonb NOT NULL DEFAULT '[]'::jsonb,
  feedback_count integer NOT NULL DEFAULT 0,
  generated_at timestamptz,
  generating_since timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.pitch_insights TO service_role;
ALTER TABLE public.pitch_insights ENABLE ROW LEVEL SECURITY;