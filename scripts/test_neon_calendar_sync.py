import io
import re
import unittest
from contextlib import redirect_stdout
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pandas as pd

from neon_calendar_sync import ROOT, calendar_rows, load_schedule, rows_to_publish

NEW_YEAR = datetime(2027, 1, 1, tzinfo=timezone.utc)
FIELDS = """round race_name circuit_name city country country_code flag_emoji
    fp1_date fp2_date fp3_date quali_date sprint_quali_date sprint_date race_date race_start_utc
    circuit_length_km race_laps lap_record lap_record_holder lap_record_year
    drs_zones is_sprint_weekend is_completed season""".split()


def seed_2027():
    """The 2027 rows of the SQL seed, typed as psycopg2 would return them."""
    block = (ROOT / "sql/neon_race_calendar.sql").read_text().split("-- 2027:")[1].split(") VALUES")[1]
    rows = []
    for text in re.findall(r"\((\d+,'.*?,2027)\)", block, re.S):
        values = [v.strip().strip("'") for v in text.split(",")]
        row = {k: None if v == "NULL" else v for k, v in zip(FIELDS, values, strict=True)}
        for key in FIELDS:
            if key.endswith("_date") and row[key]:
                row[key] = date.fromisoformat(row[key])
        row["race_start_utc"] = datetime.fromisoformat(row["race_start_utc"].replace("+00", "+00:00"))
        row.update(round=int(row["round"]), season=int(row["season"]),
                   is_sprint_weekend=row["is_sprint_weekend"] == "TRUE", is_completed=row["is_completed"] == "TRUE")
        rows.append(row)
    return rows


def schedule_from(rows):
    """A FastF1-shaped schedule holding the same events."""
    events = []
    for row in rows:
        sessions = ([("Practice 1", "fp1_date"), ("Sprint Qualifying", "sprint_quali_date"), ("Sprint", "sprint_date")]
                    if row["is_sprint_weekend"] else
                    [("Practice 1", "fp1_date"), ("Practice 2", "fp2_date"), ("Practice 3", "fp3_date")])
        event = {"EventName": row["race_name"], "RoundNumber": row["round"]}
        for i, (name, field) in enumerate(sessions + [("Qualifying", "quali_date"), ("Race", "race_date")], 1):
            event[f"Session{i}"] = name
            event[f"Session{i}Date"] = pd.Timestamp(row[field])
            event[f"Session{i}DateUtc"] = pd.Timestamp(row["race_start_utc"]).tz_localize(None)
        events.append(event)
    return pd.DataFrame(events)


class CalendarTests(unittest.TestCase):
    def test_metadata_follows_race_identity_after_renumbering(self):
        event = {"EventName": "Singapore Grand Prix", "RoundNumber": 17}
        for i, session in enumerate(["Practice 1", "Sprint Qualifying", "Sprint", "Qualifying", "Race"], 1):
            event[f"Session{i}"] = session
            event[f"Session{i}Date"] = pd.Timestamp("2026-10-11 20:00:00+08:00")
            event[f"Session{i}DateUtc"] = pd.Timestamp("2026-10-11 12:00:00")
        old = [{"race_name": "Singapore Grand Prix", "round": 16, "season": 2026,
                "circuit_name": "Marina Bay", "race_laps": 62}]
        row = calendar_rows(pd.DataFrame([event]), old, datetime(2026, 10, 11, 15, tzinfo=timezone.utc))[0]
        self.assertEqual(row["round"], 17)
        self.assertEqual(row["race_laps"], 62)
        self.assertTrue(row["is_sprint_weekend"])
        self.assertFalse(row["is_completed"])
        self.assertIsNone(row["fp2_date"])

    def test_unknown_race_fails_without_guessing_metadata(self):
        schedule = pd.DataFrame([{"EventName": "New Grand Prix", "RoundNumber": 1}])
        with self.assertRaisesRegex(ValueError, "events differ"):
            calendar_rows(schedule, [], datetime.now(timezone.utc))


class SeasonRolloverTests(unittest.TestCase):
    def setUp(self):
        # GitHub turns a printed "::warning::" into an annotation on the calendar run.
        self.output = self.enterContext(redirect_stdout(io.StringIO()))

    def test_2027_seed_is_a_complete_season(self):
        rows = seed_2027()
        self.assertEqual([r["round"] for r in rows], list(range(1, 25)))
        self.assertEqual(len({r["race_name"] for r in rows}), 24)
        self.assertEqual([r["race_date"] for r in rows], sorted(r["race_date"] for r in rows))
        self.assertEqual({r["city"] for r in rows if r["is_sprint_weekend"]}, {
            "Sakhir", "Melbourne", "Suzuka", "Montreal", "Monte Carlo", "Silverstone",
            "Monza", "São Paulo", "Lusail", "Abu Dhabi"})
        for r in rows:
            day = lambda n: r["race_date"] - timedelta(days=n)
            sprint = r["is_sprint_weekend"]
            with self.subTest(r["race_name"]):
                self.assertEqual(r["race_date"].strftime("%a"), "Sat" if r["city"] == "Las Vegas" else "Sun")
                self.assertEqual([r["fp1_date"], r["quali_date"]], [day(2), day(1)])
                self.assertEqual([r["fp2_date"], r["fp3_date"]], [None, None] if sprint else [day(2), day(1)])
                self.assertEqual([r["sprint_quali_date"], r["sprint_date"]], [day(2), day(1)] if sprint else [None, None])
                self.assertFalse(r["is_completed"])

    def test_2027_start_times_match_official_local_times(self):
        official = [  # Formula1.com start-time release, 9 Dec 2026: local hour at each round.
            ("Asia/Bahrain", 18), ("Asia/Riyadh", 21), ("Australia/Melbourne", 15), ("Asia/Tokyo", 15),
            ("Asia/Shanghai", 15), ("America/New_York", 16), ("America/Toronto", 15), ("Europe/Monaco", 15),
            ("Europe/Lisbon", 15), ("Europe/London", 15), ("Europe/Vienna", 15), ("Europe/Brussels", 15),
            ("Europe/Budapest", 15), ("Europe/Rome", 15), ("Europe/Madrid", 15), ("Asia/Baku", 15),
            ("Europe/Istanbul", 15), ("Asia/Singapore", 20), ("America/Chicago", 15), ("America/Mexico_City", 14),
            ("America/Sao_Paulo", 14), ("America/Los_Angeles", 20), ("Asia/Qatar", 19), ("Asia/Dubai", 17)]
        for row, (zone, hour) in zip(seed_2027(), official, strict=True):
            local = row["race_start_utc"].astimezone(ZoneInfo(zone))
            with self.subTest(row["race_name"]):
                self.assertEqual((local.date(), local.hour, local.minute), (row["race_date"], hour, 0))

    def test_new_season_publishes_seed_until_fastf1_has_it(self):
        with patch("neon_calendar_sync.fastf1.get_event_schedule",
                   side_effect=ValueError("Failed to load any schedule data.")):
            schedule = load_schedule(2027)
        self.assertIsNone(schedule)
        self.assertEqual(rows_to_publish(schedule, seed_2027(), 2027, NEW_YEAR), seed_2027())
        self.assertIn("::warning::Publishing the seeded 2027 calendar", self.output.getvalue())

    def test_schedule_without_local_dates_or_races_counts_as_unavailable(self):
        no_dates = schedule_from(seed_2027()).assign(Session5Date=pd.NaT)
        for schedule in (no_dates, no_dates.iloc[:0]):
            with patch("neon_calendar_sync.fastf1.get_event_schedule", return_value=schedule):
                self.assertIsNone(load_schedule(2027))

    def test_schedule_replaces_seed_dates_and_order_once_available(self):
        moved = seed_2027()
        for row in moved:  # A Saudi Arabia/Qatar date swap, as FastF1 would list it.
            if row["city"] in ("Jeddah", "Lusail"):
                row["round"] = {"Jeddah": 23, "Lusail": 2}[row["city"]]
        schedule = schedule_from(moved)
        with patch("neon_calendar_sync.fastf1.get_event_schedule", return_value=schedule):
            rows = rows_to_publish(load_schedule(2027), seed_2027(), 2027, NEW_YEAR)
        self.assertEqual((rows[1]["race_name"], rows[1]["race_laps"]), ("Qatar Grand Prix", "57"))
        self.assertEqual((rows[22]["race_name"], rows[22]["race_laps"]), ("Saudi Arabian Grand Prix", "50"))
        self.assertEqual({r["season"] for r in rows}, {2027})

    def test_missing_schedule_fails_once_season_is_under_way(self):
        with self.assertRaisesRegex(RuntimeError, "already under way"):
            rows_to_publish(None, seed_2027(), 2027, datetime(2027, 3, 14, 15, tzinfo=timezone.utc))

    def test_unseeded_season_fails_with_the_fix(self):
        for schedule in (None, schedule_from(seed_2027())):
            with self.assertRaisesRegex(ValueError, "No 2028 rows.*neon_race_calendar.sql"):
                rows_to_publish(schedule, [], 2028, datetime(2028, 1, 1, tzinfo=timezone.utc))


if __name__ == "__main__":
    unittest.main()
