import { duration, ordinal, surname, type WrappedStoryDriver } from './wrapped'
export type SeasonMetric = { label: string; value: string }
const n = (value: number) => value.toLocaleString('en-GB', { maximumFractionDigits: 1 })
/** The complete season tally, shared by the roundup card, evidence and export. */
export function seasonMetrics(d: WrappedStoryDriver): SeasonMetric[] {
  const s=d.summary, c=d.counters
  return [
    ['Championship','P'+s.position],['Total points',n(s.points)],['GP points',n(s.gp_points)],['Sprint points',n(s.sprint_points)],
    ['GP entries',n(s.entries)],['GP starts',n(s.starts)],['GP wins',n(s.wins)],['Podiums',n(s.podiums)],['Poles',n(s.poles)],
    ['Sprint wins',n(s.sprint_wins)],['Classified',n(s.classified)],['Retirements',n(s.retired)],['Did not start',n(s.dns)],['Disqualified',n(s.dsq)],['Fastest laps',n(s.fastest_laps)],
    ['Avg qualifying',s.avg_quali===null?'—':n(s.avg_quali)],['Avg finish¹',s.avg_finish_classified===null?'—':n(s.avg_finish_classified)],
    ['GP laps',n(c.laps)],['Kilometres',n(c.km)],['Laps led',n(c.laps_led)],['Time in P1',duration(c.time_in_p1_min).replace(' minutes',' min').replace(' hours',' h')],
    ['Top-three laps',n(c.laps_in_top3)],['SC / VSC laps',n(c.sc_laps)],['SC / VSC time',duration(c.sc_min).replace(' minutes',' min').replace(' hours',' h')],['Repeat finish',c.on_repeat?`P${c.on_repeat.position} × ${c.on_repeat.times}`:'—'],
  ].map(([label,value])=>({label,value}))
}

const shortTime=(minutes:number)=>duration(minutes).replace(' minutes',' min').replace(' hours',' h')
/** The ten numbers a fan would quote; everything else stays in the receipts. */
export function headlineNumbers(driver:WrappedStoryDriver,names:Record<string,string>):[string,string][]{
  const s=driver.summary,c=driver.counters,mate=[...driver.garage].sort((a,b)=>b.shared-a.shared)[0]
  const best=driver.shape.filter(p=>['Finished','Lapped'].includes(p.status)&&p.finish).sort((a,b)=>a.finish!-b.finish!)[0]
  const rows:([string,string]|null)[]=[
    ['P'+s.position,'in the championship'],[n(s.points),s.points===1?'point':'points'],
    s.wins?[n(s.wins),s.wins===1?'win':'wins']:null,
    s.podiums?[n(s.podiums),s.podiums===1?'podium':'podiums']:null,
    s.poles?[n(s.poles),s.poles===1?'pole':'poles']:null,
    !s.wins&&best?[ordinal(best.finish!),'best finish']:null,
    mate&&mate.shared>=3?[`${mate.quali[0]}–${mate.quali[1]}`,`qualifying vs ${surname(names[mate.teammate]??mate.teammate)}`]:null,
    [n(c.km),'km raced'],
    c.time_in_p1_min?[shortTime(c.time_in_p1_min),'leading races']:null,
    c.sc_min?[shortTime(c.sc_min),'behind the Safety Car']:null,
    c.on_repeat?[`${ordinal(c.on_repeat.position)} ×${c.on_repeat.times}`,'your most common finish']:null,
    [n(c.laps),'racing laps'],
  ]
  return rows.filter((r):r is [string,string]=>r!==null).slice(0,10)
}


export type MetricGroup = { title: string; rows: SeasonMetric[] }
const GROUPS: [string, string[]][] = [
  ['Results', ['Championship', 'Total points', 'GP points', 'Sprint points', 'GP wins', 'Podiums', 'Poles', 'Sprint wins', 'Fastest laps', 'Avg qualifying', 'Avg finish¹']],
  ['On track', ['GP laps', 'Kilometres', 'Laps led', 'Time in P1', 'Top-three laps', 'SC / VSC laps', 'SC / VSC time']],
  ['Starts and finishes', ['GP entries', 'GP starts', 'Classified', 'Retirements', 'Did not start', 'Disqualified', 'Repeat finish']],
]
/** The complete tally, every number once, grouped for scanning; the main teammate's head-to-head closes it. */
export function metricGroups(d: WrappedStoryDriver, names: Record<string, string>): MetricGroup[] {
  const all = seasonMetrics(d), by = new Map(all.map(m => [m.label, m]))
  const relabel = (m: SeasonMetric) => m.label === 'Avg finish¹' ? { ...m, label: 'Avg finish (classified)' } : m
  const groups = GROUPS.map(([title, labels]) => ({ title, rows: labels.map(l => by.get(l)).filter((m): m is SeasonMetric => !!m).map(relabel) }))
  const placed = new Set(GROUPS.flatMap(([, l]) => l)), rest = all.filter(m => !placed.has(m.label))
  if (rest.length) groups[groups.length - 1].rows.push(...rest)
  const mate = [...d.garage].sort((a, b) => b.shared - a.shared)[0]
  if (mate) {
    const who = surname(names[mate.teammate] ?? mate.teammate)
    groups.push({ title: `Against ${who}`, rows: [
      { label: 'Qualifying head-to-head', value: mate.quali.join('–') },
      { label: 'Race head-to-head (both classified)', value: mate.race_both_classified.join('–') },
      { label: 'Median qualifying gap', value: mate.median_quali_gap_ms === null ? '—' : `${(Math.abs(mate.median_quali_gap_ms) / 1000).toFixed(3)}s ${mate.median_quali_gap_ms <= 0 ? 'quicker' : 'slower'}` },
      { label: 'Points', value: mate.points.map(p => n(p)).join('–') },
    ] })
  }
  return groups
}
