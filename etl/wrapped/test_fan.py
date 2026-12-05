"""Fixtures for Fan Wrapped season data. Run: python -m unittest discover -s etl/wrapped -p 'test*.py'"""
import sys
import unittest
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fan  # noqa: E402


def lap(round_, driver, n, pos, ms=90000):
    return {"round": round_, "driver": driver, "lap": n, "pos": pos, "ms": ms}


def res(round_, driver, grid, finish, points=0.0, team="T", kind="R", status="Finished"):
    return {"round": round_, "driver": driver, "grid": grid, "finish": finish, "points": points,
            "team": team, "kind": kind, "status": status}


class Replay(unittest.TestCase):
    def test_replay_keeps_the_top_cars_and_finds_lead_changes(self):
        laps = [lap(1, "A", 1, 1), lap(1, "B", 1, 2), lap(1, "A", 2, 2), lap(1, "B", 2, 1), lap(1, "B", 3, 1), lap(1, "A", 3, 2)]
        rows = fan.replay(fan.order_by_lap(laps)[1], top=1)
        self.assertEqual(rows, [["A"], ["B"], ["B"]])
        self.assertEqual(fan.lead_changes(rows), [2])

    def test_safety_car_gains_compare_the_lap_before_with_the_lap_after(self):
        # A leads into a Safety Car on laps 3-4, pits, and comes out behind B.
        laps = [lap(1, "A", 2, 1), lap(1, "B", 2, 2), lap(1, "B", 5, 1), lap(1, "A", 5, 2)]
        gains = fan.safety_car_gains(fan.order_by_lap(laps), {1: {3, 4}})
        self.assertEqual((gains["B"], gains["A"]), (1, -1))

    def test_deployments_split_separate_safety_cars(self):
        self.assertEqual(fan.deployments({3, 4, 9, 10, 11}), [(3, 4), (9, 11)])


class Season(unittest.TestCase):
    def test_race_minutes_need_every_winner_lap_timed(self):
        self.assertEqual(fan.race_minutes([lap(1, "A", 1, 1, 60000), lap(1, "A", 2, 1, 60000)], "A"), 17)
        self.assertEqual(fan.race_minutes([lap(1, "A", 1, 1, 60000), lap(1, "A", 2, 1, None)], "A"), 17)
        self.assertIsNone(fan.race_minutes([lap(1, "A", 1, 1, None)], "A"))

    def test_team_standings_follow_the_team_entered_that_weekend(self):
        results = [res(1, "LAW", 5, 1, 25, team="Racing Bulls"), res(2, "LAW", 5, 1, 25, team="Red Bull Racing"),
                   res(2, "VER", 1, 2, 18, team="Red Bull Racing"), res(2, "VER", 1, 1, 8, team="Red Bull Racing", kind="S")]
        self.assertEqual([(t["team"], t["points"]) for t in fan.team_standings(results)],
                         [("Red Bull Racing", 51), ("Racing Bulls", 25)])

    def test_pair_laps_are_counted_once(self):
        self.assertEqual(fan.pair_laps({"A": Counter({"B": 4}), "B": Counter({"A": 4})}), {"A|B": 4})


class Moments(unittest.TestCase):
    def test_comebacks_climbs_and_late_lead_changes_are_shortlisted(self):
        races = [{"round": 1, "laps_raced": 10}]
        gp = {(1, "A"): res(1, "A", 19, 1), (1, "B"): res(1, "B", 22, 12), (1, "C"): res(1, "C", 3, 4)}
        rows = {1: [["C"]] * 8 + [["A"], ["A"]]}
        kinds = {(x["kind"], x["drivers"][0]) for x in fan.moments(races, gp, rows)}
        self.assertEqual(kinds, {("comeback", "A"), ("climb", "B")})  # one moment per driver per race

    def test_a_late_lead_change_is_a_moment(self):
        gp = {(1, "A"): res(1, "A", 2, 1), (1, "C"): res(1, "C", 1, 2)}
        rows = {1: [["C"]] * 8 + [["A"], ["A"]]}
        [late] = fan.moments([{"round": 1, "laps_raced": 10}], gp, rows)
        self.assertEqual((late["kind"], late["drivers"], late["lap"], late["laps_left"]), ("late_lead", ["A", "C"], 9, 1))

    def test_retirements_are_not_moments(self):
        gp = {(1, "A"): res(1, "A", 20, 5, status="Retired")}
        self.assertEqual(fan.moments([{"round": 1, "laps_raced": 50}], gp, {}), [])


if __name__ == "__main__":
    unittest.main()
