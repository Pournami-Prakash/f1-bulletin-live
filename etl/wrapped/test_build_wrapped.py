"""Integration fixtures: every surface uses the same adjusted racecraft measure."""
import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_wrapped as builder
import metrics


class RacecraftParity(unittest.TestCase):
    def test_rank_genre_and_championship_ignore_retirements_ahead(self):
        count=max(metrics.FULL_STORY_MIN_STARTS,5)
        races=[]; results=[]; quali=[]; laps=[]
        for r in range(1,count+1):
            races.append(dict(round=r,race_name=f'Fixture {r} Grand Prix',circuit_name='Fixture Circuit',city='Fixture',country='Fixture',race_date=date(2026,1,r),race_start_utc=datetime(2026,1,r,tzinfo=timezone.utc),race_laps=2,circuit_length_km=5))
            for code,grid,finish,status in [('A',3,2,'Finished'),('B',2,1,'Finished'),('C',1,3,'Retired')]:
                results.append(dict(round=r,kind='R',driver=code,team=code,grid=grid,finish=finish,status=status,points=18 if code=='A' else 25 if code=='B' else 0))
                quali.append(dict(round=r,driver=code,pos=grid,q1=90000+grid,q2=None,q3=None))
                for n in range(1,2 if code=='C' else 3):
                    laps.append(dict(round=r,driver=code,lap=n,pos=finish,ms=90000,pit_in=False,pit_out=False))
        info={code:dict(name=code,surname=code,slug=code,number=None,nationality=None) for code in 'ABC'}
        data=dict(cur=None,races=races,results=results,quali=quali,laps=laps,statuses=[],messages=[],versions=[],forecasts=[],sentiment=[])
        with patch.object(builder,'news_causes',return_value=[]), patch.object(builder,'METRICS',{'sunday_merchant':builder.METRICS['sunday_merchant']}):
            payload=builder.build(data,info,2026)
        d=payload['drivers']['A']
        ranked=next(m for m in d['number_one'] if m['metric']=='sunday_merchant')
        genre=next(g for g in d['genre'] if g['key']=='sunday_merchant')
        championship=next(x for x in payload['championships']['sunday_merchant']['table'] if x['driver']=='A')
        # A gained one raw grid position solely because C retired, so the adjusted gain is zero.
        self.assertEqual((ranked['value'],genre['value'],championship['value']),(0,0,0))
        self.assertEqual(ranked['sample'],count)
        self.assertTrue(all(r['gain']==0 for r in d['race_metrics']))
        self.assertEqual(sum(r['top3_laps'] for r in d['race_metrics']),d['counters']['laps_in_top3'])

class PublishingReadiness(unittest.TestCase):
    def test_results_without_winner_laps_block_publishing(self):
        driver = dict(story='full', summary=dict(wins=1, poles=1, starts=1, dns=0, entries=1),
                      counters=dict(laps=0, time_in_p1_min=0, laps_led=0), garage=[])
        payload = dict(rounds=[dict(round=23, forecast=dict(version='fixture'))], drivers={'A': driver})
        results = [dict(round=23, kind='R', driver='A', finish=1, points=25, status='Finished')]
        data = dict(races=[dict(round=23, race_laps=58)], results=results, forecasts=[], laps=[])
        problems, _ = builder.sanity(payload, data)
        self.assertIn('R23: winner has no lap data; race telemetry is not ready', problems)
        data['laps'] = [dict(round=23, driver='A', lap=1, pos=1)]
        problems, _ = builder.sanity(payload, data)
        self.assertNotIn('R23: winner has no lap data; race telemetry is not ready', problems)


if __name__=='__main__':
    unittest.main()
