-- Neon-owned calendar. Snowflake code and schema are deliberately independent.
-- Requires the existing public.race_calendar app table.
CREATE TABLE IF NOT EXISTS public.race_calendar_neon
  (LIKE public.race_calendar INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
CREATE UNIQUE INDEX IF NOT EXISTS race_calendar_neon_season_round
  ON public.race_calendar_neon (season, round);

-- Bootstrap only: subsequent refreshes preserve newer Neon-owned values.
INSERT INTO public.race_calendar_neon (
round,race_name,circuit_name,city,country,country_code,flag_emoji,
  fp1_date,fp2_date,fp3_date,quali_date,sprint_quali_date,sprint_date,race_date,race_start_utc,
  circuit_length_km,race_laps,lap_record,lap_record_holder,lap_record_year,
  drs_zones,is_sprint_weekend,is_completed,season
) VALUES
-- R1: Australia  Mar 6-8  (race Sun Mar 8)
  (1,'Australian Grand Prix','Albert Park Circuit','Melbourne','Australia','AU','🇦🇺',
   '2026-03-06'::DATE,'2026-03-06'::DATE,'2026-03-07'::DATE,'2026-03-07'::DATE,NULL,NULL,'2026-03-08'::DATE,
   '2026-03-08 05:00:00 +00:00'::TIMESTAMPTZ,5.278,58,'1:20.235','Leclerc',2022,4,FALSE,TRUE,2026),

  -- R2: China  Mar 13-15  (race Sun Mar 15)  SPRINT
  (2,'Chinese Grand Prix','Shanghai International Circuit','Shanghai','China','CN','🇨🇳',
   '2026-03-13'::DATE,NULL,NULL,'2026-03-14'::DATE,'2026-03-13'::DATE,'2026-03-14'::DATE,'2026-03-15'::DATE,
   '2026-03-15 07:00:00 +00:00'::TIMESTAMPTZ,5.451,56,'1:24.108','Leclerc',2024,2,TRUE,TRUE,2026),

  -- R3: Japan  Mar 27-29  (race Sun Mar 29)
  (3,'Japanese Grand Prix','Suzuka International Racing Course','Suzuka','Japan','JP','🇯🇵',
   '2026-03-27'::DATE,'2026-03-27'::DATE,'2026-03-28'::DATE,'2026-03-28'::DATE,NULL,NULL,'2026-03-29'::DATE,
   '2026-03-29 05:00:00 +00:00'::TIMESTAMPTZ,5.807,53,'1:30.983','Verstappen',2023,2,FALSE,FALSE,2026),

  -- R4: Miami  May 1-3  (race Sun May 3)  SPRINT
  (4,'Miami Grand Prix','Miami International Autodrome','Miami','United States','US','🇺🇸',
   '2026-05-01'::DATE,NULL,NULL,'2026-05-02'::DATE,'2026-05-01'::DATE,'2026-05-02'::DATE,'2026-05-03'::DATE,
   '2026-05-03 17:00:00 +00:00'::TIMESTAMPTZ,5.412,57,'1:29.708','Verstappen',2023,3,TRUE,FALSE,2026),

  -- R5: Canada  May 22-24  (race Sun May 24)  SPRINT
  -- race 20:00 UTC = 16:00 EDT (confirmed F1.com article)
  (5,'Canadian Grand Prix','Circuit Gilles Villeneuve','Montreal','Canada','CA','🇨🇦',
   '2026-05-22'::DATE,NULL,NULL,'2026-05-23'::DATE,'2026-05-22'::DATE,'2026-05-23'::DATE,'2026-05-24'::DATE,
   '2026-05-24 20:00:00 +00:00'::TIMESTAMPTZ,4.361,70,'1:13.078','Bottas',2019,2,TRUE,FALSE,2026),

  -- R6: Monaco  Jun 5-7  (race Sun Jun 7)
  (6,'Monaco Grand Prix','Circuit de Monaco','Monte Carlo','Monaco','MC','🇲🇨',
   '2026-06-05'::DATE,'2026-06-05'::DATE,'2026-06-06'::DATE,'2026-06-06'::DATE,NULL,NULL,'2026-06-07'::DATE,
   '2026-06-07 13:00:00 +00:00'::TIMESTAMPTZ,3.337,78,'1:12.909','Leclerc',2024,0,FALSE,FALSE,2026),

  -- R7: Barcelona-Catalunya  Jun 12-14  (race Sun Jun 14)
  (7,'Barcelona-Catalunya Grand Prix','Circuit de Barcelona-Catalunya','Barcelona','Spain','ES','🇪🇸',
   '2026-06-12'::DATE,'2026-06-12'::DATE,'2026-06-13'::DATE,'2026-06-13'::DATE,NULL,NULL,'2026-06-14'::DATE,
   '2026-06-14 13:00:00 +00:00'::TIMESTAMPTZ,4.657,66,'1:16.330','Verstappen',2023,2,FALSE,FALSE,2026),

  -- R8: Austria  Jun 26-28  (race Sun Jun 28)
  (8,'Austrian Grand Prix','Red Bull Ring','Spielberg','Austria','AT','🇦🇹',
   '2026-06-26'::DATE,'2026-06-26'::DATE,'2026-06-27'::DATE,'2026-06-27'::DATE,NULL,NULL,'2026-06-28'::DATE,
   '2026-06-28 13:00:00 +00:00'::TIMESTAMPTZ,4.318,71,'1:05.619','Leclerc',2020,3,FALSE,FALSE,2026),

  -- R9: Great Britain  Jul 3-5  (race Sun Jul 5)  SPRINT
  (9,'British Grand Prix','Silverstone Circuit','Silverstone','United Kingdom','GB','🇬🇧',
   '2026-07-03'::DATE,NULL,NULL,'2026-07-04'::DATE,'2026-07-03'::DATE,'2026-07-04'::DATE,'2026-07-05'::DATE,
   '2026-07-05 14:00:00 +00:00'::TIMESTAMPTZ,5.891,52,'1:27.097','Hamilton',2020,2,TRUE,FALSE,2026),

  -- R10: Belgium  Jul 17-19  (race Sun Jul 19)
  (10,'Belgian Grand Prix','Circuit de Spa-Francorchamps','Spa','Belgium','BE','🇧🇪',
   '2026-07-17'::DATE,'2026-07-17'::DATE,'2026-07-18'::DATE,'2026-07-18'::DATE,NULL,NULL,'2026-07-19'::DATE,
   '2026-07-19 13:00:00 +00:00'::TIMESTAMPTZ,7.004,44,'1:46.286','Bottas',2018,2,FALSE,FALSE,2026),

  -- R11: Hungary  Jul 24-26  (race Sun Jul 26)
  (11,'Hungarian Grand Prix','Hungaroring','Budapest','Hungary','HU','🇭🇺',
   '2026-07-24'::DATE,'2026-07-24'::DATE,'2026-07-25'::DATE,'2026-07-25'::DATE,NULL,NULL,'2026-07-26'::DATE,
   '2026-07-26 13:00:00 +00:00'::TIMESTAMPTZ,4.381,70,'1:16.627','Hamilton',2020,1,FALSE,FALSE,2026),

  -- R12: Netherlands  Aug 21-23  (race Sun Aug 23)  SPRINT — final Dutch GP
  (12,'Dutch Grand Prix','Circuit Zandvoort','Zandvoort','Netherlands','NL','🇳🇱',
   '2026-08-21'::DATE,NULL,NULL,'2026-08-22'::DATE,'2026-08-21'::DATE,'2026-08-22'::DATE,'2026-08-23'::DATE,
   '2026-08-23 13:00:00 +00:00'::TIMESTAMPTZ,4.259,72,'1:11.097','Verstappen',2021,2,TRUE,FALSE,2026),

  -- R13: Italy (Monza)  Sep 4-6  (race Sun Sep 6)
  (13,'Italian Grand Prix','Autodromo Nazionale Monza','Monza','Italy','IT','🇮🇹',
   '2026-09-04'::DATE,'2026-09-04'::DATE,'2026-09-05'::DATE,'2026-09-05'::DATE,NULL,NULL,'2026-09-06'::DATE,
   '2026-09-06 13:00:00 +00:00'::TIMESTAMPTZ,5.793,53,'1:21.046','Barrichello',2004,2,FALSE,FALSE,2026),

  -- R14: Spain (Madrid)  Sep 11-13  (race Sun Sep 13)  NEW VENUE
  (14,'Spanish Grand Prix','Madrid Street Circuit','Madrid','Spain','ES','🇪🇸',
   '2026-09-11'::DATE,'2026-09-11'::DATE,'2026-09-12'::DATE,'2026-09-12'::DATE,NULL,NULL,'2026-09-13'::DATE,
   '2026-09-13 13:00:00 +00:00'::TIMESTAMPTZ,5.500,55,NULL,NULL,NULL,2,FALSE,FALSE,2026),

  -- R15: Azerbaijan  Sep 24-26  (race SAT Sep 26 — Saturday race)
  (15,'Azerbaijan Grand Prix','Baku City Circuit','Baku','Azerbaijan','AZ','🇦🇿',
   '2026-09-24'::DATE,'2026-09-24'::DATE,'2026-09-25'::DATE,'2026-09-25'::DATE,NULL,NULL,'2026-09-26'::DATE,
   '2026-09-26 11:00:00 +00:00'::TIMESTAMPTZ,6.003,51,'1:43.009','Leclerc',2019,2,FALSE,FALSE,2026),

  -- R16: Bahrain GP held at Sepang, Malaysia  Oct 2-4  (race Sun Oct 4)
  (16,'Bahrain Grand Prix','Sepang International Circuit','Kuala Lumpur','Malaysia','MY','🇲🇾',
   '2026-10-02'::DATE,'2026-10-02'::DATE,'2026-10-03'::DATE,'2026-10-03'::DATE,NULL,NULL,'2026-10-04'::DATE,
   '2026-10-04 08:00:00 +00:00'::TIMESTAMPTZ,5.543,56,'1:34.223','Montoya',2004,2,FALSE,FALSE,2026),

  -- R17: Singapore  Oct 9-11  (race Sun Oct 11)  SPRINT
  (17,'Singapore Grand Prix','Marina Bay Street Circuit','Singapore','Singapore','SG','🇸🇬',
   '2026-10-09'::DATE,NULL,NULL,'2026-10-10'::DATE,'2026-10-09'::DATE,'2026-10-10'::DATE,'2026-10-11'::DATE,
   '2026-10-11 12:00:00 +00:00'::TIMESTAMPTZ,4.940,62,'1:35.867','Leclerc',2023,3,TRUE,FALSE,2026),

  -- R18: United States  Oct 23-25  (race Sun Oct 25)
  (18,'United States Grand Prix','Circuit of The Americas','Austin','United States','US','🇺🇸',
   '2026-10-23'::DATE,'2026-10-23'::DATE,'2026-10-24'::DATE,'2026-10-24'::DATE,NULL,NULL,'2026-10-25'::DATE,
   '2026-10-25 19:00:00 +00:00'::TIMESTAMPTZ,5.513,56,'1:36.169','Leclerc',2019,2,FALSE,FALSE,2026),

  -- R19: Mexico  Oct 30-Nov 1  (race Sun Nov 1)
  (19,'Mexico City Grand Prix','Autodromo Hermanos Rodriguez','Mexico City','Mexico','MX','🇲🇽',
   '2026-10-30'::DATE,'2026-10-30'::DATE,'2026-10-31'::DATE,'2026-10-31'::DATE,NULL,NULL,'2026-11-01'::DATE,
   '2026-11-01 20:00:00 +00:00'::TIMESTAMPTZ,4.304,71,'1:17.774','Bottas',2021,2,FALSE,FALSE,2026),

  -- R20: Brazil  Nov 6-8  (race Sun Nov 8)
  (20,'São Paulo Grand Prix','Autodromo Jose Carlos Pace','São Paulo','Brazil','BR','🇧🇷',
   '2026-11-06'::DATE,'2026-11-06'::DATE,'2026-11-07'::DATE,'2026-11-07'::DATE,NULL,NULL,'2026-11-08'::DATE,
   '2026-11-08 17:00:00 +00:00'::TIMESTAMPTZ,4.309,71,'1:10.540','Russell',2023,2,FALSE,FALSE,2026),

  -- R21: Las Vegas  Nov 19-21  (race SAT Nov 21 — Saturday race)
  (21,'Las Vegas Grand Prix','Las Vegas Strip Circuit','Las Vegas','United States','US','🇺🇸',
   '2026-11-19'::DATE,'2026-11-19'::DATE,'2026-11-20'::DATE,'2026-11-20'::DATE,NULL,NULL,'2026-11-21'::DATE,
   '2026-11-21 06:00:00 +00:00'::TIMESTAMPTZ,6.201,50,'1:35.119','Leclerc',2023,2,FALSE,FALSE,2026),

  -- R22: Qatar  Nov 27-29  (race Sun Nov 29)
  (22,'Qatar Grand Prix','Lusail International Circuit','Lusail','Qatar','QA','🇶🇦',
   '2026-11-27'::DATE,'2026-11-27'::DATE,'2026-11-28'::DATE,'2026-11-28'::DATE,NULL,NULL,'2026-11-29'::DATE,
   '2026-11-29 14:00:00 +00:00'::TIMESTAMPTZ,5.380,57,'1:24.319','Piastri',2023,3,FALSE,FALSE,2026),

  -- R23: Abu Dhabi  Dec 4-6  (race Sun Dec 6)
  (23,'Abu Dhabi Grand Prix','Yas Marina Circuit','Abu Dhabi','United Arab Emirates','AE','🇦🇪',
   '2026-12-04'::DATE,'2026-12-04'::DATE,'2026-12-05'::DATE,'2026-12-05'::DATE,NULL,NULL,'2026-12-06'::DATE,
   '2026-12-06 13:00:00 +00:00'::TIMESTAMPTZ,5.281,58,'1:26.103','Leclerc',2023,2,FALSE,FALSE,2026)
ON CONFLICT (season, round) DO NOTHING;

-- 2027: 24 rounds, 10 sprints. Dates and start times are the official Formula1.com
-- calendar and start-time releases (Sep/Dec 2026). Published as they stand until
-- FastF1 has the season, then refreshed from it. Circuit lengths, laps and records
-- are the last known values; Istanbul is subject to FIA homologation.
INSERT INTO public.race_calendar_neon (
  round,race_name,circuit_name,city,country,country_code,flag_emoji,
  fp1_date,fp2_date,fp3_date,quali_date,sprint_quali_date,sprint_date,race_date,race_start_utc,
  circuit_length_km,race_laps,lap_record,lap_record_holder,lap_record_year,
  drs_zones,is_sprint_weekend,is_completed,season
) VALUES
  (1,'Bahrain Grand Prix','Bahrain International Circuit','Sakhir','Bahrain','BH','🇧🇭',
   '2027-03-12',NULL,NULL,'2027-03-13','2027-03-12','2027-03-13','2027-03-14','2027-03-14 15:00:00+00',
   5.412,57,'1:31.447','de la Rosa',2005,NULL,TRUE,FALSE,2027),
  (2,'Saudi Arabian Grand Prix','Jeddah Corniche Circuit','Jeddah','Saudi Arabia','SA','🇸🇦',
   '2027-03-19','2027-03-19','2027-03-20','2027-03-20',NULL,NULL,'2027-03-21','2027-03-21 18:00:00+00',
   6.174,50,'1:30.734','Hamilton',2021,NULL,FALSE,FALSE,2027),
  (3,'Australian Grand Prix','Albert Park Circuit','Melbourne','Australia','AU','🇦🇺',
   '2027-04-02',NULL,NULL,'2027-04-03','2027-04-02','2027-04-03','2027-04-04','2027-04-04 05:00:00+00',
   5.278,58,'1:20.235','Leclerc',2022,4,TRUE,FALSE,2027),
  (4,'Japanese Grand Prix','Suzuka International Racing Course','Suzuka','Japan','JP','🇯🇵',
   '2027-04-09',NULL,NULL,'2027-04-10','2027-04-09','2027-04-10','2027-04-11','2027-04-11 06:00:00+00',
   5.807,53,'1:30.983','Verstappen',2023,2,TRUE,FALSE,2027),
  (5,'Chinese Grand Prix','Shanghai International Circuit','Shanghai','China','CN','🇨🇳',
   '2027-04-16','2027-04-16','2027-04-17','2027-04-17',NULL,NULL,'2027-04-18','2027-04-18 07:00:00+00',
   5.451,56,'1:24.108','Leclerc',2024,2,FALSE,FALSE,2027),
  (6,'Miami Grand Prix','Miami International Autodrome','Miami','United States','US','🇺🇸',
   '2027-04-30','2027-04-30','2027-05-01','2027-05-01',NULL,NULL,'2027-05-02','2027-05-02 20:00:00+00',
   5.412,57,'1:29.708','Verstappen',2023,3,FALSE,FALSE,2027),
  (7,'Canadian Grand Prix','Circuit Gilles Villeneuve','Montreal','Canada','CA','🇨🇦',
   '2027-05-21',NULL,NULL,'2027-05-22','2027-05-21','2027-05-22','2027-05-23','2027-05-23 19:00:00+00',
   4.361,70,'1:13.078','Bottas',2019,2,TRUE,FALSE,2027),
  (8,'Monaco Grand Prix','Circuit de Monaco','Monte Carlo','Monaco','MC','🇲🇨',
   '2027-06-04',NULL,NULL,'2027-06-05','2027-06-04','2027-06-05','2027-06-06','2027-06-06 13:00:00+00',
   3.337,78,'1:12.909','Leclerc',2024,0,TRUE,FALSE,2027),
  (9,'Portuguese Grand Prix','Autodromo Internacional do Algarve','Portimão','Portugal','PT','🇵🇹',
   '2027-06-18','2027-06-18','2027-06-19','2027-06-19',NULL,NULL,'2027-06-20','2027-06-20 14:00:00+00',
   4.653,66,'1:18.750','Hamilton',2020,NULL,FALSE,FALSE,2027),
  (10,'British Grand Prix','Silverstone Circuit','Silverstone','United Kingdom','GB','🇬🇧',
   '2027-07-02',NULL,NULL,'2027-07-03','2027-07-02','2027-07-03','2027-07-04','2027-07-04 14:00:00+00',
   5.891,52,'1:27.097','Hamilton',2020,2,TRUE,FALSE,2027),
  (11,'Austrian Grand Prix','Red Bull Ring','Spielberg','Austria','AT','🇦🇹',
   '2027-07-09','2027-07-09','2027-07-10','2027-07-10',NULL,NULL,'2027-07-11','2027-07-11 13:00:00+00',
   4.318,71,'1:05.619','Leclerc',2020,3,FALSE,FALSE,2027),
  (12,'Belgian Grand Prix','Circuit de Spa-Francorchamps','Spa','Belgium','BE','🇧🇪',
   '2027-07-23','2027-07-23','2027-07-24','2027-07-24',NULL,NULL,'2027-07-25','2027-07-25 13:00:00+00',
   7.004,44,'1:46.286','Bottas',2018,2,FALSE,FALSE,2027),
  (13,'Hungarian Grand Prix','Hungaroring','Budapest','Hungary','HU','🇭🇺',
   '2027-07-30','2027-07-30','2027-07-31','2027-07-31',NULL,NULL,'2027-08-01','2027-08-01 13:00:00+00',
   4.381,70,'1:16.627','Hamilton',2020,1,FALSE,FALSE,2027),
  (14,'Italian Grand Prix','Autodromo Nazionale Monza','Monza','Italy','IT','🇮🇹',
   '2027-09-03',NULL,NULL,'2027-09-04','2027-09-03','2027-09-04','2027-09-05','2027-09-05 13:00:00+00',
   5.793,53,'1:21.046','Barrichello',2004,2,TRUE,FALSE,2027),
  (15,'Spanish Grand Prix','Madrid Street Circuit','Madrid','Spain','ES','🇪🇸',
   '2027-09-10','2027-09-10','2027-09-11','2027-09-11',NULL,NULL,'2027-09-12','2027-09-12 13:00:00+00',
   5.500,55,NULL,NULL,NULL,2,FALSE,FALSE,2027),
  (16,'Azerbaijan Grand Prix','Baku City Circuit','Baku','Azerbaijan','AZ','🇦🇿',
   '2027-09-24','2027-09-24','2027-09-25','2027-09-25',NULL,NULL,'2027-09-26','2027-09-26 11:00:00+00',
   6.003,51,'1:43.009','Leclerc',2019,2,FALSE,FALSE,2027),
  (17,'Turkish Grand Prix','Istanbul Park','Istanbul','Türkiye','TR','🇹🇷',
   '2027-10-01','2027-10-01','2027-10-02','2027-10-02',NULL,NULL,'2027-10-03','2027-10-03 12:00:00+00',
   5.338,58,'1:24.770','Montoya',2005,NULL,FALSE,FALSE,2027),
  (18,'Singapore Grand Prix','Marina Bay Street Circuit','Singapore','Singapore','SG','🇸🇬',
   '2027-10-08','2027-10-08','2027-10-09','2027-10-09',NULL,NULL,'2027-10-10','2027-10-10 12:00:00+00',
   4.940,62,'1:35.867','Leclerc',2023,3,FALSE,FALSE,2027),
  (19,'United States Grand Prix','Circuit of The Americas','Austin','United States','US','🇺🇸',
   '2027-10-22','2027-10-22','2027-10-23','2027-10-23',NULL,NULL,'2027-10-24','2027-10-24 20:00:00+00',
   5.513,56,'1:36.169','Leclerc',2019,2,FALSE,FALSE,2027),
  (20,'Mexico City Grand Prix','Autodromo Hermanos Rodriguez','Mexico City','Mexico','MX','🇲🇽',
   '2027-10-29','2027-10-29','2027-10-30','2027-10-30',NULL,NULL,'2027-10-31','2027-10-31 20:00:00+00',
   4.304,71,'1:17.774','Bottas',2021,2,FALSE,FALSE,2027),
  (21,'São Paulo Grand Prix','Autodromo Jose Carlos Pace','São Paulo','Brazil','BR','🇧🇷',
   '2027-11-05',NULL,NULL,'2027-11-06','2027-11-05','2027-11-06','2027-11-07','2027-11-07 17:00:00+00',
   4.309,71,'1:10.540','Russell',2023,2,TRUE,FALSE,2027),
  (22,'Las Vegas Grand Prix','Las Vegas Strip Circuit','Las Vegas','United States','US','🇺🇸',
   '2027-11-18','2027-11-18','2027-11-19','2027-11-19',NULL,NULL,'2027-11-20','2027-11-21 04:00:00+00',
   6.201,50,'1:35.119','Leclerc',2023,2,FALSE,FALSE,2027),
  (23,'Qatar Grand Prix','Lusail International Circuit','Lusail','Qatar','QA','🇶🇦',
   '2027-12-03',NULL,NULL,'2027-12-04','2027-12-03','2027-12-04','2027-12-05','2027-12-05 16:00:00+00',
   5.380,57,'1:24.319','Piastri',2023,3,TRUE,FALSE,2027),
  (24,'Abu Dhabi Grand Prix','Yas Marina Circuit','Abu Dhabi','United Arab Emirates','AE','🇦🇪',
   '2027-12-10',NULL,NULL,'2027-12-11','2027-12-10','2027-12-11','2027-12-12','2027-12-12 13:00:00+00',
   5.281,58,'1:26.103','Leclerc',2023,2,TRUE,FALSE,2027)
ON CONFLICT (season, round) DO NOTHING;

CREATE OR REPLACE FUNCTION public.preserve_neon_race_calendar()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE authoritative public.race_calendar_neon%ROWTYPE;
BEGIN
  SELECT * INTO authoritative FROM public.race_calendar_neon
  WHERE season = NEW.season AND round = NEW.round;
  IF FOUND THEN
    NEW := jsonb_populate_record(NEW, to_jsonb(authoritative));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER preserve_neon_race_calendar
BEFORE INSERT OR UPDATE ON public.race_calendar
FOR EACH ROW EXECUTE FUNCTION public.preserve_neon_race_calendar();
