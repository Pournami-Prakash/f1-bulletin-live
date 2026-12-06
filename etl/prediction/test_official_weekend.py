import unittest
from unittest.mock import patch
import pandas as pd
import official_weekend as source
import openf1_weekend
import weekly
import predict

class OfficialWeekendTests(unittest.TestCase):
    def setUp(self):
        self.quali = [['1','1','Driver AAA','Team','1:30.100','1:29.100','1:28.100','20'],
                      ['NC','2','Driver BBB','Team','','','','0']]
        self.grid = [['1','2','Driver BBB','Team',''],['2','1','Driver AAA','Team','1:28.100']]

    def test_unclassified_qualifier_uses_published_grid_not_invented_slot(self):
        rows = source.parse_qualifying(self.quali,self.grid,2)
        self.assertEqual(rows[0][6],2)
        self.assertEqual(rows[0][4:6],(88100,0))
        self.assertEqual(rows[1][6],1)
        self.assertIsNone(rows[1][4])

    def test_refuses_missing_duplicate_or_unknown_grid_entries(self):
        for grid in [self.grid[:-1],self.grid[:1]*2,[self.grid[0],['2','3','Driver CCC','Team','']]]:
            with self.assertRaises(RuntimeError): source.parse_qualifying(self.quali,grid,2)

    def test_dnf_or_dns_in_a_time_column_means_no_time(self):
        self.quali[1][4:7]=['DNF','DNS','']
        rows = source.parse_qualifying(self.quali,self.grid,2)
        self.assertEqual(rows[1][1:6],(None,None,None,None,None))
        self.quali[0][6]='DNF'
        rows = source.parse_qualifying(self.quali,self.grid,2)
        self.assertEqual(rows[0][3:6],(None,89100,0))

    def test_invalid_time_is_not_silently_invented(self):
        self.quali[0][4]='bad'
        with self.assertRaises(RuntimeError): source.parse_qualifying(self.quali,self.grid,2)

    def test_every_saved_version_is_scored(self):
        with patch.object(predict,'query',return_value=pd.DataFrame({'model_version':['prod_v8','prod_backfill_v8']})), \
             patch.object(predict,'score_prediction') as score:
            weekly.score_versions(2026,20)
        self.assertEqual([c.kwargs['model_version'] for c in score.call_args_list],['prod_v8','prod_backfill_v8'])

    def test_missing_openf1_position_has_actionable_error(self):
        drivers=[{'driver_number':i,'name_acronym':f'A{chr(65+i//26)}{chr(65+i%26)}'} for i in range(22)]
        results=[{'driver_number':i,'position':i+1,'duration':[90,None,None]} for i in range(22)]
        results[-1]['position']=None
        with self.assertRaisesRegex(RuntimeError,'positions are incomplete'):
            openf1_weekend.qualifying_rows(results,drivers,2026)

if __name__ == '__main__': unittest.main()
