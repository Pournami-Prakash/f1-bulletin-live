"""Season data for Fan Wrapped (docs: fan Wrapped spec §3, kept local).

Lap-level facts the Driver Wrapped payload does not carry: a top-5 replay per race,
lead changes, places gained under Safety Cars, race lengths, team standings and
race-moment candidates. Every function is pure so the fixtures in test_fan.py pin it.
"""
from collections import Counter, defaultdict

import metrics as m

POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
FORMATION_MIN = 15  # formation lap and grid, added to the winner's race time (spec §3.1)
TOP = 5


def order_by_lap(laps: list[dict]) -> dict[int, dict[int, list[str]]]:
    """Round -> lap -> drivers in running order (position 1 first)."""
    at: dict[int, dict[int, dict[int, str]]] = defaultdict(lambda: defaultdict(dict))
    for l in laps:
        if l["pos"]:
            at[l["round"]][l["lap"]][l["pos"]] = l["driver"]
    return {r: {lap: [d for _, d in sorted(pos.items())] for lap, pos in sorted(by.items())} for r, by in at.items()}


def replay(order: dict[int, list[str]], top: int = TOP) -> list[list[str]]:
    """The leading cars on each lap, lap 1 first."""
    return [order[lap][:top] for lap in sorted(order)]


def lead_changes(rows: list[list[str]]) -> list[int]:
    """Laps (1-based) on which a different car led than on the lap before."""
    return [i + 1 for i in range(1, len(rows)) if rows[i] and rows[i - 1] and rows[i][0] != rows[i - 1][0]]


def deployments(laps: set[int]) -> list[tuple[int, int]]:
    """Contiguous Safety Car / VSC lap runs as (first, last)."""
    runs, start, prev = [], None, None
    for lap in sorted(laps):
        if start is None:
            start = prev = lap
        elif lap == prev + 1:
            prev = lap
        else:
            runs.append((start, prev))
            start = prev = lap
    if start is not None:
        runs.append((start, prev))
    return runs


def safety_car_gains(orders: dict[int, dict[int, list[str]]], sc: dict[int, set[int]]) -> Counter:
    """Net places each driver gained across Safety Car deployments: the lap before vs the lap after."""
    gains: Counter = Counter()
    for round_, laps in sc.items():
        by_lap = orders.get(round_, {})
        for first, last in deployments(laps):
            before, after = by_lap.get(first - 1), by_lap.get(last + 1)
            if not before or not after:
                continue
            for driver in set(before) & set(after):
                gains[driver] += before.index(driver) - after.index(driver)
    return gains


def race_minutes(laps: list[dict], winner: str) -> int | None:
    ms = [l["ms"] for l in laps if l["driver"] == winner]
    timed = sorted(x for x in ms if x)
    if not timed:
        return None
    # An untimed lap counts at the winner's median lap, so one missing timing row cannot shorten a race.
    median = timed[len(timed) // 2]
    return round(sum(x or median for x in ms) / 60000) + FORMATION_MIN


def team_standings(results: list[dict]) -> list[dict]:
    """Constructors' order from every GP and sprint result, with the team as entered that weekend."""
    points: Counter = Counter()
    for r in results:
        points[r["team"]] += r["points"] or 0
    ranked = sorted(points.items(), key=lambda kv: (-kv[1], kv[0]))
    return [{"team": t, "points": p, "position": i + 1} for i, (t, p) in enumerate(ranked)]


def pair_laps(adjacency: dict[str, Counter]) -> dict[str, int]:
    """'AAA|BBB' (sorted) -> laps the two ran next to each other in the order."""
    out = {}
    for a, counts in adjacency.items():
        for b, n in counts.items():
            if a < b:
                out[f"{a}|{b}"] = n
    return out


def moments(races: list[dict], gp: dict[tuple[int, str], dict], rows_by_round: dict[int, list[list[str]]],
            limit: int = 24) -> list[dict]:
    """Race-moment candidates traceable in the data (spec §4). A person still approves the shortlist."""
    found = []
    for race in races:
        rnd, total = race["round"], race["laps_raced"]
        results = [r for (r_, _), r in gp.items() if r_ == rnd]
        for r in results:
            if not (r["grid"] and r["finish"] and m.classified(r)):
                continue
            climb = r["grid"] - r["finish"]
            if r["finish"] <= 3 and r["grid"] >= 8:
                found.append({"kind": "comeback", "round": rnd, "drivers": [r["driver"]], "grid": r["grid"],
                              "finish": r["finish"], "score": climb + (12 if r["finish"] == 1 else 6)})
            elif climb >= 9:
                found.append({"kind": "climb", "round": rnd, "drivers": [r["driver"]], "grid": r["grid"],
                              "finish": r["finish"], "score": climb})
        rows = rows_by_round.get(rnd, [])
        changes = lead_changes(rows)
        if changes and total and changes[-1] >= total - 5:
            lap = changes[-1]
            found.append({"kind": "late_lead", "round": rnd, "drivers": [rows[lap - 1][0], rows[lap - 2][0]], "lap": lap,
                          "laps_left": total - lap, "score": 14 + (5 - (total - lap))})
    found.sort(key=lambda x: (-x["score"], x["round"]))
    seen, out = set(), []
    for f in found:  # one moment per driver per race
        key = (f["round"], f["drivers"][0])
        if key in seen:
            continue
        seen.add(key)
        out.append({**f, "id": f"{f['kind']}-{f['round']}-{f['drivers'][0]}"})
    return out[:limit]


def build_fan(races: list[dict], results: list[dict], laps: list[dict], statuses: list[dict],
              adjacency: dict[str, Counter]) -> dict:
    orders = order_by_lap(laps)
    sc = m.safety_car_laps(statuses)
    gp = {(r["round"], r["driver"]): r for r in results if r["kind"] == "R"}
    laps_by_round = m.group_by(laps, "round")
    per_race, rows_by_round = {}, {}
    for race in races:
        rnd = race["round"]
        rows = replay(orders.get(rnd, {}))
        rows_by_round[rnd] = rows
        winner = next((d for (r, d), x in gp.items() if r == rnd and x["finish"] == 1), None)
        per_race[str(rnd)] = {
            "minutes": race_minutes(laps_by_round.get(rnd, []), winner) if winner else None,
            "replay": rows, "lead_changes": lead_changes(rows),
            "safety_car_laps": sorted(sc.get(rnd, set())),
        }
    return {
        "races": per_race,
        "safety_car_gains": dict(safety_car_gains(orders, sc)),
        "team_standings": team_standings([r for r in results if r["round"] in {x["round"] for x in races}]),
        "pair_laps": pair_laps(adjacency),
        "moments": moments(races, gp, rows_by_round),
    }
