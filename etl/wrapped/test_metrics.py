"""Fixtures for every Wrapped formula. Run: python -m unittest discover -s etl/wrapped -p 'test*.py'"""
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import metrics as m  # noqa: E402


def res(round_, driver, finish, status="Finished", grid=None, points=0.0, kind="R", team="T"):
    return {"round": round_, "kind": kind, "driver": driver, "team": team, "grid": grid,
            "finish": finish, "points": points, "status": status}


def lap(round_, driver, n, pos, ms=90000, pit_in=False, pit_out=False):
    return {"round": round_, "driver": driver, "lap": n, "ms": ms, "pos": pos, "pit_in": pit_in, "pit_out": pit_out}


class Standings(unittest.TestCase):
    def test_points_include_sprints_and_ties_go_to_countback(self):
        results = [
            res(1, "AAA", 1, points=25), res(1, "BBB", 2, points=18),
            res(2, "AAA", 3, points=15), res(2, "BBB", 1, points=25),
            res(2, "AAA", 1, points=3, kind="S"),  # sprint points count, sprint wins don't count back
        ]
        # AAA 43, BBB 43: both have one GP win; AAA has a P3, BBB a P2 -> BBB ahead
        self.assertEqual(m.championship_order(results), [("BBB", 43.0), ("AAA", 43.0)])

    def test_on_repeat_needs_two_and_prefers_the_better_position(self):
        rows = [res(1, "A", 4), res(2, "A", 4), res(3, "A", 6), res(4, "A", 6), res(5, "A", 9, "Retired")]
        self.assertEqual(m.on_repeat(rows), {"position": 4, "times": 2})
        self.assertIsNone(m.on_repeat([res(1, "A", 4), res(2, "A", 5)]))


class Laps(unittest.TestCase):
    def test_safety_car_laps_exclude_red_flags(self):
        statuses = [{"round": 1, "start": 3, "end": 5, "type": "SC"}, {"round": 1, "start": 9, "end": 9, "type": "RED"},
                    {"round": 1, "start": 12, "end": 12, "type": "VSC_ENDING"}]
        self.assertEqual(m.safety_car_laps(statuses)[1], {3, 4, 5, 12})

    def test_lap_counters(self):
        laps = [lap(1, "A", 1, 1, 100000), lap(1, "A", 2, 1, None), lap(1, "A", 3, 2, 95000)]
        c = m.lap_counters(laps, {1: {2, 3}}, {1: 5.0})
        self.assertEqual((c["laps"], c["km"], c["laps_led"], c["time_in_p1_ms"], c["sc_laps"], c["sc_ms"]),
                         (3, 15.0, 2, 100000, 2, 95000))

    def test_lap1_gain_skips_non_starters_and_missing_laps(self):
        rows = [res(1, "A", 3, grid=8), res(2, "A", 0, "Did not start", grid=5), res(3, "A", 2, grid=4)]
        self.assertEqual(m.lap1_gains(rows, {(1, "A"): 5, (2, "A"): 1}), [3])

    def test_stint_spread_ignores_pit_and_safety_car_laps_and_the_trend(self):
        clean = [lap(1, "A", n, 5, 90000 + 100 * n) for n in range(2, 12)]  # perfect linear trend
        noise = [lap(1, "A", 12, 5, 120000, pit_in=True), lap(1, "A", 13, 5, 130000, pit_out=True)]
        sc = [lap(1, "A", 6, 5, 140000)]
        laps = [l for l in clean if l["lap"] != 6] + sc + noise
        spreads = m.stint_spreads(laps, {1: {6}})
        self.assertEqual(len(spreads), 1)
        self.assertAlmostEqual(spreads[0], 0.0, places=6)

    def test_adjacency_ignores_teammates(self):
        laps = [lap(1, "A", 1, 1), lap(1, "B", 1, 2), lap(1, "C", 1, 3)]
        teams = {(1, "A"): "X", (1, "B"): "Y", (1, "C"): "Y"}
        counts = m.adjacency_counts(laps, teams)
        self.assertEqual(counts["A"]["B"], 1)
        self.assertNotIn("C", counts["B"])


class HeadToHead(unittest.TestCase):
    def test_only_shared_starts_count_and_races_need_both_classified(self):
        gp = {(1, "A"): res(1, "A", 1), (1, "B"): res(1, "B", 2),
              (2, "A"): res(2, "A", 18, "Retired"), (2, "B"): res(2, "B", 5),
              (3, "A"): res(3, "A", 4), (3, "B"): res(3, "B", 0, "Did not start")}
        quali = {(1, "A"): {"pos": 2, "q3": 80000}, (1, "B"): {"pos": 1, "q3": 79900},
                 (2, "A"): {"pos": 3, "q3": None, "q2": 81000}, (2, "B"): {"pos": 4, "q3": None, "q2": 81200}}
        h = m.head_to_head("A", "B", gp, quali, [1, 2, 3])
        self.assertEqual(h["shared"], 2)
        self.assertEqual(h["quali"], [1, 1])
        self.assertEqual(h["race_both_classified"], [1, 0])
        self.assertEqual(h["finished_ahead"], [1, 1])
        self.assertEqual(h["median_quali_gap_ms"], (100 + -200) / 2)

    def test_quali_gap_uses_the_last_segment_both_reached(self):
        self.assertEqual(m.quali_gap_ms({"q1": 1, "q2": 90100, "q3": None}, {"q1": 2, "q2": 90000, "q3": 89000}), 100)


class Model(unittest.TestCase):
    start = datetime(2026, 6, 7, 13, tzinfo=timezone.utc)

    def version(self, name, hours_before, expected=101.0, win=1.0, podium=3.0):
        at = self.start - timedelta(hours=hours_before)
        return {"version": name, "first_predicted_at": at, "last_before_start": at,
                "expected_sum": expected, "win_sum": win, "podium_sum": podium}

    def test_live_production_forecast_is_published(self):
        pick = m.forecast_policy([self.version("prod_a", 20), self.version("v4_b", 2)], self.start)
        self.assertEqual((pick["version"], pick["live"], pick["published"]), ("prod_a", True, True))

    def test_incoherent_live_forecast_falls_back_but_is_not_called_published(self):
        pick = m.forecast_policy([self.version("prod_heads", 200, expected=83.9), self.version("v4_ridge", 10)], self.start)
        self.assertEqual((pick["version"], pick["live"], pick["published"]), ("v4_ridge", True, False))

    def test_replays_prefer_the_as_of_backfill_and_never_actuals_versions(self):
        versions = [self.version("v5_2026_form_actuals", -100), self.version("prod_backfill_v8", -500)]
        self.assertEqual(m.forecast_policy(versions, self.start)["version"], "prod_backfill_v8")
        self.assertIsNone(m.forecast_policy([self.version("v5_2026_form_actuals", -100)], self.start))

    def test_biggest_beat_is_the_least_likely_achieved_outcome(self):
        rows = [{"round": 1, "finish": 1, "classified": True, "win": 0.30, "podium": 0.7},
                {"round": 2, "finish": 3, "classified": True, "win": 0.01, "podium": 0.05},
                {"round": 3, "finish": 9, "classified": True, "win": 0.0, "podium": 0.0}]
        self.assertEqual(m.biggest_beat(rows), {"round": 2, "outcome": "podium", "probability": 0.05})

    def test_a_forecast_that_never_saw_the_real_grid_is_not_a_beat(self):
        # Monza 2026: the model assumed qualifying 7th; a penalty put Antonelli 19th. He won.
        rows = [{"round": 13, "finish": 1, "classified": True, "win": 0.025, "podium": 0.16,
                 "fair": m.fair_forecast(False, 7, 19)},
                {"round": 5, "finish": 1, "classified": True, "win": 0.30, "podium": 0.7, "fair": True}]
        self.assertEqual(m.biggest_beat(rows)["round"], 5)

    def test_a_forecast_we_published_counts_even_with_the_wrong_grid(self):
        self.assertTrue(m.fair_forecast(True, 1, 7))
        self.assertFalse(m.fair_forecast(False, 1, 7))

    def test_grid_match_allows_a_shuffle_from_someone_elses_penalty(self):
        self.assertTrue(m.grid_matched(4, 3))
        self.assertFalse(m.grid_matched(7, 19))
        self.assertFalse(m.grid_matched(None, 5))  # pre-qualifying forecast with no grid
        self.assertFalse(m.grid_matched(5, 0))     # pit-lane start


class Ranking(unittest.TestCase):
    def test_competition_ranking_with_ties_and_missing_values(self):
        self.assertEqual(m.rank({"A": 5, "B": 9, "C": 9, "D": None}, True), {"B": 1, "C": 1, "A": 3})
        self.assertEqual(m.rank({"A": 5, "B": 9}, False), {"A": 1, "B": 2})

    def test_classified_rank_gains_ignore_retirements_ahead(self):
        # Quali A1 B2 C3; A retires. Among finishers B (q1) finishes 1st, C (q2) 2nd: nobody "gained".
        results = [res(1, "A", 3, "Retired"), res(1, "B", 1), res(1, "C", 2)]
        quali = {(1, "A"): {"pos": 1}, (1, "B"): {"pos": 2}, (1, "C"): {"pos": 3}}
        self.assertEqual(dict(m.classified_rank_gains(results, quali)), {"B": [0], "C": [0]})

    def test_longest_streak(self):
        self.assertEqual(m.longest_streak([True, True, False, True, True, True, False]), 3)


if __name__ == "__main__":
    unittest.main()
