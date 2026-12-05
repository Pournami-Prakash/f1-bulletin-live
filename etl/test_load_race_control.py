from load_race_control import track_status_ranges


def msg(lap, text, second):
    return {"lap_number": lap, "message": text, "date": f"2026-06-07T14:00:{second:02d}+00:00"}


def test_chequered_flag_is_not_a_red_flag():
    assert track_status_ranges([msg(78, "CHEQUERED FLAG", 1)], 78) == []


def test_stewards_note_mentioning_red_flag_is_ignored():
    note = "FIA STEWARDS: INCIDENT INVOLVING CAR 1 NOTED - PIT EXIT DURING RED FLAG"
    assert track_status_ranges([msg(73, note, 1)], 78) == []


def test_red_flag_closes_a_running_safety_car():
    messages = [msg(3, "SAFETY CAR DEPLOYED", 1), msg(3, "RED FLAG - RACE SUSPENDED", 2)]
    assert track_status_ranges(messages, 53) == [(3, 3, "SC"), (3, 3, "RED")]


def test_vsc_upgraded_to_safety_car():
    messages = [
        msg(43, "VSC DEPLOYED", 1),
        msg(45, "SAFETY CAR DEPLOYED", 2),
        msg(51, "SAFETY CAR IN THIS LAP", 3),
    ]
    assert track_status_ranges(messages, 55) == [(43, 44, "VSC"), (45, 51, "SC")]


def test_vsc_ending_gets_its_own_lap():
    messages = [msg(31, "VSC DEPLOYED", 1), msg(32, "VSC ENDING", 2)]
    assert track_status_ranges(messages, 68) == [(31, 31, "VSC"), (32, 32, "VSC_ENDING")]


def test_redeploy_on_same_lap_is_one_period_but_next_lap_is_another():
    same_lap = [
        msg(48, "SAFETY CAR DEPLOYED", 1),
        msg(51, "SAFETY CAR IN THIS LAP", 2),
        msg(51, "SAFETY CAR DEPLOYED", 3),
        msg(52, "SAFETY CAR IN THIS LAP", 4),
    ]
    assert track_status_ranges(same_lap, 52) == [(48, 52, "SC")]

    next_lap = [
        msg(60, "SAFETY CAR DEPLOYED", 1),
        msg(65, "SAFETY CAR IN THIS LAP", 2),
        msg(66, "SAFETY CAR DEPLOYED", 3),
        msg(68, "RED FLAG - RACE SUSPENDED", 4),
    ]
    assert track_status_ranges(next_lap, 78) == [(60, 65, "SC"), (66, 68, "SC"), (68, 68, "RED")]


def test_unfinished_safety_car_runs_to_the_last_lap():
    assert track_status_ranges([msg(50, "SAFETY CAR DEPLOYED", 1)], 52) == [(50, 52, "SC")]
