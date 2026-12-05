"""
Pure calculations behind Driver Wrapped. No database or network access here,
so every formula can be tested with small fixtures (test_metrics.py).

Inputs are plain dicts:
  result:  {round, kind ('R'|'S'), driver, team, grid, finish, points, status}
  quali:   {round, driver, team, pos, q1, q2, q3}
  lap:     {round, driver, lap, ms, pos, pit_in, pit_out}
  status:  {round, start, end, type}        SC / VSC / VSC_ENDING / RED
  forecast:{round, driver, predicted, expected_points, win, podium, version, live}
"""
from __future__ import annotations

import math
import statistics
from collections import Counter, defaultdict
from typing import Any, Callable, Iterable

CLASSIFIED = {"Finished", "Lapped"}
NOT_STARTED = {"Did not start"}
SAFETY_CAR = {"SC", "VSC", "VSC_ENDING"}
FULL_STORY_MIN_STARTS = 6


def started(result: dict) -> bool:
    return result["status"] not in NOT_STARTED


def classified(result: dict) -> bool:
    return result["status"] in CLASSIFIED


def mean(values: Iterable[float]) -> float | None:
    values = list(values)
    return sum(values) / len(values) if values else None


def longest_streak(flags: list[bool]) -> int:
    best = run = 0
    for flag in flags:
        run = run + 1 if flag else 0
        best = max(best, run)
    return best


# ---------------------------------------------------------------- standings

def championship_order(results: list[dict]) -> list[tuple[str, float]]:
    """Points (GP + sprint), ties broken by GP countback (wins, then P2s, ...)."""
    points: dict[str, float] = defaultdict(float)
    finishes: dict[str, Counter] = defaultdict(Counter)
    for r in results:
        points[r["driver"]] += float(r["points"] or 0)
        if r["kind"] == "R" and classified(r) and r["finish"]:
            finishes[r["driver"]][r["finish"]] += 1

    def key(driver: str):
        return (-points[driver], *(-finishes[driver][p] for p in range(1, 23)), driver)

    return [(d, points[d]) for d in sorted(points, key=key)]


def on_repeat(gp_results: list[dict]) -> dict | None:
    """The classified finishing position a driver got most often (needs 2+)."""
    counts = Counter(r["finish"] for r in gp_results if classified(r) and r["finish"])
    if not counts:
        return None
    position, times = min(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    return {"position": position, "times": times} if times >= 2 else None


# ---------------------------------------------------------------- laps

def safety_car_laps(statuses: list[dict]) -> dict[int, set[int]]:
    """Round -> laps run under a Safety Car or VSC (red-flag laps excluded)."""
    laps: dict[int, set[int]] = defaultdict(set)
    for s in statuses:
        if s["type"] in SAFETY_CAR:
            laps[s["round"]].update(range(s["start"], s["end"] + 1))
    return laps


def lap_counters(laps: list[dict], sc_laps: dict[int, set[int]], km_per_lap: dict[int, float]) -> dict:
    led = [l for l in laps if l["pos"] == 1]
    behind_sc = [l for l in laps if l["lap"] in sc_laps.get(l["round"], set())]
    return {
        "laps": len(laps),
        "km": round(sum(km_per_lap.get(l["round"], 0.0) for l in laps), 1),
        "laps_led": len(led),
        "time_in_p1_ms": sum(l["ms"] for l in led if l["ms"]),
        "laps_in_top3": sum(1 for l in laps if l["pos"] and l["pos"] <= 3),
        "sc_laps": len(behind_sc),
        "sc_ms": sum(l["ms"] for l in behind_sc if l["ms"]),
    }


def lap1_gains(gp_results: list[dict], lap1_pos: dict[tuple[int, str], int]) -> list[int]:
    return [
        r["grid"] - lap1_pos[(r["round"], r["driver"])]
        for r in gp_results
        if started(r) and r["grid"] and (r["round"], r["driver"]) in lap1_pos
    ]


def stint_spreads(laps: list[dict], sc_laps: dict[int, set[int]], min_laps: int = 6) -> list[float]:
    """
    Lap-time spread (ms) within each green-flag stint, after removing the
    linear fuel/tyre trend. Excludes lap 1, in/out laps, SC/VSC laps and the
    lap after, null times, and laps slower than 107% of the stint median.
    """
    by_stint: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for round_, rows in _group(laps, "round").items():
        stint = 0
        for lap in sorted(rows, key=lambda l: l["lap"]):
            by_stint[(round_, stint)].append(lap)
            if lap["pit_in"]:
                stint += 1
    spreads = []
    for (round_, _), rows in by_stint.items():
        neutral = sc_laps.get(round_, set())
        clean = [
            l for l in rows
            if l["ms"] and l["lap"] > 1 and not l["pit_in"] and not l["pit_out"]
            and l["lap"] not in neutral and (l["lap"] - 1) not in neutral
        ]
        if len(clean) < min_laps:
            continue
        median = statistics.median(l["ms"] for l in clean)
        clean = [l for l in clean if l["ms"] <= median * 1.07]
        if len(clean) < min_laps:
            continue
        xs = [l["lap"] for l in clean]
        ys = [l["ms"] for l in clean]
        mx, my = mean(xs), mean(ys)
        sxx = sum((x - mx) ** 2 for x in xs)
        slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx if sxx else 0.0
        residuals = [y - (my + slope * (x - mx)) for x, y in zip(xs, ys)]
        spreads.append(statistics.pstdev(residuals))
    return spreads


def adjacency_counts(laps: list[dict], team_of: dict[tuple[int, str], str]) -> dict[str, Counter]:
    """For each driver, laps spent one place ahead of or behind each non-teammate."""
    at: dict[tuple[int, int], dict[int, str]] = defaultdict(dict)
    for l in laps:
        if l["pos"]:
            at[(l["round"], l["lap"])][l["pos"]] = l["driver"]
    counts: dict[str, Counter] = defaultdict(Counter)
    for (round_, _), order in at.items():
        for pos, driver in order.items():
            other = order.get(pos + 1)
            if other and team_of.get((round_, driver)) != team_of.get((round_, other)):
                counts[driver][other] += 1
                counts[other][driver] += 1
    return counts


# ---------------------------------------------------------------- head to head

def quali_gap_ms(a: dict, b: dict) -> int | None:
    """Gap in the last segment both drivers set a time in (Q3, then Q2, then Q1)."""
    for segment in ("q3", "q2", "q1"):
        if a.get(segment) and b.get(segment):
            return a[segment] - b[segment]
    return None


def head_to_head(driver: str, other: str, gp: dict[tuple[int, str], dict], quali: dict[tuple[int, str], dict],
                 rounds: Iterable[int]) -> dict:
    """Head to head over the given rounds where both started."""
    q = [0, 0]
    race = [0, 0]
    finish_ahead = [0, 0]
    shared = 0
    gaps = []
    for round_ in rounds:
        a, b = gp.get((round_, driver)), gp.get((round_, other))
        if not a or not b or not started(a) or not started(b):
            continue
        shared += 1
        qa, qb = quali.get((round_, driver)), quali.get((round_, other))
        if qa and qb and qa["pos"] and qb["pos"]:
            q[0 if qa["pos"] < qb["pos"] else 1] += 1
            gap = quali_gap_ms(qa, qb)
            if gap is not None:
                gaps.append(gap)
        if classified(a) and classified(b):
            race[0 if a["finish"] < b["finish"] else 1] += 1
        finish_ahead[0 if a["finish"] < b["finish"] else 1] += 1
    return {
        "shared": shared,
        "quali": q,
        "race_both_classified": race,
        "finished_ahead": finish_ahead,
        "median_quali_gap_ms": statistics.median(gaps) if gaps else None,
    }


def laps_ahead(driver: str, other: str, laps: list[dict]) -> list[int]:
    pos = {(l["round"], l["lap"], l["driver"]): l["pos"] for l in laps if l["pos"]}
    ahead = [0, 0]
    for (round_, lap, d), p in pos.items():
        if d != driver:
            continue
        q = pos.get((round_, lap, other))
        if q:
            ahead[0 if p < q else 1] += 1
    return ahead


# ---------------------------------------------------------------- model

GP_POINTS = 101.0  # 25+18+15+12+10+8+6+4+2+1


def coherent(version: dict, tolerance: float = 3.0) -> bool:
    """A forecast whose expected points share out the 101 Grand Prix points and whose win chances sum to 1."""
    return (abs(version["expected_sum"] - GP_POINTS) <= tolerance
            and abs(version["win_sum"] - 1.0) <= 0.02 and abs(version["podium_sum"] - 3.0) <= 0.5)


def forecast_policy(versions: list[dict], race_start) -> dict | None:
    """
    Pick one coherent forecast per round (spec §8):
    1. a forecast made before lights out (live): production first, then latest;
    2. otherwise a prod_backfill replay made under the as-of boundary;
    3. otherwise the walk-forward hidden-actuals research replay;
    4. otherwise the round's only early-season forecast.
    Never versions whose name says they used actuals as form inputs.
    `published` is true only when the pick is what the site showed at lights out
    (the site prefers prod_ versions, then the latest), which is what lets the
    copy say "We gave you…".
    """
    def site_order(v):
        return (not v["version"].startswith("prod_"), -v["last_before_start"].timestamp())

    live = sorted((v for v in versions if v["first_predicted_at"] < race_start), key=site_order)
    shown = live[0]["version"] if live else None
    usable = [v for v in live if coherent(v)]
    if usable:
        return {**usable[0], "live": True, "published": usable[0]["version"] == shown}
    for prefix in ("prod_backfill_", "v4_walkforward_hidden_actuals"):
        match = sorted((v for v in versions if v["version"].startswith(prefix) and coherent(v)),
                       key=lambda v: v["version"], reverse=True)
        if match:
            return {**match[0], "live": False, "published": False}
    early = [v for v in versions if "actuals" not in v["version"] and coherent(v)]
    return {**early[0], "live": False, "published": False} if len(early) == 1 else None


GRID_TOLERANCE = 2


def grid_matched(model_grid: int | None, grid: int | None, tolerance: int = GRID_TOLERANCE) -> bool:
    """Did the forecast assume (roughly) the grid the driver really started from?

    Someone else's penalty shuffles a driver one or two places, so allow a small gap;
    a driver's own penalty, a pit-lane start or a pre-qualifying guess is a different race.
    """
    if not model_grid or not grid:
        return False
    return abs(model_grid - grid) <= tolerance


def fair_forecast(live: bool, model_grid: int | None, grid: int | None) -> bool:
    """Can we hold the model to this result?

    A forecast recorded before the race always counts: it is what we actually said.
    A later replay counts only if it knew the real grid; one that missed a grid penalty
    (Monza 2026: assumed 7th, started 19th) was answering a different race.
    """
    return bool(live) or grid_matched(model_grid, grid)


def biggest_beat(rows: list[dict]) -> dict | None:
    """The achieved outcome the model rated least likely (wins, then podiums), from fair forecasts only."""
    best = None
    for r in rows:
        if not r.get("finish") or not r.get("classified") or r.get("fair") is False:
            continue
        if r["finish"] == 1 and r.get("win") is not None:
            candidate = {"round": r["round"], "outcome": "win", "probability": r["win"]}
        elif r["finish"] <= 3 and r.get("podium") is not None:
            candidate = {"round": r["round"], "outcome": "podium", "probability": r["podium"]}
        else:
            continue
        if best is None or candidate["probability"] < best["probability"]:
            best = candidate
    return best


# ---------------------------------------------------------------- ranking

def rank(values: dict[str, float | None], higher_is_better: bool) -> dict[str, int]:
    """Competition ranking (1, 2, 2, 4). Missing values are unranked."""
    present = {d: v for d, v in values.items() if v is not None and not (isinstance(v, float) and math.isnan(v))}
    ordered = sorted(present.values(), reverse=higher_is_better)
    return {d: ordered.index(v) + 1 for d, v in present.items()}


def percentile(values: dict[str, float | None], higher_is_better: bool) -> dict[str, float]:
    ranks = rank(values, higher_is_better)
    n = len(ranks)
    return {d: 1.0 if n == 1 else 1 - (r - 1) / (n - 1) for d, r in ranks.items()}


def _group(rows: list[dict], key: str) -> dict[Any, list[dict]]:
    out: dict[Any, list[dict]] = defaultdict(list)
    for row in rows:
        out[row[key]].append(row)
    return out


def group_by(rows: list[dict], key: str | Callable[[dict], Any]) -> dict[Any, list[dict]]:
    out: dict[Any, list[dict]] = defaultdict(list)
    for row in rows:
        out[key(row) if callable(key) else row[key]].append(row)
    return out


def classified_gain_series(results: list[dict], quali: dict[tuple[int, str], dict]) -> dict[str, list[dict]]:
    """
    Per driver, per Grand Prix: qualifying rank minus finishing rank, both
    counted only among the cars that were classified. Positive = finished
    higher than they qualified relative to the cars that also finished.
    """
    gains: dict[str, list[dict]] = defaultdict(list)
    for round_, rows in group_by([r for r in results if r["kind"] == "R" and classified(r)], "round").items():
        rows = [r for r in rows if (round_, r["driver"]) in quali and quali[(round_, r["driver"])]["pos"]]
        by_quali = sorted(rows, key=lambda r: quali[(round_, r["driver"])]["pos"])
        q_rank = {r["driver"]: i + 1 for i, r in enumerate(by_quali)}
        for i, r in enumerate(sorted(rows, key=lambda r: r["finish"])):
            gains[r["driver"]].append({"round": round_, "quali_rank": q_rank[r["driver"]], "finish_rank": i + 1, "gain": q_rank[r["driver"]] - (i + 1)})
    return gains


def classified_rank_gains(results: list[dict], quali: dict[tuple[int, str], dict]) -> dict[str, list[int]]:
    """Same classified-car definition used by every Sunday Merchant surface."""
    return {driver: [g["gain"] for g in rows] for driver, rows in classified_gain_series(results, quali).items()}
