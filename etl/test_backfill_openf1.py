from backfill_openf1_race_detail import fill_missing_laps


def lap(n, start, duration):
    return {"driver_number": 44, "lap_number": n, "date_start": start, "lap_duration": duration}


def test_missing_middle_lap_is_rebuilt_from_its_neighbours():
    rows = fill_missing_laps([
        lap(21, "2026-11-29T16:34:00.305000+00:00", 89.135),
        lap(23, "2026-11-29T16:36:57.453000+00:00", 88.815),
    ])
    rows = [r for r in rows if r["lap_number"] >= 21]
    assert [r["lap_number"] for r in rows] == [21, 22, 23]
    assert rows[1]["date_start"] == "2026-11-29T16:35:29.440000+00:00"
    assert abs(rows[1]["lap_duration"] - 88.013) < 1e-6


def test_missing_lap_one_is_added_untimed():
    rows = fill_missing_laps([lap(2, "2026-11-22T04:05:00+00:00", 95.0)])
    assert [r["lap_number"] for r in rows] == [1, 2]
    assert rows[0]["date_start"] is None and rows[0]["lap_duration"] is None


def test_complete_laps_are_unchanged():
    rows = [lap(1, "2026-01-01T00:00:00+00:00", 90.0), lap(2, "2026-01-01T00:01:30+00:00", 90.0)]
    assert fill_missing_laps(rows) == rows


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
