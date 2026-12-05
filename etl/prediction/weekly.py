"""Catch up chronologically, score completed rounds, then forecast after qualifying.

Run from any directory: python etl/prediction/weekly.py [--season 2026]
Historical reconstructions use current model code and historically bounded data;
they are not forecasts actually issued before the race.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import fastf1
from requests_compat import repair_requests_type_hints
from openf1_weekend import qualifying_bundle, load_qualifying as load_openf1_qualifying
import official_weekend
import pandas as pd
import psycopg2
from dotenv import load_dotenv
from official_results import reconcile, result_urls, classification, SLUGS

ETL = Path(__file__).resolve().parents[1]
repair_requests_type_hints()
load_dotenv(ETL.parent / "web" / ".env.local")


def run(script, *args, env=None):
    subprocess.run([sys.executable, str(ETL / script), *map(str, args)],
                   cwd=ETL, env=env, check=True)


def state(season, round_number):
    with psycopg2.connect(os.environ["NEON_DATABASE_URL"], connect_timeout=30) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                  (SELECT count(DISTINCT r.driver_code) FROM results r
                   JOIN sessions s ON s.id=r.session_id
                   WHERE s.season=%s AND s.round=%s AND s.session_type='R'
                     AND r.finish_position IS NOT NULL),
                  (SELECT count(DISTINCT q.driver_code) FROM qualifying_laps q
                   JOIN sessions s ON s.id=q.session_id
                   WHERE s.season=%s AND s.round=%s AND s.session_type='Q'
                     AND q.grid_position IS NOT NULL),
                  (SELECT count(DISTINCT driver_code) FROM predictions
                   WHERE season=%s AND round=%s)
            """, (season, round_number) * 3)
            return cur.fetchone()


def race_detail(season, round_number):
    """Lap rows and race-control messages stored for a Grand Prix."""
    with psycopg2.connect(os.environ["NEON_DATABASE_URL"], connect_timeout=30) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT (SELECT count(*) FROM laps l WHERE l.session_id = s.id),
                       (SELECT count(*) FROM race_control_messages m WHERE m.session_id = s.id)
                FROM sessions s WHERE s.season=%s AND s.round=%s AND s.session_type='R'
                ORDER BY s.id DESC LIMIT 1
            """, (season, round_number))
            return cur.fetchone() or (0, 0)


def ensure_race_detail(season, round_number):
    """
    When FastF1 timing is unavailable the result comes from the official
    classification alone; fill laps, stints, race control and track status
    from OpenF1 so lap-based stats (and Wrapped) cover every race.
    """
    laps, messages = race_detail(season, round_number)
    if not laps:
        try:
            run("backfill_openf1_race_detail.py", "--season", season, "--rounds", round_number, "--no-replay")
        except subprocess.CalledProcessError as error:
            print(f"R{round_number}: OpenF1 lap backfill failed ({error}); lap stats stay incomplete", flush=True)
    if not messages:
        try:
            run("load_race_control.py", "--season", season, "--rounds", round_number)
        except subprocess.CalledProcessError as error:
            print(f"R{round_number}: OpenF1 race control failed ({error}); track status stays incomplete", flush=True)


def refresh_wrapped(season):
    """Rebuild Driver Wrapped when results or race detail changed. A failed cross-check keeps the old data."""
    try:
        run("wrapped/build_wrapped.py", "--season", season, "--write", "--if-changed")
    except subprocess.CalledProcessError as error:
        print(f"Wrapped not refreshed ({error}); previous version kept", flush=True)


def expected_roster(season, round_number, *, event_name=None, urls=None):
    # Finished races have an authoritative entry list. Do not let a partial
    # timing-feed fallback shrink an already complete historical classification.
    if event_name is not None:
        slug = SLUGS.get(event_name.removesuffix(" Grand Prix"))
        if not urls or slug not in urls:
            raise RuntimeError(f"No official classification URL for {event_name}")
        return {row[0] for row in classification(urls[slug])}
    try:
        session = fastf1.get_session(season, round_number, 'Q')
        session.load(laps=False, telemetry=False, weather=False, messages=False)
        codes = session.results['Abbreviation'].dropna().astype(str)
        roster = set(codes[codes.str.fullmatch(r'[A-Z]{3}')])
        if len(roster) < (22 if season == 2026 else 20) or len(roster) != len(session.results):
            raise RuntimeError(f"R{round_number}: complete qualifying entry list unavailable")
        return roster
    except Exception as error:
        print(f'R{round_number}: FastF1 roster unavailable ({error}); checking OpenF1', flush=True)
        try:
            _, _, rows, _ = qualifying_bundle(season, round_number)
        except Exception as fallback_error:
            print(f'OpenF1 roster unavailable ({fallback_error}); checking official F1', flush=True)
            _, rows = official_weekend.qualifying_bundle(season, round_number)
        return {row[0] for row in rows}


def validate_qualifying(season, round_number, expected):
    with psycopg2.connect(os.environ['NEON_DATABASE_URL'], connect_timeout=30) as conn:
        with conn.cursor() as cur:
            cur.execute("""SELECT DISTINCT q.driver_code FROM qualifying_laps q
                JOIN sessions s ON s.id=q.session_id WHERE s.season=%s AND s.round=%s
                  AND s.session_type='Q' AND q.grid_position IS NOT NULL""", (season, round_number))
            drivers = {row[0] for row in cur.fetchall()}
            if drivers != expected:
                raise RuntimeError(f"R{round_number}: qualifying entrants differ from source; "
                                   f"missing={sorted(expected-drivers)}, unexpected={sorted(drivers-expected)}")


def validate_fields(season, round_number, expected, *, actuals=False):
    with psycopg2.connect(os.environ['NEON_DATABASE_URL'], connect_timeout=30) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT model_version, driver_code FROM predictions WHERE season=%s AND round=%s",
                        (season, round_number))
            versions = {}
            for version, driver in cur.fetchall():
                versions.setdefault(version, set()).add(driver)
            if not versions:
                raise RuntimeError(f"R{round_number}: prediction was not persisted")
            for version, drivers in versions.items():
                if drivers != expected:
                    raise RuntimeError(f"R{round_number} {version}: incomplete forecast; "
                                       f"missing={sorted(expected-drivers)}, unexpected={sorted(drivers-expected)}. "
                                       "Existing forecasts preserved; repair the missing entries explicitly.")
            if actuals:
                cur.execute("""SELECT r.driver_code FROM results r JOIN sessions s ON s.id=r.session_id
                    WHERE s.season=%s AND s.round=%s AND s.session_type='R'
                      AND r.finish_position IS NOT NULL""", (season, round_number))
                drivers = {row[0] for row in cur.fetchall()}
                if drivers != expected:
                    raise RuntimeError(f"R{round_number}: incomplete race classification; "
                                       f"missing={sorted(expected-drivers)}, unexpected={sorted(drivers-expected)}")


def session_time(event, name):
    for index in range(1, 6):
        if event.get(f"Session{index}") == name:
            value = event.get(f"Session{index}DateUtc")
            if pd.notna(value):
                return pd.Timestamp(value).tz_localize("UTC") if pd.Timestamp(value).tzinfo is None else pd.Timestamp(value)
    raise RuntimeError(f"Missing {name} start for {event['EventName']}")


def load_quali_weather(season, round_number):
    # Optional input: a failure leaves the weather features missing (imputed), not the forecast blocked.
    try:
        run("load_quali_weather.py", "--season", season, "--round", round_number)
    except Exception as error:
        print(f"R{round_number}: qualifying weather unavailable ({error}); continuing without it", flush=True)


def forecast(season, round_number, completed):
    load_quali_weather(season, round_number)
    with tempfile.TemporaryDirectory(prefix="f1-asof-") as directory:
        env = dict(os.environ, F1_ASOF_ROUND=f"{season}:{round_number}",
                   F1_FEATURES_DIR=directory, F1_BACKFILL="1" if completed else "0")
        # Regenerate every aggregate inside the boundary; never reuse a future
        # Elo, constructor, circuit profile, or calibrator artifact.
        run("prediction/feature_engineering.py", env=env)
        run("prediction/predict.py", "--season", season, "--round", round_number,
            "--production", env=env)


def tyre_shadow(season, round_number, completed):
    try:
        run('prediction/tyre_shadow.py', '--season', season, '--round', round_number,
            '--score' if completed else '--persist')
    except Exception as error:
        # Report missing optional evidence; do not alter or block production.
        print(f'R{round_number}: tyre shadow unavailable ({error})', flush=True)


def score_versions(season, number):
    # Preserve forecast values/timestamps; scoring updates only actuals and metrics.
    from predict import query, score_prediction
    versions = query("SELECT DISTINCT model_version FROM predictions WHERE season=%s AND round=%s", (season, number))
    for version in versions['model_version']:
        score_prediction(season, number, model_version=version)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, default=datetime.now(timezone.utc).year)
    parser.add_argument("--from-round", type=int, default=1)
    parser.add_argument("--through-round", type=int)
    parser.add_argument("--plan", action="store_true", help="Read-only status; no ingestion or writes")
    parser.add_argument("--refresh", action="store_true", help="Regenerate an existing pre-race forecast")
    args = parser.parse_args()
    now = pd.Timestamp.now(tz="UTC")
    schedule = fastf1.get_event_schedule(args.season, include_testing=False)
    official_urls = None
    for _, event in schedule.sort_values("RoundNumber").iterrows():
        number = int(event["RoundNumber"])
        if number < args.from_round or (args.through_round and number > args.through_round):
            continue
        race_time = session_time(event, "Race")
        completed = now >= race_time + pd.Timedelta(hours=6)
        ready = now >= session_time(event, "Qualifying") + pd.Timedelta(hours=2)
        actuals, qualifying, predictions = state(args.season, number)
        print(f"R{number} {event['EventName']}: completed={completed}, "
              f"qualifying={qualifying}, actuals={actuals}, predictions={predictions}", flush=True)
        if args.plan:
            continue
        if not completed and (not ready or now >= race_time):
            print("Waiting for qualifying publication or race completion.", flush=True)
            break
        if completed and official_urls is None:
            official_urls = result_urls(args.season)
        expected = expected_roster(args.season, number,
                                   event_name=event["EventName"] if completed else None,
                                   urls=official_urls)
        field_size = len(expected)
        common = ("--seasons", args.season, "--round", number)
        if completed and actuals != field_size:
            try:
                run("load_fastf1_v4.py", *common, "--no-replay")
            except subprocess.CalledProcessError:
                print(f"R{number}: timing ingestion failed; checking official classification", flush=True)
            if state(args.season, number)[0] != field_size:
                official_weekend.load_results(args.season, number)
            actuals, qualifying, predictions = state(args.season, number)
            if actuals != field_size:
                raise RuntimeError(f"R{number}: actual results unavailable; refusing to skip ahead")
        if predictions == 0 or (args.refresh and not completed):
            if qualifying != field_size:
                try:
                    run("load_fastf1_v4.py", *common, "--quali-only")
                except subprocess.CalledProcessError:
                    print(f"R{number}: qualifying timing ingestion failed; checking fallback sources", flush=True)
                _, qualifying, _ = state(args.season, number)
                if qualifying != field_size:
                    try:
                        load_openf1_qualifying(args.season, number)
                    except Exception as error:
                        print(f"R{number}: OpenF1 qualifying unavailable ({error}); checking official F1", flush=True)
                        official_weekend.load_qualifying(args.season, number)
                    _, qualifying, _ = state(args.season, number)
                    if qualifying != field_size:
                        raise RuntimeError(f"R{number}: qualifying unavailable; refusing to invent a grid")
            validate_qualifying(args.season, number, expected)
            # Practice is helpful but optional; missing practice must not block scoring.
            for option in ("--fp-only", "--sprint-only"):
                try:
                    run("load_fastf1_v4.py", *common, option)
                except subprocess.CalledProcessError as error:
                    print(f"R{number}: optional {option} ingestion failed ({error}); retaining missing data", flush=True)
            forecast(args.season, number, completed)
        validate_fields(args.season, number, expected)
        if completed:
            if official_urls is None:
                official_urls = result_urls(args.season)
            with psycopg2.connect(os.environ["NEON_DATABASE_URL"], connect_timeout=30) as connection:
                reconcile(connection, args.season, number, event["EventName"], official_urls)
            validate_fields(args.season, number, expected, actuals=True)
            ensure_race_detail(args.season, number)
            score_versions(args.season, number)
            tyre_shadow(args.season, number, True)
        else:
            tyre_shadow(args.season, number, False)
            break
    if not args.plan:
        refresh_wrapped(args.season)


if __name__ == "__main__":
    main()
