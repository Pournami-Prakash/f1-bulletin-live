"""Official classification fallback; no synthetic times, grid slots, or telemetry."""
import os
import re
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values
from official_results import fetch, result_urls, SLUGS, TEAM_ALIASES, classification
from openf1_weekend import session_id


def driver_code(value):
    match = re.search(r'([A-Z]{3})$', value)
    if not match:
        raise RuntimeError(f'Invalid official driver: {value}')
    return match[1]


# Official tables write these in a time column when a driver set no time in that part.
NO_TIME = {'', '-', 'DNF', 'DNS', 'DSQ', 'DQ', 'NC'}


def milliseconds(value):
    if not value or value.strip().upper() in NO_TIME:
        return None
    match = re.fullmatch(r'(\d+):(\d{2})\.(\d{3})', value)
    if not match:
        raise RuntimeError(f'Invalid official qualifying time: {value}')
    minutes, seconds, fraction = map(int, match.groups())
    return (minutes * 60 + seconds) * 1000 + fraction


def parse_qualifying(qualifying, grid, expected):
    positions = {driver_code(r[2]): int(r[0]) for r in grid if len(r) == 5 and r[0].isdigit()}
    data = [r for r in qualifying if len(r) == 8 and (r[0].isdigit() or r[0] in {'NC', 'DQ', 'DSQ'})]
    codes = [driver_code(r[2]) for r in data]
    if len(codes) != expected or len(set(codes)) != expected or set(codes) != set(positions):
        raise RuntimeError('Official qualifying and starting-grid rosters incomplete or inconsistent')
    if sorted(positions.values()) != list(range(1, expected+1)):
        raise RuntimeError('Official starting grid is incomplete; refusing to invent positions')
    pole_rows = [r for r in data if r[0] == '1']
    if len(pole_rows) != 1:
        raise RuntimeError('Official qualifying pole is unavailable')
    pole = next((milliseconds(t) for t in reversed(pole_rows[0][4:7]) if milliseconds(t) is not None), None)
    if pole is None:
        raise RuntimeError('Official pole time unavailable')
    rows = []
    for row in data:
        code = driver_code(row[2])
        times = [milliseconds(t) for t in row[4:7]]
        best = next((t for t in reversed(times) if t is not None), None)
        rows.append((code, *times, best, best-pole if best is not None else None, positions[code], None))
    return rows


def context(season, number):
    with psycopg2.connect(os.environ['NEON_DATABASE_URL'], connect_timeout=30) as connection:
        with connection.cursor() as cursor:
            cursor.execute('SELECT race_name,city,quali_date,race_start_utc FROM race_calendar WHERE season=%s AND round=%s', (season,number))
            calendar = cursor.fetchone()
    if not calendar or not calendar[2] or not calendar[3]:
        raise RuntimeError('Official fallback requires a complete calendar')
    slug = SLUGS.get(calendar[0].removesuffix(' Grand Prix'))
    urls = result_urls(season)
    if slug not in urls:
        raise RuntimeError('Official race URL unavailable')
    return calendar, urls[slug]


def qualifying_bundle(season, number):
    calendar, url = context(season, number)
    if pd.Timestamp(calendar[2]).date() > pd.Timestamp.now(tz='UTC').date():
        raise RuntimeError('Qualifying has not occurred')
    rows = parse_qualifying(fetch(url.replace('race-result','qualifying')).rows,
                            fetch(url.replace('race-result','starting-grid')).rows,
                            22 if season == 2026 else 20)
    return calendar, rows


def load_qualifying(season, number):
    calendar, rows = qualifying_bundle(season, number)
    with psycopg2.connect(os.environ['NEON_DATABASE_URL'], connect_timeout=30) as connection:
        with connection.cursor() as cursor:
            sid = session_id(cursor,season,number,calendar[0],{'location':calendar[1], 'date_start':calendar[2]},'Q')
            cursor.execute('DELETE FROM qualifying_laps WHERE session_id=%s',(sid,))
            execute_values(cursor, '''INSERT INTO qualifying_laps (session_id,driver_code,q1_ms,q2_ms,q3_ms,
                best_ms,gap_to_pole_ms,grid_position,tyre_compound) VALUES %s''', [(sid,*r) for r in rows])
    print(f'R{number}: official qualifying and published starting grid imported ({len(rows)} drivers)', flush=True)


def load_results(season, number):
    calendar, url = context(season, number)
    if pd.Timestamp.now(tz='UTC') < pd.Timestamp(calendar[3]) + pd.Timedelta(hours=6):
        raise RuntimeError('Race not ready for classification')
    rows = classification(url)
    grid = {driver_code(r[2]): int(r[0]) for r in fetch(url.replace('race-result','starting-grid')).rows
            if len(r)==5 and r[0].isdigit()}
    details = {driver_code(r[2]): r for r in fetch(url).rows if len(r)==7 and (r[0].isdigit() or r[0] in {'NC','DQ','DSQ'})}
    expected = 22 if season == 2026 else 20
    if len(rows) != expected or len(details) != expected or {r[0] for r in rows} != set(details):
        raise RuntimeError('Official race classification incomplete')
    with psycopg2.connect(os.environ['NEON_DATABASE_URL'], connect_timeout=30) as connection:
        with connection.cursor() as cursor:
            sid = session_id(cursor,season,number,calendar[0],{'location':calendar[1], 'date_start':calendar[3]},'R')
            for code, position, points, status in rows:
                team = TEAM_ALIASES.get(details[code][3],details[code][3])
                if details[code][5]=='DNS': status='Did not start'
                cursor.execute('SELECT id FROM results WHERE session_id=%s AND driver_code=%s',(sid,code))
                existing = cursor.fetchall()
                if len(existing)>1: raise RuntimeError('Duplicate imported classification entries')
                if existing:
                    cursor.execute('UPDATE results SET team=%s,finish_position=%s,points=%s,status=%s,grid_position=COALESCE(%s,grid_position) WHERE id=%s',
                                   (team,position,points,status,grid.get(code),existing[0][0]))
                else:
                    cursor.execute('INSERT INTO results (session_id,driver_code,team,finish_position,points,status,grid_position) VALUES (%s,%s,%s,%s,%s,%s,%s)',
                                   (sid,code,team,position,points,status,grid.get(code)))
    print(f'R{number}: official race classification imported ({len(rows)} drivers); missing telemetry retained as missing',flush=True)
