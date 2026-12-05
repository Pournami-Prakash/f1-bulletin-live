"""
Load race-control messages and SC / VSC / red-flag lap ranges for Grands Prix
from OpenF1, leaving results, laps and stints untouched.

load_fastf1_v4.py reloads a whole session, which deletes and rewrites
results, and FastF1 live timing is missing for some 2026 rounds. This fills
only race_control_messages and track_status, in the same shape that
load_fastf1_v4.py writes them (SC, VSC, VSC_ENDING and RED lap ranges).

Usage (from etl/):
    python load_race_control.py --season 2026 --rounds 1 6 7 8 9 18 19 20 21 22
    python load_race_control.py --season 2026 --rounds 6 --dry-run
"""
from __future__ import annotations

import argparse
import re
import time
from typing import Any

import requests
from psycopg2.extras import execute_batch

from backfill_openf1_race_detail import (
    fetch_db_race,
    get_conn,
    openf1_get,
    parse_dt,
    resolve_openf1_session,
)

# Stewards' notes can mention a red flag mid-sentence; only the announcement starts with it.
RED_FLAG = re.compile(r"^RED FLAG\b")


def patiently(call, *args):
    """OpenF1 rate-limits bursts; back off and retry on 429."""
    for attempt in range(6):
        try:
            return call(*args)
        except requests.HTTPError as error:
            if error.response is None or error.response.status_code != 429 or attempt == 5:
                raise
            time.sleep(10 * (attempt + 1))


def _sorted_messages(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(messages, key=lambda m: parse_dt(m.get("date")) or parse_dt("1970-01-01T00:00:00+00:00"))


def track_status_ranges(messages: list[dict[str, Any]], last_lap: int) -> list[tuple[int, int, str]]:
    """Turn race-control messages into (lap_start, lap_end, status_type) ranges."""
    ranges: list[tuple[int, int, str]] = []
    sc_start: int | None = None
    vsc_start: int | None = None
    lap = 1
    for message in _sorted_messages(messages):
        if message.get("lap_number"):
            lap = int(message["lap_number"])
        text = str(message.get("message") or "").upper()

        is_vsc = "VSC" in text or "VIRTUAL SAFETY CAR" in text
        if is_vsc and "DEPLOYED" in text:
            vsc_start = lap
        elif is_vsc and "ENDING" in text and vsc_start is not None:
            ranges.append((vsc_start, max(vsc_start, lap - 1), "VSC"))
            ranges.append((lap, lap, "VSC_ENDING"))
            vsc_start = None
        elif "SAFETY CAR DEPLOYED" in text:
            if vsc_start is not None:  # VSC upgraded to a full Safety Car
                ranges.append((vsc_start, max(vsc_start, lap - 1), "VSC"))
                vsc_start = None
            sc_start = lap
        elif "SAFETY CAR IN THIS LAP" in text and sc_start is not None:
            ranges.append((sc_start, max(sc_start, lap), "SC"))
            sc_start = None
        elif RED_FLAG.search(text):
            if sc_start is not None:
                ranges.append((sc_start, max(sc_start, lap), "SC"))
                sc_start = None
            if vsc_start is not None:
                ranges.append((vsc_start, max(vsc_start, lap), "VSC"))
                vsc_start = None
            ranges.append((lap, lap, "RED"))

    if sc_start is not None:
        ranges.append((sc_start, max(sc_start, last_lap), "SC"))
    if vsc_start is not None:
        ranges.append((vsc_start, max(vsc_start, last_lap), "VSC"))
    return _merge_touching_sc(ranges)


def _merge_touching_sc(ranges: list[tuple[int, int, str]]) -> list[tuple[int, int, str]]:
    """A Safety Car redeployed on the lap it came in is one continuous period."""
    merged: list[tuple[int, int, str]] = []
    for start, end, kind in ranges:
        previous = next((i for i in range(len(merged) - 1, -1, -1) if merged[i][2] == "SC"), None)
        if kind == "SC" and previous is not None and start <= merged[previous][1] and previous == len(merged) - 1:
            merged[previous] = (merged[previous][0], max(end, merged[previous][1]), "SC")
        else:
            merged.append((start, end, kind))
    return merged


def load_round(conn, season: int, round_: int, dry_run: bool) -> None:
    db_race = fetch_db_race(conn, season, round_)
    if not db_race:
        print(f"R{round_}: no race session in Neon, skipped")
        return
    session = patiently(resolve_openf1_session, season, db_race)
    messages = patiently(openf1_get, "race_control", {"session_key": session["session_key"]})
    with conn.cursor() as cur:
        cur.execute("SELECT COALESCE(MAX(lap_number), 1) FROM laps WHERE session_id = %s", (db_race["session_id"],))
        last_lap = int(cur.fetchone()[0])

    ranges = track_status_ranges(messages, last_lap)
    rcm_rows = [
        (
            db_race["session_id"],
            int(m["lap_number"]) if m.get("lap_number") else None,
            str(m.get("category") or "OTHER"),
            str(m.get("message")).strip()[:1000],
        )
        for m in _sorted_messages(messages)
        if str(m.get("message") or "").strip()
    ]
    print(
        f"R{round_}: {db_race['gp_name']} -> OpenF1 {session['session_key']} {session.get('location')}: "
        f"{len(rcm_rows)} messages, track status {ranges or 'none'}"
    )
    if dry_run:
        return

    with conn.cursor() as cur:
        cur.execute("DELETE FROM race_control_messages WHERE session_id = %s", (db_race["session_id"],))
        cur.execute("DELETE FROM track_status WHERE session_id = %s", (db_race["session_id"],))
        execute_batch(
            cur,
            "INSERT INTO race_control_messages (session_id, lap_number, event_type, message) VALUES (%s,%s,%s,%s)",
            rcm_rows,
        )
        execute_batch(
            cur,
            "INSERT INTO track_status (session_id, lap_start, lap_end, status_type) VALUES (%s,%s,%s,%s)",
            [(db_race["session_id"], *r) for r in ranges],
        )
    conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Load OpenF1 race control and track status into Neon")
    parser.add_argument("--season", type=int, default=2026)
    parser.add_argument("--rounds", type=int, nargs="+", required=True)
    parser.add_argument("--dry-run", action="store_true", help="Print what would be written")
    args = parser.parse_args()

    conn = get_conn()
    try:
        for round_ in args.rounds:
            load_round(conn, args.season, round_, args.dry_run)
            time.sleep(2)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
