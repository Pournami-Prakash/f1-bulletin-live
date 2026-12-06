# Driver Wrapped 2026 editorial review

All 22 full-story driver entries are **enabled** (`status: approved`), as requested by the owner on 6 December 2026. No further editorial approval is required. Titles and awards are editorial interpretations; their supporting claims were checked against the application’s stored results, not independently against external race reports. Supersubs retain their existing short stories.

## Source and scope

- Snapshot computed: `2026-12-05T19:16:43.541651+00:00`.
- Snapshot fingerprint: `a12d40b0eb3ee185fa8c4af1c0986cea5a8b2827d9abeb84228b3e4afd37738a`.
- Source: `wrapped_seasons.payload` and `wrapped_driver_seasons.payload` for season 2026 in the application database.
- Coverage: 22 Grands Prix, Australia through Qatar. Abu Dhabi is absent; this is not final-season sign-off.
- Stored checks report `jolpica: ok`, no classification mismatches and no pending comparison rounds. That is an upstream check, not an independent editorial verification.
- Opening-lap and grid-to-finish gains mean positions gained, not counted overtakes. Attrition and other circumstances can contribute.
- Qualifying head-to-heads use comparable sessions. Both-classified race comparisons exclude races where either driver was not classified.
- Bearman’s ranked qualifying percentage pools several teammates; his written 13–4 claim refers specifically to Ocon. Lindblad’s pooled qualifying-gap ranking was not used.
- The snapshot contains timing warnings for duplicate lap/position pairs. This editorial avoid lap-by-lap dominance and stint-consistency claims.
- A calendar inconsistency remains upstream: round 16 is named Bahrain but has Sepang/Malaysia venue metadata. No entry uses that round’s name or venue.
- Antonelli’s old Monza 2% claim and obsolete model surplus were removed. This editorial make no forecast or retirement-cause claims.

## Display and maintenance

The titles, supporting lines and awards now appear on ordinary driver pages alongside the existing data chapters. The links below also work as previews. The selected `number_one` is an existing metric key; the renderer only gives it a ranked chapter when it is in the top three. No lower-ranked result is presented as a #1.

When Abu Dhabi is added, refresh the snapshot and update every affected total, streak and ranking. Historical race results also require rechecking if classifications change. This is ongoing data maintenance, not an approval requirement.

## Andrea Kimi Antonelli (ANT)

[Preview](http://127.0.0.1:3100/wrapped/antonelli?preview=1)

**Title:** Never count him out

Ten Grand Prix wins, including Monza from 19th on the grid.

**Award:** The grid is only the opening scene

35 Grand Prix points came from starts outside the top ten, more than any other driver.

**Selected metric:** `points_from_outside_top10` = 35 points; rank 1, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `summary.wins` = `10`
- `shape.13.grid` = `19`
- `shape.13.finish` = `1`
- `number_one.points_from_outside_top10.value` = `35`
- `number_one.points_from_outside_top10.rank` = `1`
- `number_one.points_from_outside_top10.tied` = `false`

## Max Verstappen (VER)

[Preview](http://127.0.0.1:3100/wrapped/max_verstappen?preview=1)

**Title:** Sunday had other plans

From 21st to second in São Paulo. Nineteen places between the grid and the podium.

**Award:** Back-row booking, podium delivery

That São Paulo climb was the biggest grid-to-finish recovery on the grid.

**Selected metric:** `best_recovery` = 19 places; rank 1, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.20.grid` = `21`
- `shape.20.finish` = `2`
- `number_one.best_recovery.value` = `19`
- `number_one.best_recovery.rank` = `1`
- `number_one.best_recovery.tied` = `false`

## George Russell (RUS)

[Preview](http://127.0.0.1:3100/wrapped/russell?preview=1)

**Title:** The sprint specialist

Three sprint wins and 34 sprint points, joint-most on the grid.

**Award:** Pole, then the whole thing

All three Grand Prix wins came from pole: Australia, Austria and Azerbaijan.

**Selected metric:** `sprint_points` = 34 points; rank 1 (tied), sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `summary.sprint_wins` = `3`
- `summary.sprint_points` = `34`
- `number_one.sprint_points.rank` = `1`
- `number_one.sprint_points.tied` = `true`
- `summary.wins` = `3`
- `shape.1.grid` = `1`
- `shape.1.finish` = `1`
- `shape.8.grid` = `1`
- `shape.8.finish` = `1`
- `shape.15.grid` = `1`
- `shape.15.finish` = `1`

## Lewis Hamilton (HAM)

[Preview](http://127.0.0.1:3100/wrapped/hamilton?preview=1)

**Title:** Every classified finish paid

All 21 classified Grand Prix results brought points, including a win in Barcelona.

**Award:** Points card, always stamped

A run of 13 consecutive points finishes matched the longest on the grid.

**Selected metric:** `longest_points_streak` = 13 races; rank 1 (tied), sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `summary.classified` = `21`
- `shape.7.finish` = `1`
- `number_one.longest_points_streak.value` = `13`
- `number_one.longest_points_streak.rank` = `1`
- `number_one.longest_points_streak.tied` = `true`
- Every `shape` entry with `status` Finished or Lapped has positive points (21 results).

## Lando Norris (NOR)

[Preview](http://127.0.0.1:3100/wrapped/norris?preview=1)

**Title:** Q3 had a standing reservation

Every Grand Prix qualifying session ended in Q3. Four ended on pole.

**Award:** Summer double feature

Hungary and Zandvoort brought back-to-back Grand Prix wins, both from pole.

**Selected metric:** `q3_rate` = 100 % of sessions; rank 1 (tied), sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `number_one.q3_rate.value` = `100`
- `summary.poles` = `4`
- `shape.11.grid` = `1`
- `shape.11.finish` = `1`
- `shape.12.grid` = `1`
- `shape.12.finish` = `1`

## Charles Leclerc (LEC)

[Preview](http://127.0.0.1:3100/wrapped/leclerc?preview=1)

**Title:** Silverstone was his Sunday

Second on the grid. First at the flag. The British Grand Prix was the win.

**Award:** The short-format collector

34 sprint points matched the biggest sprint haul on the grid.

**Selected metric:** `sprint_points` = 34 points; rank 1 (tied), sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.9.grid` = `2`
- `shape.9.finish` = `1`
- `summary.wins` = `1`
- `summary.sprint_points` = `34`
- `number_one.sprint_points.rank` = `1`
- `number_one.sprint_points.tied` = `true`

## Oscar Piastri (PIA)

[Preview](http://127.0.0.1:3100/wrapped/piastri?preview=1)

**Title:** The podium took the scenic route

Four podiums, including third in Las Vegas from 17th on the grid.

**Award:** Fourteen places, one trophy

Las Vegas turned a P17 start into a P3 finish, his biggest recovery of the year.

**Selected metric:** `best_recovery` = 14 places; rank 5, sample 20.

Checked payload values (list items are identified by round, teammate or metric):

- `summary.podiums` = `4`
- `shape.21.grid` = `17`
- `shape.21.finish` = `3`
- `number_one.best_recovery.value` = `14`

## Isack Hadjar (HAD)

[Preview](http://127.0.0.1:3100/wrapped/hadjar?preview=1)

**Title:** Thirteen Sundays in the points

Thirteen consecutive points finishes matched the longest run on the grid.

**Award:** Three cities, same step

Third place in Monaco, Baku and São Paulo: three podiums, all on the same step.

**Selected metric:** `longest_points_streak` = 13 races; rank 1 (tied), sample 19.

Checked payload values (list items are identified by round, teammate or metric):

- `number_one.longest_points_streak.value` = `13`
- `number_one.longest_points_streak.rank` = `1`
- `number_one.longest_points_streak.tied` = `true`
- `summary.podiums` = `3`
- `shape.6.finish` = `3`
- `shape.15.finish` = `3`
- `shape.20.finish` = `3`

## Liam Lawson (LAW)

[Preview](http://127.0.0.1:3100/wrapped/lawson?preview=1)

**Title:** The longest run to the flag

An 18-race classified streak was the longest on the grid.

**Award:** The second-half-of-the-grid dividend

30 Grand Prix points came after starting outside the top ten, joint-second on the grid.

**Selected metric:** `longest_classified_streak` = 18 races; rank 1, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `number_one.longest_classified_streak.value` = `18`
- `number_one.longest_classified_streak.rank` = `1`
- `number_one.longest_classified_streak.tied` = `false`
- `number_one.points_from_outside_top10.value` = `30`
- `number_one.points_from_outside_top10.rank` = `2`
- `number_one.points_from_outside_top10.tied` = `true`

## Pierre Gasly (GAS)

[Preview](http://127.0.0.1:3100/wrapped/gasly?preview=1)

**Title:** Saturday made the case

A 17–5 qualifying head-to-head against Colapinto, plus a pole position.

**Award:** Vegas paid ten

Eighth on the Las Vegas grid became fifth at the flag and ten Grand Prix points.

**Selected metric:** `garage_quali_pct` = 77.3 % of shared sessions; rank 2, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `garage.COL.quali` = `[17, 5]`
- `summary.poles` = `1`
- `shape.21.grid` = `8`
- `shape.21.finish` = `5`
- `shape.21.points` = `10`

## Arvid Lindblad (LIN)

[Preview](http://127.0.0.1:3100/wrapped/arvid_lindblad?preview=1)

**Title:** Monaco left an opening

Fifteenth on the grid became sixth in Monaco, his best Grand Prix result.

**Award:** Points from the other side of tenth

17 Grand Prix points came from starts outside the top ten.

**Selected metric:** `points_from_outside_top10` = 17 points; rank 4, sample 21.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.6.grid` = `15`
- `shape.6.finish` = `6`
- `number_one.points_from_outside_top10.value` = `17`
- Best classified result independently checked as the minimum finish across Finished/Lapped entries.

## Franco Colapinto (COL)

[Preview](http://127.0.0.1:3100/wrapped/colapinto?preview=1)

**Title:** Sixth looked good twice

Canada and Las Vegas both ended in sixth, worth eight points apiece.

**Award:** The opening-lap advance

An average gain of 1.2 places on lap one ranked fourth on the grid.

**Selected metric:** `lap1_gain` = 1.1818181818181819 places per start; rank 4, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.5.finish` = `6`
- `shape.21.finish` = `6`
- `shape.5.points` = `8`
- `shape.21.points` = `8`
- `number_one.lap1_gain.value` = `1.1818181818181819`
- `number_one.lap1_gain.rank` = `4`

## Oliver Bearman (BEA)

[Preview](http://127.0.0.1:3100/wrapped/bearman?preview=1)

**Title:** Ten points, made in Shanghai

Tenth to fifth in Shanghai brought ten points in a single Grand Prix.

**Award:** A Saturday edge in the garage

He led Ocon 13–4 in their comparable qualifying sessions.

**Selected metric:** `garage_quali_pct` = 76.2 % of shared sessions; rank 3, sample 21.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.2.grid` = `10`
- `shape.2.finish` = `5`
- `shape.2.points` = `10`
- `garage.OCO.quali` = `[13, 4]`

## Gabriel Bortoleto (BOR)

[Preview](http://127.0.0.1:3100/wrapped/bortoleto?preview=1)

**Title:** Eighth, on repeat

Silverstone, Spa and Mexico City all ended in eighth: four points each time.

**Award:** The fifteen-race thread

A run of 15 consecutive classified results put him joint-third for the longest streak.

**Selected metric:** `longest_classified_streak` = 15 races; rank 3 (tied), sample 21.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.9.finish` = `8`
- `shape.10.finish` = `8`
- `shape.19.finish` = `8`
- `shape.9.points` = `4`
- `shape.10.points` = `4`
- `shape.19.points` = `4`
- `number_one.longest_classified_streak.value` = `15`
- `number_one.longest_classified_streak.rank` = `3`
- `number_one.longest_classified_streak.tied` = `true`

## Nico Hülkenberg (HUL)

[Preview](http://127.0.0.1:3100/wrapped/hulkenberg?preview=1)

**Title:** The long way to eighth

From 13th to eighth at Zandvoort, then another eighth in Singapore.

**Award:** The garage Sunday edge

He finished ahead of Bortoleto in ten of the 16 Grands Prix where both were classified.

**Selected metric:** `garage_race_pct` = 62.5 % of races both classified; rank 7, sample 16.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.12.grid` = `13`
- `shape.12.finish` = `8`
- `shape.17.finish` = `8`
- `garage.BOR.race_both_classified` = `[10, 6]`

## Carlos Sainz (SAI)

[Preview](http://127.0.0.1:3100/wrapped/sainz?preview=1)

**Title:** Lights out. Places up.

An average gain of 1.9 places on the opening lap led the grid.

**Award:** Twelve places to make it count

Las Vegas became a points finish from 20th on the grid: eighth place and four points.

**Selected metric:** `lap1_gain` = 1.8636363636363635 places per start; rank 1, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `number_one.lap1_gain.value` = `1.8636363636363635`
- `number_one.lap1_gain.rank` = `1`
- `number_one.lap1_gain.tied` = `false`
- `shape.21.grid` = `20`
- `shape.21.finish` = `8`
- `shape.21.points` = `4`

## Esteban Ocon (OCO)

[Preview](http://127.0.0.1:3100/wrapped/ocon?preview=1)

**Title:** Baku made room for points

Thirteenth to eighth in Azerbaijan brought four of his seven Grand Prix points.

**Award:** Quick off the mark

An average gain of 1.7 places on lap one ranked second on the grid.

**Selected metric:** `lap1_gain` = 1.7222222222222223 places per start; rank 2, sample 18.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.15.grid` = `13`
- `shape.15.finish` = `8`
- `shape.15.points` = `4`
- `summary.gp_points` = `7`
- `number_one.lap1_gain.value` = `1.7222222222222223`
- `number_one.lap1_gain.rank` = `2`

## Fernando Alonso (ALO)

[Preview](http://127.0.0.1:3100/wrapped/alonso?preview=1)

**Title:** The garage had a benchmark

A 19–2 qualifying head-to-head against Stroll, winning 90.5% of comparable sessions.

**Award:** Nine places into the points

Zandvoort turned an 18th-place start into ninth and two Grand Prix points.

**Selected metric:** `garage_quali_pct` = 90.5 % of shared sessions; rank 1, sample 21.

Checked payload values (list items are identified by round, teammate or metric):

- `garage.STR.quali` = `[19, 2]`
- `number_one.garage_quali_pct.value` = `90.5`
- `shape.12.grid` = `18`
- `shape.12.finish` = `9`
- `shape.12.points` = `2`

## Alexander Albon (ALB)

[Preview](http://127.0.0.1:3100/wrapped/albon?preview=1)

**Title:** Monaco made the difference

Eighth in Monaco supplied four of his five Grand Prix points.

**Award:** Miami kept one for the tally

Fifteenth to tenth in Miami earned the other Grand Prix point.

**Selected metric:** `lap1_gain` = 1.15 places per start; rank 5, sample 20.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.6.finish` = `8`
- `shape.6.points` = `4`
- `summary.gp_points` = `5`
- `shape.4.grid` = `15`
- `shape.4.finish` = `10`
- `shape.4.points` = `1`

## Lance Stroll (STR)

[Preview](http://127.0.0.1:3100/wrapped/stroll?preview=1)

**Title:** A climb without the points

Hungary brought a seven-place recovery, from 20th to 13th.

**Award:** Two places from the points

His best classified Grand Prix result was 12th, two places outside the points.

**Selected metric:** `best_recovery` = 7 places; rank 15 (tied), sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.11.grid` = `20`
- `shape.11.finish` = `13`
- `number_one.best_recovery.value` = `7`
- `shape.16.finish` = `12`
- `summary.points` = `0`
- Best classified result also checked across Finished/Lapped entries. The award acknowledges a result outside the points; the wording acknowledges the result without implying a points finish.

## Valtteri Bottas (BOT)

[Preview](http://127.0.0.1:3100/wrapped/bottas?preview=1)

**Title:** Shanghai brought his best

From 19th to 13th in Shanghai: his best Grand Prix result.

**Award:** Another five places in Canada

A 21st-place start became 16th in Canada, a five-place grid-to-finish gain.

**Selected metric:** `best_recovery` = 6 places; rank 19 (tied), sample 21.

Checked payload values (list items are identified by round, teammate or metric):

- `shape.2.grid` = `19`
- `shape.2.finish` = `13`
- `number_one.best_recovery.value` = `6`
- `shape.5.grid` = `21`
- `shape.5.finish` = `16`
- Best classified result independently checked as the minimum finish across Finished/Lapped entries.
- No model-based ranking is selected to manufacture a stronger highlight. The wording acknowledges the result without implying a points finish.

## Sergio Pérez (PER)

[Preview](http://127.0.0.1:3100/wrapped/perez?preview=1)

**Title:** Forward before lap two

An average gain of 1.3 places on the opening lap ranked third on the grid.

**Award:** The classified garage duel

He finished ahead of Bottas in six of the seven Grands Prix where both were classified.

**Selected metric:** `lap1_gain` = 1.3181818181818181 places per start; rank 3, sample 22.

Checked payload values (list items are identified by round, teammate or metric):

- `number_one.lap1_gain.value` = `1.3181818181818181`
- `number_one.lap1_gain.rank` = `3`
- `garage.BOT.race_both_classified` = `[6, 1]`

## Validation

- Coverage, uniqueness, supported metric keys and 123 exact payload assertions passed when preparing the editorial.
- Additional checks confirm Hamilton’s points in every classified result and Lindblad/Stroll/Bottas best classified finishes.
- All 22 preview card sets build with the expected titles, supporting lines and awards; the existing approval gate now returns editorial for all 22 ordinary driver pages.
- Existing checks passed: 101 unit tests, TypeScript type-check, ESLint and `git diff --check`.
- Visual browser verification was blocked when the browser URL policy refused access to the existing driver tab. Preview appearance has not been visually verified.

## Title rationale

Each title describes a result-backed season theme or a named standout race. It is not a claim about the driver’s personality or an invented nickname. The supporting line appears with the title so its basis is visible. Russell’s title refers to three sprint wins; Leclerc’s to his Silverstone win; Hadjar’s to his 13-race points streak; Lawson’s to the longest classified streak; Bearman’s to ten points in Shanghai; and Bottas’s to his best classified finish in Shanghai.
