-- Driver Wrapped: one computed payload per driver per season, plus season tables.
-- Written by etl/wrapped/build_wrapped.py after the Jolpica cross-check passes.
CREATE TABLE IF NOT EXISTS public.wrapped_driver_seasons (
  season integer NOT NULL,
  driver_code text NOT NULL,
  payload jsonb NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, driver_code)
);
CREATE TABLE IF NOT EXISTS public.wrapped_seasons (
  season integer PRIMARY KEY,
  payload jsonb NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wrapped_driver_seasons, public.wrapped_seasons TO f1_web_reader;
