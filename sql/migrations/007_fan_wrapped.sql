-- Fan Wrapped: one anonymous answer set per player (spec §6).
-- No email, IP address or user agent is stored. The id lives only in the player's browser.
CREATE TABLE IF NOT EXISTS public.fan_wrapped_answers (
  id uuid PRIMARY KEY,
  season integer NOT NULL,
  answers jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fan_wrapped_answers_season ON public.fan_wrapped_answers (season);
GRANT SELECT ON public.fan_wrapped_answers TO f1_web_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fan_wrapped_answers TO f1_app_writer;
