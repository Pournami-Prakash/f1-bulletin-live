"""
Build Driver Wrapped data for a season (spec: docs/wrapped-2026-spec.md).

Reads Neon (results, qualifying, laps, track status, race control, forecasts,
news), cross-checks results against Jolpica, runs sanity checks, and writes
one payload per driver plus season tables to wrapped_driver_seasons /
wrapped_seasons. A mismatch with Jolpica or a failed sanity check blocks the
write, except where Neon matches the official formula1.com race classification
and Jolpica has simply not caught up (for example a post-race time penalty). Safe to re-run: each run replaces the season.

Usage (from the repo root):
    python etl/wrapped/build_wrapped.py --season 2026 --out /tmp/wrapped.json   # dry run
    python etl/wrapped/build_wrapped.py --season 2026 --write
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import statistics
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import psycopg2
import psycopg2.extras
import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fan as fan_data  # noqa: E402
import metrics as m  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "prediction"))
import official_results  # noqa: E402

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[2] / "web" / ".env.local")
except ImportError:
    pass

JOLPICA = "https://api.jolpi.ca/ergast/f1"
GP_POINTS_PER_ROUND = m.GP_POINTS
PENALTY = re.compile(r"STEWARDS: .*PENALTY FOR CAR \d+")
INCIDENT = re.compile(r"INCIDENT|COLLISION|CAUSING|CRASH|STOPPED|SPUN|CONTACT", re.I)
CAUSE_WORDS = ("retir|dnf|failure|issue|problem|crash|collision|stopp|out of|engine|gearbox|hydraulic|"
               "brake|power unit|puncture|accident|fire|battery|electrical|overheat")


# ---------------------------------------------------------------- loading

def jolpica(path: str) -> dict:
    for attempt in range(6):
        response = requests.get(f"{JOLPICA}/{path}", timeout=30)
        if response.status_code == 429:
            time.sleep(8 * (attempt + 1))
            continue
        response.raise_for_status()
        time.sleep(1.2)
        return response.json()["MRData"]
    raise RuntimeError(f"Jolpica kept rate-limiting {path}")


def query(cur, sql: str, *params) -> list[dict]:
    cur.execute(sql, params)
    return [dict(r) for r in cur.fetchall()]


def load(conn, season: int) -> dict:
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    races = query(cur, """
        SELECT s.round, s.id AS session_id, rc.race_name, rc.circuit_name, rc.city, rc.country,
               rc.circuit_length_km, rc.race_laps, rc.race_start_utc, rc.race_date
        FROM sessions s JOIN race_calendar rc ON rc.season = s.season AND rc.round = s.round
        WHERE s.season = %s AND s.session_type = 'R'
          AND EXISTS (SELECT 1 FROM results r WHERE r.session_id = s.id)
        ORDER BY s.round""", season)
    results = query(cur, """
        SELECT s.round, s.session_type AS kind, r.driver_code AS driver, r.team,
               r.grid_position AS grid, r.finish_position AS finish, r.points::float AS points, r.status
        FROM results r JOIN sessions s ON s.id = r.session_id
        WHERE s.season = %s AND s.session_type IN ('R', 'S') ORDER BY s.round""", season)
    quali = query(cur, """
        SELECT s.round, q.driver_code AS driver, q.grid_position AS pos,
               q.q1_ms AS q1, q.q2_ms AS q2, q.q3_ms AS q3
        FROM qualifying_laps q JOIN sessions s ON s.id = q.session_id
        WHERE s.season = %s AND s.session_type = 'Q'""", season)
    laps = query(cur, """
        SELECT s.round, l.driver_code AS driver, l.lap_number AS lap, l.lap_time_ms AS ms, l.position AS pos,
               l.pit_in_time_ms IS NOT NULL AS pit_in, l.pit_out_time_ms IS NOT NULL AS pit_out
        FROM laps l JOIN sessions s ON s.id = l.session_id
        JOIN race_calendar rc ON rc.season = s.season AND rc.round = s.round
        WHERE s.season = %s AND s.session_type = 'R' AND l.lap_number <= rc.race_laps""", season)
    statuses = query(cur, """
        SELECT s.round, t.lap_start AS start, t.lap_end AS "end", t.status_type AS type
        FROM track_status t JOIN sessions s ON s.id = t.session_id
        WHERE s.season = %s AND s.session_type = 'R'""", season)
    messages = query(cur, """
        SELECT s.round, m.lap_number AS lap, m.message
        FROM race_control_messages m JOIN sessions s ON s.id = m.session_id
        WHERE s.season = %s AND s.session_type = 'R' ORDER BY m.id""", season)
    versions = query(cur, """
        SELECT p.round, p.model_version AS version, MIN(p.predicted_at) AS first_predicted_at,
               MAX(p.predicted_at) FILTER (WHERE p.predicted_at < rc.race_start_utc) AS last_before_start,
               SUM(p.points_expected)::float AS expected_sum, SUM(p.win_probability)::float AS win_sum,
               SUM(p.podium_probability)::float AS podium_sum
        FROM predictions p JOIN race_calendar rc ON rc.season = p.season AND rc.round = p.round
        WHERE p.season = %s GROUP BY 1, 2""", season)
    forecasts = query(cur, """
        SELECT round, model_version AS version, driver_code AS driver, predicted_position AS predicted,
               points_expected::float AS expected_points, win_probability::float AS win,
               podium_probability::float AS podium, grid_position AS model_grid
        FROM predictions WHERE season = %s""", season)
    sentiment = query(cur, """
        SELECT driver_name, to_char(date, 'YYYY-MM') AS month, SUM(mention_count)::int AS mentions,
               COUNT(*)::int AS days
        FROM driver_sentiment_daily
        WHERE entity_type = 'driver' AND date >= make_date(%s, 1, 1) AND date < make_date(%s + 1, 1, 1)
        GROUP BY 1, 2""", season, season)
    return {
        "cur": cur, "races": races, "results": results, "quali": quali, "laps": laps,
        "statuses": statuses, "messages": messages, "versions": versions,
        "forecasts": forecasts, "sentiment": sentiment,
    }


def news_causes(cur, round_start, surname: str) -> list[str]:
    """Headlines in the 3 days after the race naming the driver with a cause word. Unconfirmed."""
    rows = query(cur, """
        SELECT title FROM article_intelligence
        WHERE published_at BETWEEN %s AND %s + interval '3 days'
          AND title ~* %s AND title ~* %s
        ORDER BY published_at LIMIT 3""", round_start, round_start, surname, f"({CAUSE_WORDS})")
    return [r["title"] for r in rows]


# ---------------------------------------------------------------- cross-check

def cross_check(season: int, results: list[dict], rounds: list[int],
                official=None) -> tuple[list[str], list[int], list[str]]:
    """Grid, position, points and status against Jolpica.

    Returns (mismatches, rounds Jolpica lacks, Jolpica lags). `official(round_)` gives the
    formula1.com race classification as {code: (finish, points, status)}, or None when it
    cannot be read. A race mismatch is only Jolpica lagging when the grid agrees and Neon
    equals the official finish, points and status; anything else still blocks.
    """
    mismatches: list[str] = []
    lagging: list[str] = []
    pending: list[int] = []
    official_rows: dict[int, dict | None] = {}
    db = {(r["round"], r["kind"], r["driver"]): r for r in results}
    sprint_rounds = {r["round"] for r in results if r["kind"] == "S"}
    for round_ in rounds:
        for kind, path, key in (("R", "results", "Results"), ("S", "sprint", "SprintResults")):
            if kind == "S" and round_ not in sprint_rounds:
                continue
            data = jolpica(f"{season}/{round_}/{path}.json?limit=100")["RaceTable"]["Races"]
            if not data:
                pending.append(round_)
                continue
            seen = set()
            for row in data[0][key]:
                code = row["Driver"]["code"]
                seen.add(code)
                mine = db.get((round_, kind, code))
                if not mine:
                    mismatches.append(f"R{round_}{kind} {code}: missing in Neon")
                    continue
                expected = (int(row["grid"]), int(row["position"]), float(row["points"]), row["status"])
                actual = (mine["grid"], mine["finish"], float(mine["points"] or 0), mine["status"])
                if expected == actual:
                    continue
                line = f"R{round_}{kind} {code}: Neon {actual} vs Jolpica {expected}"
                if kind == "R" and official and actual[0] == expected[0]:
                    if round_ not in official_rows:
                        official_rows[round_] = official(round_)
                    confirmed = (official_rows[round_] or {}).get(code)
                    if confirmed and (confirmed[0], float(confirmed[1]), confirmed[2]) == actual[1:]:
                        lagging.append(f"{line}; Neon matches formula1.com")
                        continue
                mismatches.append(line)
            extra = {d for (r, k, d) in db if r == round_ and k == kind} - seen
            mismatches += [f"R{round_}{kind} {d}: not in Jolpica" for d in sorted(extra)]
    return mismatches, sorted(set(pending)), lagging


def official_classifier(season: int, races: list[dict]):
    """Look up formula1.com race classifications by round, reading the results index once."""
    names = {r["round"]: r["race_name"] for r in races}
    urls: dict | None = None

    def classify(round_: int) -> dict | None:
        nonlocal urls
        try:
            if urls is None:
                urls = official_results.result_urls(season)
            slug = official_results.SLUGS.get(names[round_].removesuffix(" Grand Prix"))
            rows = official_results.classification(urls[slug])
        except Exception as error:  # unreadable page: Jolpica mismatches keep blocking
            print(f"Official classification unavailable for R{round_}: {error}", flush=True)
            return None
        return {code: (finish, points, status) for code, finish, points, status in rows}

    return classify


# ---------------------------------------------------------------- building

METRICS = {
    # key: (label for "#1 on the grid at…", higher is better, unit)
    "sunday_merchant": ("places gained among classified cars", True, "places per race (qualifying to finish)"),
    "lap1_gain": ("places gained on lap 1", True, "places per start"),
    "points_from_outside_top10": ("points scored from outside the top-10 grid", True, "points"),
    "best_recovery": ("the biggest single-race climb", True, "places"),
    "positions_gained_total": ("total places gained over the season", True, "places"),
    "quali_gap_teammate_ms": ("qualifying margin over a teammate", False, "ms (median)"),
    "q3_rate": ("reaching Q3", True, "% of sessions"),
    "classified_rate": ("bringing the car home", True, "% of starts classified"),
    "longest_points_streak": ("consecutive points finishes", True, "races"),
    "longest_classified_streak": ("consecutive classified finishes", True, "races"),
    "laps_led": ("laps led", True, "laps"),
    "time_in_p1_min": ("time spent leading", True, "minutes"),
    "laps_in_top3": ("laps run in the top 3", True, "laps"),
    "km": ("kilometres raced", True, "km"),
    "metronome_ms": ("lap-time consistency within a stint", False, "ms spread (median)"),
    "model_breaker": ("beating our model's points expectation", True, "points above expected"),
    "beat_predicted_position": ("finishing ahead of our predicted position", True, "places per race"),
    "sprint_points": ("sprint points", True, "points"),
    "points_per_start": ("points per start", True, "points"),
    "garage_quali_pct": ("out-qualifying their teammate", True, "% of shared sessions"),
    "garage_race_pct": ("out-racing their teammate", True, "% of races both classified"),
    "fastest_laps": ("fastest laps", True, "races"),
    "sc_laps": ("laps behind the Safety Car", True, "laps"),
    "wins": ("wins", True, "wins"),
    "poles": ("pole positions", True, "poles"),
    "podiums": ("podiums", True, "podiums"),
}
MIN_SAMPLE = {"sunday_merchant": 5, "lap1_gain": 5, "quali_gap_teammate_ms": 5, "metronome_ms": 8,
              "beat_predicted_position": 5, "garage_quali_pct": 5, "garage_race_pct": 5}

ARCHETYPES = {
    "front_runner": ("Front-Runner", "Spends the race in the top three"),
    "sunday_merchant": ("Sunday Merchant", "Finishes higher than they qualify, against the cars that finished"),
    "saturday_specialist": ("Saturday Specialist", "Qualifies higher than they finish, against the cars that finished"),
    "launcher": ("First-Lap Menace", "Makes up places on lap 1"),
    "metronome": ("Metronome", "Smallest lap-time spread within a stint"),
}


def build(data: dict, drivers_info: dict, season: int) -> dict:
    races = data["races"]
    rounds = [r["round"] for r in races]
    for race in races:  # distance actually raced: the winner's laps (red flags can shorten a race)
        winner = next(r["driver"] for r in data["results"]
                      if r["round"] == race["round"] and r["kind"] == "R" and r["finish"] == 1)
        race["laps_raced"] = sum(1 for l in data["laps"] if l["round"] == race["round"] and l["driver"] == winner)
    race_by_round = {r["round"]: r for r in races}
    results = [r for r in data["results"] if r["round"] in race_by_round]
    gp = {(r["round"], r["driver"]): r for r in results if r["kind"] == "R"}
    sprint = [r for r in results if r["kind"] == "S"]
    quali = {(q["round"], q["driver"]): q for q in data["quali"] if q["round"] in race_by_round}
    laps = data["laps"]
    team_of = {(r["round"], r["driver"]): r["team"] for r in results if r["kind"] == "R"}
    sc_laps = m.safety_car_laps(data["statuses"])
    km_per_lap = {r["round"]: float(r["circuit_length_km"] or 0) for r in races}
    laps_by_driver = m.group_by(laps, "driver")
    lap1_pos = {(l["round"], l["driver"]): l["pos"] for l in laps if l["lap"] == 1 and l["pos"]}
    gp_by_driver = m.group_by([r for r in results if r["kind"] == "R"], "driver")
    standings = m.championship_order(results)
    position_of = {d: i + 1 for i, (d, _) in enumerate(standings)}

    # fastest lap per race, from timed laps
    fastest: Counter = Counter()
    for round_, rows in m.group_by([l for l in laps if l["ms"]], "round").items():
        fastest[min(rows, key=lambda l: l["ms"])["driver"]] += 1

    # one forecast per round
    chosen: dict[int, dict] = {}
    for round_, versions in m.group_by(data["versions"], "round").items():
        if round_ not in race_by_round:
            continue
        for v in versions:
            v["last_before_start"] = v["last_before_start"] or v["first_predicted_at"]
        pick = m.forecast_policy(versions, race_by_round[round_]["race_start_utc"])
        if pick:
            chosen[round_] = pick
    forecast = {
        (f["round"], f["driver"]): {**f, "live": chosen[f["round"]]["live"], "published": chosen[f["round"]]["published"]}
        for f in data["forecasts"]
        if f["round"] in chosen and f["version"] == chosen[f["round"]]["version"]
    }

    adjacency = m.adjacency_counts(laps, team_of)
    raw: dict[str, dict] = {}
    for driver, rows in gp_by_driver.items():
        rows.sort(key=lambda r: r["round"])
        starts = [r for r in rows if m.started(r)]
        cls = [r for r in starts if m.classified(r)]
        sprint_rows = [r for r in sprint if r["driver"] == driver]
        my_laps = laps_by_driver.get(driver, [])
        counters = m.lap_counters(my_laps, sc_laps, km_per_lap)
        gains = [r["grid"] - r["finish"] for r in cls if r["grid"]]
        l1 = m.lap1_gains(rows, lap1_pos)
        spreads = m.stint_spreads(my_laps, sc_laps)
        q_rows = [quali[(r["round"], driver)] for r in rows if (r["round"], driver) in quali]
        q_pos = [q["pos"] for q in q_rows if q["pos"]]
        model_rows = []
        for r in rows:
            f = forecast.get((r["round"], driver))
            if f and m.started(r):
                model_rows.append({
                    "round": r["round"], "predicted": f["predicted"], "expected_points": f["expected_points"],
                    "win": f["win"], "podium": f["podium"], "live": f["live"], "published": f["published"], "version": f["version"],
                    "finish": r["finish"], "status": r["status"], "classified": m.classified(r),
                    "points": r["points"], "grid": r["grid"], "model_grid": f["model_grid"],
                    "grid_matched": m.grid_matched(f["model_grid"], r["grid"]),
                    "fair": m.fair_forecast(f["live"], f["model_grid"], r["grid"]),
                })
        raw[driver] = {
            "rows": rows, "starts": starts, "classified": cls, "sprint": sprint_rows, "counters": counters,
            "gains": gains, "lap1": l1, "spreads": spreads, "quali": q_pos, "q_rows": q_rows,
            "model": model_rows,
        }

    # teammates (per team, so a mid-season move splits cleanly)
    garage: dict[str, list[dict]] = defaultdict(list)
    for driver in raw:
        for team in dict.fromkeys(r["team"] for r in raw[driver]["rows"]):
            my_rounds = [r["round"] for r in raw[driver]["rows"] if r["team"] == team]
            mates = Counter(d for (rnd, d), t in team_of.items() if t == team and rnd in my_rounds and d != driver)
            for mate in mates:
                together = [rnd for rnd in my_rounds if team_of.get((rnd, mate)) == team]
                h2h = m.head_to_head(driver, mate, gp, quali, together)
                if not h2h["shared"]:
                    continue
                shared_rounds = [rnd for rnd in together if m.started(gp[(rnd, mate)]) and m.started(gp[(rnd, driver)])]
                pts = [
                    sum(float(r["points"] or 0) for r in results if r["driver"] == d and r["round"] in shared_rounds
                        and team_of.get((r["round"], r["driver"])) == team)
                    for d in (driver, mate)
                ]
                garage[driver].append({"teammate": mate, "team": team, **h2h, "points": pts})

    # One retirement-adjusted definition powers rankings, genre and championships.
    gain_series = m.classified_gain_series(results, quali)
    sunday = {d: [g["gain"] for g in rows] for d, rows in gain_series.items()}

    # metric table
    values: dict[str, dict[str, float | None]] = defaultdict(dict)
    samples: dict[str, dict[str, int]] = defaultdict(dict)
    for driver, d in raw.items():
        c = d["counters"]
        def put(key, value, n=None):
            if n is not None and n < MIN_SAMPLE.get(key, 1):
                value = None
            values[key][driver] = value
            samples[key][driver] = n if n is not None else len(d["starts"])
        put("sunday_merchant", m.mean(sunday.get(driver, [])), len(sunday.get(driver, [])))
        put("lap1_gain", m.mean(d["lap1"]), len(d["lap1"]))
        put("points_from_outside_top10", sum(float(r["points"] or 0) for r in d["starts"] if r["grid"] and r["grid"] > 10))
        put("best_recovery", max(d["gains"], default=None))
        put("positions_gained_total", sum(d["gains"]) if d["gains"] else None)
        own = [g for g in garage[driver]]
        gaps = [g["median_quali_gap_ms"] for g in own if g["median_quali_gap_ms"] is not None]
        put("quali_gap_teammate_ms", -statistics.median([-g for g in gaps]) if gaps else None,
            sum(g["quali"][0] + g["quali"][1] for g in own))
        q3 = [q for q in d["q_rows"] if q["pos"]]
        put("q3_rate", round(100 * sum(1 for q in q3 if q["q3"]) / len(q3), 1) if q3 else None, len(q3))
        put("classified_rate", round(100 * len(d["classified"]) / len(d["starts"]), 1) if d["starts"] else None)
        put("longest_points_streak", m.longest_streak([float(r["points"] or 0) > 0 for r in d["starts"]]))
        put("longest_classified_streak", m.longest_streak([m.classified(r) for r in d["starts"]]))
        put("laps_led", c["laps_led"] or None)
        put("time_in_p1_min", round(c["time_in_p1_ms"] / 60000, 1) or None)
        put("laps_in_top3", c["laps_in_top3"] or None)
        put("km", c["km"])
        put("metronome_ms", round(statistics.median(d["spreads"])) if d["spreads"] else None, len(d["spreads"]))
        mrows = [r for r in d["model"] if r["fair"]]
        put("model_breaker", round(sum(float(r["points"] or 0) - r["expected_points"] for r in mrows), 1) if mrows else None,
            len(mrows))
        beat = [r["predicted"] - r["finish"] for r in mrows if r["classified"] and r["predicted"]]
        put("beat_predicted_position", m.mean(beat), len(beat))
        put("sprint_points", sum(float(r["points"] or 0) for r in d["sprint"]) or None)
        total = sum(float(r["points"] or 0) for r in d["rows"]) + sum(float(r["points"] or 0) for r in d["sprint"])
        put("points_per_start", round(total / len(d["starts"]), 2) if d["starts"] else None)
        gq = [sum(g["quali"][0] for g in own), sum(g["quali"][1] for g in own)]
        gr = [sum(g["race_both_classified"][0] for g in own), sum(g["race_both_classified"][1] for g in own)]
        put("garage_quali_pct", round(100 * gq[0] / sum(gq), 1) if sum(gq) else None, sum(gq))
        put("garage_race_pct", round(100 * gr[0] / sum(gr), 1) if sum(gr) else None, sum(gr))
        put("fastest_laps", fastest.get(driver) or None)
        put("sc_laps", c["sc_laps"] or None)
        put("wins", sum(1 for r in d["starts"] if r["finish"] == 1) or None)
        put("poles", sum(1 for p in d["quali"] if p == 1) or None)
        put("podiums", sum(1 for r in d["classified"] if r["finish"] <= 3) or None)

    full_story = {d for d, x in raw.items() if len(x["starts"]) >= m.FULL_STORY_MIN_STARTS}
    ranks = {}
    for key, (label, higher, unit) in METRICS.items():
        scoped = {d: v for d, v in values[key].items() if d in full_story}
        ranks[key] = m.rank(scoped, higher)
    field = len(full_story)

    # archetypes
    # Saturday vs Sunday among the cars that finished, so retirements ahead don't flatter everyone
    arche_values = {
        "front_runner": {d: (x["counters"]["laps_in_top3"] / x["counters"]["laps"]) if x["counters"]["laps"] else None
                         for d, x in raw.items()},
        "sunday_merchant": {d: m.mean(g) if len(g) >= 5 else None for d, g in sunday.items()},
        "saturday_specialist": {d: -m.mean(g) if len(g) >= 5 else None for d, g in sunday.items()},
        "launcher": values["lap1_gain"],
        "metronome": values["metronome_ms"],
    }
    arche_pct = {
        key: m.percentile({d: v for d, v in vals.items() if d in full_story}, key != "metronome")
        for key, vals in arche_values.items()
    }

    # chaos magnet: incident messages naming the driver within a lap of a neutralisation starting
    neutral_starts = defaultdict(set)
    for s in data["statuses"]:
        neutral_starts[s["round"]].add(s["start"])
    chaos: dict[str, set] = defaultdict(set)
    penalties: dict[str, list] = defaultdict(list)
    for msg in data["messages"]:
        text = msg["message"] or ""
        codes = re.findall(r"CAR \d+ \(([A-Z]{3})\)", text)
        if not codes:
            continue
        if PENALTY.search(text) and not re.search(r"SERVED|NO FURTHER|INVESTIGATION|REVIEWED", text):
            for code in codes:
                penalties[code].append({"round": msg["round"], "lap": msg["lap"], "message": text})
        if INCIDENT.search(text) and msg["lap"] and any(abs(msg["lap"] - s) <= 1 for s in neutral_starts[msg["round"]]):
            for code in codes:
                chaos[code].add(msg["round"])

    damage = {d: sum(float(r["points"] or 0) for r in x["starts"]
                     if (r["round"], d) in quali and quali[(r["round"], d)]["pos"] and quali[(r["round"], d)]["pos"] > 10)
              for d, x in raw.items()}

    def table(vals: dict[str, float | None], higher: bool, unit: str, scope=full_story, sample_key=None):
        rows = [(d, v) for d, v in vals.items() if d in scope and v is not None]
        r = m.rank(dict(rows), higher)
        return [{"driver": d, "value": round(v, 2) if isinstance(v, float) else v, "rank": r[d],
                 "sample": samples[sample_key][d] if sample_key else None}
                for d, v in sorted(rows, key=lambda kv: r[kv[0]])]

    championships = {
        "sunday_merchant": {"title": "Sunday Merchant", "label": "DATA", "unit": "places gained among classified cars per race",
                            "formula": "mean(qualifying rank − finishing rank), re-ranked among classified cars with qualifying data; minimum 5 races",
                            "table": table(values["sunday_merchant"], True, "", sample_key="sunday_merchant")},
        "first_lap_menace": {"title": "First-Lap Menace", "label": "DATA", "unit": "places gained on lap 1",
                             "formula": "mean(grid − position at end of lap 1), minimum 5 starts",
                             "table": table(values["lap1_gain"], True, "", sample_key="lap1_gain")},
        "damage_limitation": {"title": "Damage Limitation", "label": "DATA", "unit": "points",
                              "formula": "Grand Prix points from weekends qualifying outside the top 10",
                              "table": table(damage, True, "")},
        "chaos_magnet": {"title": "Chaos Magnet", "label": "DATA", "unit": "races",
                         "formula": "races where race control named the driver in an incident within a lap of a Safety Car, VSC or red flag",
                         "table": table({d: len(chaos[d]) or None for d in raw}, True, "")},
        "model_breaker": {"title": "Model Breaker", "label": "MODEL", "unit": "points above our expectation",
                          "formula": "Σ(actual Grand Prix points − our model's expected points), one forecast per round",
                          "table": table(values["model_breaker"], True, "", sample_key="model_breaker")},
    }

    # payload per driver
    sentiment = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for s in data["sentiment"]:
        for code, info in drivers_info.items():
            if info["surname"] and info["surname"].lower() in s["driver_name"].lower():
                sentiment[code][s["month"]][0] += s["mentions"]
                sentiment[code][s["month"]][1] += s["days"]

    out = {}
    points_of = dict(standings)
    for driver, d in raw.items():
        info = drivers_info.get(driver, {"name": driver, "surname": None, "number": None, "nationality": None})
        c = d["counters"]
        teams = list(dict.fromkeys(r["team"] for r in d["rows"]))
        gp_points = sum(float(r["points"] or 0) for r in d["rows"])
        sp_points = sum(float(r["points"] or 0) for r in d["sprint"])

        # archetypes
        genre = sorted(
            ({"key": k, "label": ARCHETYPES[k][0], "description": ARCHETYPES[k][1],
              "value": None if arche_values[k].get(driver) is None else round(arche_values[k][driver], 2),
              "percentile": round(arche_pct[k][driver], 3)}
             for k in ARCHETYPES if driver in arche_pct[k]),
            key=lambda g: -g["percentile"],
        )

        # weekends against expectation (model's predicted position, grid as fallback)
        weekend_rows = []
        for r in d["starts"]:
            f = forecast.get((r["round"], driver))
            if f and not m.fair_forecast(f["live"], f["model_grid"], r["grid"]):
                f = None
            expected = f["predicted"] if f and f["predicted"] else r["grid"]
            if not expected:
                continue
            weekend_rows.append({
                "round": r["round"], "grid": r["grid"], "finish": r["finish"], "status": r["status"],
                "expected": expected, "expected_source": "model" if f and f["predicted"] else "grid",
                "delta": expected - r["finish"],
            })
        high = max((w for w in weekend_rows if w["status"] in m.CLASSIFIED), key=lambda w: (w["delta"], -w["finish"]), default=None)
        low = min(weekend_rows, key=lambda w: (w["delta"], -w["round"]), default=None)

        # what if: retirements, with the position held when it ended
        what_if = []
        for r in d["starts"]:
            if r["status"] != "Retired":
                continue
            mine = sorted((l for l in d_laps(laps_by_driver, driver) if l["round"] == r["round"]), key=lambda l: l["lap"])
            last = mine[-1] if mine else None
            held = [l["pos"] for l in mine if l["pos"]]
            rcm = [x["message"] for x in data["messages"]
                   if x["round"] == r["round"] and f"({driver})" in (x["message"] or "")
                   and (last is None or (x["lap"] or 0) >= last["lap"] - 1)
                   and not re.search(r"TRACK LIMITS|TIME .* DELETED|LAP DELETED|BLUE FLAG", x["message"] or "")][:3]
            news = news_causes(data["cur"], race_by_round[r["round"]]["race_start_utc"], info["surname"]) if info["surname"] else []
            what_if.append({
                "round": r["round"], "laps_completed": last["lap"] if last else 0,
                "race_laps": race_by_round[r["round"]]["race_laps"],
                "position_when_out": last["pos"] if last else None,
                "best_position_held": min(held) if held else None,
                "race_control": rcm, "news_candidates": news, "cause_confirmed": None,
            })
        what_if.sort(key=lambda w: (w["position_when_out"] or 99, -w["laps_completed"]))

        # rival
        rival = None
        if adjacency.get(driver):
            other, n = adjacency[driver].most_common(1)[0]
            shared = [rnd for rnd in rounds if (rnd, other) in gp and (rnd, driver) in gp]
            rival = {
                "driver": other, "adjacent_laps": n,
                **m.head_to_head(driver, other, gp, quali, shared),
                "laps_ahead": m.laps_ahead(driver, other, laps),
                "points": [points_of.get(driver, 0), points_of.get(other, 0)],
                "championship": [position_of.get(driver), position_of.get(other)],
            }

        # number one at
        number_one = []
        for key, (label, higher, unit) in METRICS.items():
            r = ranks[key].get(driver)
            if r is None:
                continue
            number_one.append({"metric": key, "label": label, "unit": unit, "rank": r, "of": len(ranks[key]),
                               "value": values[key][driver], "sample": samples[key].get(driver),
                               "tied": sum(1 for x in ranks[key].values() if x == r) > 1})
        number_one.sort(key=lambda x: (x["rank"], x["tied"], -x["of"]))

        model = d["model"]
        out[driver] = {
            "code": driver, "slug": info.get("slug") or driver.lower(), "name": info["name"], "number": info["number"],
            "nationality": info["nationality"],
            "team": d["rows"][-1]["team"], "teams": teams,
            "story": "full" if driver in full_story else "super_sub",
            "summary": {
                "position": position_of[driver], "points": points_of[driver], "gp_points": gp_points,
                "sprint_points": sp_points, "starts": len(d["starts"]), "entries": len(d["rows"]),
                "wins": sum(1 for r in d["starts"] if r["finish"] == 1),
                "podiums": sum(1 for r in d["classified"] if r["finish"] <= 3),
                "poles": sum(1 for p in d["quali"] if p == 1),
                "sprint_wins": sum(1 for r in d["sprint"] if r["finish"] == 1 and m.classified(r)),
                "classified": len(d["classified"]),
                "retired": sum(1 for r in d["starts"] if r["status"] == "Retired"),
                "dns": sum(1 for r in d["rows"] if r["status"] == "Did not start"),
                "dsq": sum(1 for r in d["rows"] + d["sprint"] if r["status"] == "Disqualified"),
                "fastest_laps": fastest.get(driver, 0),
                "avg_quali": round(m.mean(d["quali"]), 2) if d["quali"] else None,
                "avg_finish_classified": round(m.mean(r["finish"] for r in d["classified"]), 2) if d["classified"] else None,
            },
            "counters": {**c, "on_repeat": m.on_repeat(d["rows"]),
                         "time_in_p1_min": round(c["time_in_p1_ms"] / 60000, 1),
                         "sc_min": round(c["sc_ms"] / 60000, 1)},
            "genre": genre,
            "weekends": {"high": high, "low": low},
            "garage": garage[driver],
            "rival": rival,
            "model": {
                "series": [{k: r[k] for k in ("round", "predicted", "expected_points", "win", "podium", "live", "published",
                                              "finish", "status", "points", "grid", "model_grid", "grid_matched", "fair")} for r in model],
                "biggest_beat": m.biggest_beat(model),
                "points_vs_expected": values["model_breaker"].get(driver),
                "live_rounds": [r["round"] for r in model if r["live"]],
            },
            "what_if": what_if,
            "penalties": penalties.get(driver, []),
            "number_one": number_one[:8],
            "race_metrics": [{
                "round": r["round"],
                "laps": sum(1 for l in d_laps(laps_by_driver, driver) if l["round"] == r["round"]),
                "top3_laps": sum(1 for l in d_laps(laps_by_driver, driver) if l["round"] == r["round"] and l["pos"] and l["pos"] <= 3),
                "laps_led": sum(1 for l in d_laps(laps_by_driver, driver) if l["round"] == r["round"] and l["pos"] == 1),
                **next((g for g in gain_series.get(driver, []) if g["round"] == r["round"]), {"gain": None, "quali_rank": None, "finish_rank": None}),
            } for r in d["rows"]],
            "shape": [{"round": r["round"], "grid": r["grid"], "finish": r["finish"], "status": r["status"],
                       "points": r["points"]} for r in d["rows"]],
            "hype": [{"month": k, "mentions": v[0], "days": v[1]} for k, v in sorted(sentiment[driver].items())],
        }

    for driver in out:
        out[driver]["oddities"] = oddities(driver, out, field)

    return {
        "season": season,
        "rounds": [{
            "round": r["round"], "name": r["race_name"], "circuit": r["circuit_name"], "city": r["city"],
            "country": r["country"], "date": str(r["race_date"]), "laps": r["race_laps"], "laps_raced": r["laps_raced"],
            "km_per_lap": r["circuit_length_km"],
            "forecast": {k: chosen[r["round"]][k] for k in ("version", "live", "published")} if r["round"] in chosen else None,
            "neutralised": sorted({s["type"] for s in data["statuses"] if s["round"] == r["round"]}),
        } for r in races],
        "standings": [{"driver": d, "points": p, "position": i + 1} for i, (d, p) in enumerate(standings)],
        "championships": championships,
        "grid_facts": grid_facts(out, races, laps_by_driver),
        "drivers": out,
        "fan": fan_data.build_fan(races, results, laps, data["statuses"], adjacency),
    }


def d_laps(laps_by_driver, driver):
    return laps_by_driver.get(driver, [])


def oddities(driver: str, out: dict, field: int) -> list[dict]:
    """Templated 'wait, really?' candidates. Rarity = 1 / drivers who share it."""
    me = out[driver]
    full = [d for d in out.values() if d["story"] == "full"]
    found = []

    def add(text, shared_by, kind):
        if kind == "extreme" and shared_by > 1 and text.startswith("Most "):
            text = "Joint-most " + text[len("Most "):]
        found.append({"text": text, "kind": kind, "shared_by": shared_by, "rarity": round(1 / max(shared_by, 1), 3)})

    c = me["counters"]
    if c["sc_ms"] > c["time_in_p1_ms"] > 0:
        n = sum(1 for d in full if d["counters"]["sc_ms"] > d["counters"]["time_in_p1_ms"] > 0)
        add(f"More time behind the Safety Car ({c['sc_min']} min) than in the lead ({c['time_in_p1_min']} min).", n, "comparison")
    if c["laps_led"] and not me["summary"]["wins"]:
        n = sum(1 for d in full if d["counters"]["laps_led"] and not d["summary"]["wins"])
        add(f"Led {c['laps_led']} lap{'s' if c['laps_led'] != 1 else ''} without a Grand Prix win.", n, "never")
    # "On repeat" already appears in the numbers card, so it is not an oddity here.
    def deepest_win(d):
        return max((s["grid"] for s in d["shape"] if s["finish"] == 1 and s["grid"]), default=0)
    win_grid = deepest_win(me)
    if win_grid >= 8:
        n = sum(1 for d in full if deepest_win(d) >= win_grid)
        add(f"Won a Grand Prix from {m_ordinal(win_grid)} on the grid.", n, "extreme")
    def deepest_podium(d):
        return max((s["grid"] for s in d["shape"] if s["finish"] and s["finish"] <= 3 and s["status"] in m.CLASSIFIED and s["grid"]), default=0)
    podium_grid = deepest_podium(me)
    if podium_grid >= 10 and podium_grid != win_grid:
        n = sum(1 for d in full if deepest_podium(d) >= podium_grid)
        add(f"Reached the podium from {m_ordinal(podium_grid)} on the grid.", n, "extreme")
    same = sum(1 for s in me["shape"] if s["finish"] and s["grid"] == s["finish"] and s["status"] in m.CLASSIFIED)
    if same >= 4:
        n = sum(1 for d in full if sum(1 for s in d["shape"] if s["grid"] == s["finish"] and s["status"] in m.CLASSIFIED) >= same)
        add(f"Finished exactly where they started {same} times.", n, "repeat")
    summ = me["summary"]
    if me["story"] == "full":
        for key, text in (("retired", "Most retirements on the grid ({v})."), ("classified", "Most classified finishes on the grid ({v}).")):
            v = summ[key]
            top = max(d["summary"][key] for d in full)
            if v == top and v:
                add(text.format(v=v), sum(1 for d in full if d["summary"][key] == top), "extreme")
        pens = len(me["penalties"])
        if pens and pens == max(len(d["penalties"]) for d in full):
            add(f"Most in-race penalties from the stewards on the grid ({pens}).", sum(1 for d in full if len(d["penalties"]) == pens), "extreme")
        scored = [s for s in me["shape"] if s["status"] in m.CLASSIFIED]
        if scored and all(float(s["points"] or 0) > 0 for s in scored) and len(scored) >= 10:
            add(f"Scored points every time they were classified ({len(scored)} of {len(scored)}).",
                sum(1 for d in full if all(float(s["points"] or 0) > 0 for s in d["shape"] if s["status"] in m.CLASSIFIED)), "always")
    found.sort(key=lambda f: -f["rarity"])
    return found[:5]


def m_ordinal(n: int) -> str:
    return f"{n}{'th' if 11 <= n % 100 <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def grid_facts(out: dict, races: list[dict], laps_by_driver: dict) -> list[dict]:
    facts = []
    total_laps = sum(r["laps_raced"] for r in races)
    best = max(out.values(), key=lambda d: d["counters"]["laps"])
    facts.append({
        "text": f"No driver completed every racing lap. The most was {best['counters']['laps']} of {total_laps} ({best['code']}).",
        "holds": best["counters"]["laps"] < total_laps,
    })
    return facts


# ---------------------------------------------------------------- sanity

def sanity(payload: dict, data: dict) -> tuple[list[str], list[str]]:
    """(problems that block publishing, warnings to read)."""
    problems, warnings = [], []
    rounds = {r["round"]: r for r in payload["rounds"]}
    races = {r["round"]: r for r in data["races"]}
    drivers = payload["drivers"].values()
    full = [d for d in drivers if d["story"] == "full"]

    if sum(d["summary"]["wins"] for d in drivers) != len(rounds):
        problems.append("wins do not add up to the number of races")
    poles = sum(d["summary"]["poles"] for d in drivers)
    if poles != len(rounds):
        problems.append(f"poles add up to {poles}, not {len(rounds)}")
    for round_ in rounds:
        gp_points = sum(float(r["points"] or 0) for r in data["results"] if r["round"] == round_ and r["kind"] == "R")
        if abs(gp_points - GP_POINTS_PER_ROUND) > 0.01:
            problems.append(f"R{round_}: GP points add up to {gp_points}")
        expected = [f["expected_points"] for f in data["forecasts"]
                    if f["round"] == round_ and rounds[round_]["forecast"] and f["version"] == rounds[round_]["forecast"]["version"]]
        if expected and abs(sum(expected) - GP_POINTS_PER_ROUND) > 6:
            problems.append(f"R{round_}: forecast expected points add up to {sum(expected):.1f}")
        if not rounds[round_]["forecast"]:
            problems.append(f"R{round_}: no forecast selected")
        laps = [l for l in data["laps"] if l["round"] == round_]
        per_lap = Counter((l["lap"], l["pos"]) for l in laps if l["pos"])
        dup = [k for k, v in per_lap.items() if v > 1]
        if dup:
            warnings.append(f"R{round_}: {len(dup)} lap/position pairs held by two drivers")
        dns = {r["driver"] for r in data["results"] if r["round"] == round_ and r["kind"] == "R" and r["status"] == "Did not start"}
        if dns & {l["driver"] for l in laps}:
            problems.append(f"R{round_}: non-starters have laps {sorted(dns & {l['driver'] for l in laps})}")
        winner = next(r["driver"] for r in data["results"] if r["round"] == round_ and r["kind"] == "R" and r["finish"] == 1)
        winner_laps = sum(1 for l in laps if l["driver"] == winner)
        if winner_laps == 0:
            problems.append(f"R{round_}: winner has no lap data; race telemetry is not ready")
        if winner_laps != races[round_]["race_laps"]:
            warnings.append(f"R{round_}: race ran {winner_laps} of {races[round_]['race_laps']} scheduled laps")
        for r in data["results"]:
            if r["round"] == round_ and r["kind"] == "R" and r["status"] == "Finished":
                n = sum(1 for l in laps if l["driver"] == r["driver"])
                if n != winner_laps:
                    problems.append(f"R{round_}: {r['driver']} 'Finished' with {n} laps, winner {winner_laps}")
    for d in drivers:
        c = d["counters"]
        if c["laps"] > sum(r["race_laps"] for r in races.values()):
            problems.append(f"{d['code']}: more laps than the season had")
        if c["time_in_p1_min"] > c["laps_led"] * 3:
            problems.append(f"{d['code']}: time in P1 {c['time_in_p1_min']} min for {c['laps_led']} laps")
        for g in d["garage"]:
            if sum(g["quali"]) > g["shared"] or sum(g["finished_ahead"]) != g["shared"]:
                problems.append(f"{d['code']} vs {g['teammate']}: head-to-head counts exceed shared races")
        if d["summary"]["starts"] + d["summary"]["dns"] != d["summary"]["entries"]:
            problems.append(f"{d['code']}: starts + DNS != entries")
    return problems, warnings


# ---------------------------------------------------------------- main

def fingerprint(data: dict) -> str:
    """Changes whenever an input Wrapped reads changes (results, laps, track status, race control, forecasts)."""
    parts = {
        "wrapped_formula_version": 4,
        "results": sorted((r["round"], r["kind"], r["driver"], r["team"], r["grid"], r["finish"], r["points"], r["status"])
                          for r in data["results"]),
        "quali": sorted((q["round"], q["driver"], q["pos"]) for q in data["quali"]),
        "laps": sorted(Counter((l["round"], l["pos"] is None) for l in data["laps"]).items()),
        "lap_positions": hashlib.sha256(json.dumps(sorted(
            (l["round"], l["driver"], l["lap"], l["pos"] or 0, l["ms"] or 0) for l in data["laps"])).encode()).hexdigest(),
        "statuses": sorted((t["round"], t["start"], t["end"], t["type"]) for t in data["statuses"]),
        "messages": len(data["messages"]),
        "forecast_grids": sorted((f["round"], f["version"], f["driver"], f["model_grid"]) for f in data["forecasts"]),
        "versions": sorted((v["round"], v["version"], str(v["first_predicted_at"])) for v in data["versions"]),
    }
    return hashlib.sha256(json.dumps(parts, default=str).encode()).hexdigest()


def stored_fingerprint(conn, season: int) -> str | None:
    with conn.cursor() as cur:
        cur.execute("SELECT payload->'checks'->>'fingerprint' FROM wrapped_seasons WHERE season = %s", (season,))
        row = cur.fetchone()
    return row[0] if row else None


def drivers_from_jolpica(season: int) -> dict:
    rows = jolpica(f"{season}/drivers.json?limit=100")["DriverTable"]["Drivers"]
    return {r["code"]: {"name": f"{r['givenName']} {r['familyName']}", "surname": r["familyName"], "slug": r["driverId"],
                        "number": r.get("permanentNumber"), "nationality": r.get("nationality")} for r in rows}


def write(conn, payload: dict) -> None:
    season = payload["season"]
    with conn.cursor() as cur:
        cur.execute("DELETE FROM wrapped_driver_seasons WHERE season = %s", (season,))
        psycopg2.extras.execute_batch(cur, """
            INSERT INTO wrapped_driver_seasons (season, driver_code, payload) VALUES (%s, %s, %s)""",
            [(season, code, json.dumps(d, default=str)) for code, d in payload["drivers"].items()])
        season_payload = {k: v for k, v in payload.items() if k != "drivers"}
        cur.execute("""
            INSERT INTO wrapped_seasons (season, payload, computed_at) VALUES (%s, %s, now())
            ON CONFLICT (season) DO UPDATE SET payload = EXCLUDED.payload, computed_at = now()""",
            (season, json.dumps(season_payload, default=str)))
    conn.commit()


def refresh_site() -> bool:
    """Ask the site to drop its cached Wrapped data. Optional: the cache also expires hourly."""
    url, key = os.environ.get("WRAPPED_REFRESH_URL"), os.environ.get("INGEST_KEY")
    if not url or not key:
        print("Site cache not refreshed (WRAPPED_REFRESH_URL or INGEST_KEY unset); it expires within an hour")
        return False
    try:
        response = requests.post(url, headers={"Authorization": f"Bearer {key}"}, timeout=20)
        response.raise_for_status()
    except requests.RequestException as error:
        status = getattr(getattr(error, "response", None), "status_code", None)
        print(f"Site cache not refreshed ({status or type(error).__name__}); it expires within an hour")
        return False
    print("Site cache refreshed")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--season", type=int, default=datetime.now(timezone.utc).year)
    parser.add_argument("--out", type=Path, help="Also write the full payload as JSON for review")
    parser.add_argument("--write", action="store_true", help="Write to Neon (blocked by any mismatch or failed check)")
    parser.add_argument("--skip-jolpica", action="store_true", help="Skip the cross-check (never with --write)")
    parser.add_argument("--if-changed", action="store_true", help="Do nothing when the inputs match the last write")
    args = parser.parse_args()
    if args.write and args.skip_jolpica:
        parser.error("--write needs the Jolpica cross-check")

    conn = psycopg2.connect(os.environ["NEON_DATABASE_URL"], connect_timeout=30)
    try:
        data = load(conn, args.season)
        rounds = [r["round"] for r in data["races"]]
        stamp = fingerprint(data)
        if args.if_changed and stamp == stored_fingerprint(conn, args.season):
            print(f"{args.season}: Wrapped inputs unchanged; nothing to do")
            return 0
        print(f"{args.season}: {len(rounds)} races with results (R{rounds[0]}–R{rounds[-1]})", flush=True)
        mismatches, pending, lagging = ([], [], []) if args.skip_jolpica else cross_check(
            args.season, data["results"], rounds, official_classifier(args.season, data["races"]))
        payload = build(data, drivers_from_jolpica(args.season), args.season)
        problems, warnings = sanity(payload, data)
        payload["checks"] = {
            "computed_at": datetime.now(timezone.utc).isoformat(),
            "fingerprint": stamp,
            "jolpica": "skipped" if args.skip_jolpica else ("mismatch" if mismatches else "lagging" if lagging else "ok"),
            "jolpica_pending_rounds": pending,
            "jolpica_mismatches": mismatches,
            "jolpica_lagging": lagging,
            "sanity_problems": problems,
            "sanity_warnings": warnings,
        }
        if args.out:
            args.out.write_text(json.dumps(payload, indent=1, default=str))
            print(f"Wrote {args.out}")
        for line in mismatches:
            print("JOLPICA", line)
        for line in lagging:
            print("JOLPICA LAG", line)
        for line in problems:
            print("SANITY", line)
        for line in warnings:
            print("WARN", line)
        if pending:
            print(f"Jolpica has not published R{pending} yet; Neon holds the official F1 classification.")
        if args.write:
            if mismatches or problems:
                print("Not written: fix the mismatches or sanity problems above first.")
                return 1
            write(conn, payload)
            print(f"Wrote {len(payload['drivers'])} drivers to wrapped_driver_seasons")
            refresh_site()
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
