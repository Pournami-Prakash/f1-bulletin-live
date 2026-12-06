import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'
const w = load('../src/lib/wrapped.ts')

const season = {
  season: 2026,
  rounds: [1, 2, 3].map(round => ({ round, name: ['Australian', 'Italian', 'Qatar'][round - 1] + ' Grand Prix', circuit: ['Albert Park Circuit', 'Autodromo Nazionale Monza', 'Sepang International Circuit'][round - 1], laps: 57, laps_raced: 57 })),
  standings: [], championships: {}, grid_facts: [], checks: { computed_at: '2026-12-05T00:00:00Z', jolpica: 'ok', jolpica_pending_rounds: [] },
}
const driver = (over = {}) => ({
  code: 'AAA', slug: 'aaa', name: 'Ada Alpha', number: '1', nationality: null, team: 'Mercedes', teams: ['Mercedes'], story: 'full',
  summary: { position: 1, points: 100, gp_points: 90, sprint_points: 10, starts: 3, entries: 3, wins: 1, podiums: 2, poles: 1, sprint_wins: 0, classified: 2, retired: 1, dns: 0, dsq: 0, fastest_laps: 0, avg_quali: 2, avg_finish_classified: 2 },
  counters: { laps: 150, km: 800.5, laps_led: 40, time_in_p1_min: 60.2, laps_in_top3: 100, sc_laps: 5, sc_min: 9.4, on_repeat: null },
  genre: [{ key: 'front_runner', label: 'Front-Runner', description: 'x', value: 0.7, percentile: 1 }],
  weekends: { high: { round: 2, grid: 19, finish: 1, status: 'Finished', expected: 7, expected_source: 'model', delta: 6 }, low: null },
  garage: [{ teammate: 'BBB', team: 'Mercedes', shared: 3, quali: [2, 1], race_both_classified: [1, 1], finished_ahead: [2, 1], median_quali_gap_ms: -50, points: [100, 40] }],
  rival: { driver: 'CCC', adjacent_laps: 40, shared: 3, quali: [2, 1], race_both_classified: [1, 0], finished_ahead: [2, 1], median_quali_gap_ms: null, laps_ahead: [30, 10], points: [100, 50], championship: [1, 3] },
  model: { series: [{ round: 2, predicted: 7, expected_points: 6, win: 0.004, podium: 0.1, live: false, published: false, finish: 1, status: 'Finished', points: 25 }], biggest_beat: { round: 2, outcome: 'win', probability: 0.004 }, points_vs_expected: 19, live_rounds: [] },
  what_if: [{ round: 3, laps_completed: 48, race_laps: 57, position_when_out: 2, best_position_held: 1, cause_confirmed: null }],
  number_one: [{ metric: 'wins', label: 'wins', unit: 'wins', rank: 1, of: 20, value: 1, sample: 3, tied: true }, { metric: 'km', label: 'kilometres raced', unit: 'km', rank: 1, of: 20, value: 800.5, sample: 3, tied: false }],
  oddities: [{ text: 'Odd but true.', kind: 'repeat', shared_by: 1, rarity: 1 }],
  shape: [{ round: 1, grid: 1, finish: 2, status: 'Finished', points: 18 }, { round: 2, grid: 19, finish: 1, status: 'Finished', points: 25 }, { round: 3, grid: 2, finish: 18, status: 'Retired', points: 0 }],
  ...over,
})
const names = { AAA: 'Ada Alpha', BBB: 'Bo Beta', CCC: 'Cy Gamma' }
const ids = cards => cards.map(c => c.id)

test('a probability for something that happened is never shown as 0%', () => {
  assert.equal(w.percent(0), 'under 1%')
  assert.equal(w.percent(0.0249), '2%')
  assert.equal(w.percent(0.999), 'over 99%')
})

test('forecast copy only says "We gave you" when the site showed that forecast before the race', () => {
  assert.equal(w.forecastVoice({ live: true, published: true }), 'We gave you')
  assert.equal(w.forecastVoice({ live: true, published: false }), 'Before lights out, our model gave you')
  assert.equal(w.forecastVoice({ live: false, published: false }), 'A historical replay of our model gave you')
})

test('full story: three acts in order, editorial cards hidden without approved editorial', () => {
  const cards = w.buildCards(driver(), season, names)
  assert.deepEqual(ids(cards), ['title', 'number-one', 'oddity', 'numbers', 'genre', 'garage', 'rival', 'model', 'what-if', 'poster'])
  assert.equal(cards[0].claim, 'DATA')
  assert.ok(cards.every((c, i) => i === 0 || c.act >= cards[i - 1].act))
  const model = cards.find(c => c.id === 'model')
  assert.match(model.line, /^A historical replay of our model gave you a win chance of under 1% in the Italian Grand Prix\. You won\.$/)
})

test('#1 at prefers an untied stat unless the editor picked one', () => {
  assert.equal(w.pickNumberOne(driver()).metric, 'km')
  assert.equal(w.pickNumberOne(driver(), { number_one: 'wins' }).metric, 'wins')
})

test('a tied first place is kept ahead of any lower untied ranking', () => {
  const d = driver({ number_one: [
    { metric: 'streak', label: 'consecutive points finishes', unit: 'races', rank: 1, of: 22, value: 6, sample: 22, tied: true },
    { metric: 'q3_rate', label: 'reaching Q3', unit: '% of sessions', rank: 7, of: 22, value: 45, sample: 22, tied: false },
  ] })
  assert.equal(w.pickNumberOne(d).metric, 'streak')
  assert.ok(w.buildCards(d, season, names).some(c => c.id === 'number-one'))
})

test('editorial replaces the cover and the award, and a confirmed cause is named', () => {
  const cards = w.buildCards(driver(), season, names, { title: 'Never count her out', award: 'Model menace', causes: { 3: 'a gearbox failure' } })
  assert.equal(cards[0].big, 'Never count her out')
  assert.equal(cards.at(-1).big, 'Model menace')
  assert.match(cards.find(c => c.id === 'what-if').line, /Then a gearbox failure\./)
})

test('an unconfirmed retirement cause is never guessed', () => {
  const card = w.buildCards(driver(), season, names).find(c => c.id === 'what-if')
  assert.match(card.line, /Then out of the race\./)
})

test('super-subs get a short story without rival, genre or #1-at', () => {
  const cards = w.buildCards(driver({ story: 'super_sub' }), season, names)
  for (const id of ['number-one', 'oddity', 'genre', 'rival', 'what-if']) assert.ok(!ids(cards).includes(id), id)
})

test('a what-if needs a top-10 position when the race ended', () => {
  const cards = w.buildCards(driver({ what_if: [{ round: 3, laps_completed: 2, race_laps: 57, position_when_out: 14 }] }), season, names)
  assert.ok(!ids(cards).includes('what-if'))
})

test('season shape leaves gaps for races not finished', () => {
  assert.deepEqual(w.shapeLine(driver().shape).map(p => p.finish), [2, 1, null])
})

test('long durations read as hours', () => {
  assert.equal(w.duration(735.3), '12 h 15 min')
  assert.equal(w.duration(95.4), '95 minutes')
})

test('circuit outlines map by name and Sepang has none', () => {
  assert.equal(w.circuitOutlineName('Lusail International Circuit'), 'LOSAIL INTERNATIONAL')
  assert.equal(w.circuitOutlineName('Circuit de Spa-Francorchamps'), 'CIRCUIT DE SPA-FRANCORCHAMPS')
  assert.equal(w.circuitOutlineName('Sepang International Circuit'), null)
})


test('the cover leads with a distinctive fact and the poster does not repeat standings', () => {
  const cards=w.buildCards(driver(),season,names)
  assert.equal(cards[0].big,'Ada Alpha')
  assert.match(cards[0].line,/^3 Grands Prix with Mercedes\./)
  assert.notEqual(cards[0].line,cards.find(c=>c.id==='number-one').line)
  assert.doesNotMatch(cards.at(-1).big,/100 pt|1st/)
  const noRank=w.buildCards(driver({number_one:[]}),season,names)
  assert.notEqual(noRank[0].line,'Odd but true.')
})

test('the single season tally reconciles points and preserves zero and missing values', () => {
  const {seasonMetrics}=load('../src/lib/wrapped-metrics.ts',{'./wrapped':w})
  const metrics=Object.fromEntries(seasonMetrics(driver()).map(m=>[m.label,m.value]))
  assert.equal(Number(metrics['GP points'])+Number(metrics['Sprint points']),Number(metrics['Total points']))
  assert.equal(metrics['Did not start'],'0')
  const missing=seasonMetrics(driver({summary:{...driver().summary,avg_quali:null}}))
  assert.equal(missing.find(m=>m.label==='Avg qualifying').value,'—')
})


test('the standout weekend celebrates a comeback win without pretending grid is a forecast', () => {
  const d=driver(),high=w.pickStandoutWeekend(d)
  assert.equal(high.round,2)
  assert.equal(high.expected_source,'grid')
  const card=w.buildCards({...d,model:{...d.model,biggest_beat:null}},season,names).find(c=>c.id==='high')
  assert.equal(card.claim,'DATA')
  assert.equal(card.line,'Started 19th. Finished 1st.')
  assert.match(card.receipt,/not an overtake count/)
})


test('race allocation skips a model surprise and resolves oddities for any grid position',()=>{
  const d=driver({shape:[{round:1,grid:8,finish:1,status:'Finished',points:25},{round:2,grid:17,finish:1,status:'Finished',points:25},{round:3,grid:6,finish:2,status:'Finished',points:18}],oddities:[{text:'Won a Grand Prix from 17th on the grid.',kind:'extreme',shared_by:1,rarity:1},{text:'Finished exactly where they started 4 times.',kind:'repeat',shared_by:1,rarity:1}]})
  assert.deepEqual(w.oddityEvent(d,d.oddities[0].text),{round:2,grid:17,finish:1})
  const cards=w.buildCards(d,season,names),model=cards.find(c=>c.id==='model'),high=cards.find(c=>c.id==='high')
  assert.notEqual(high.round,model.round)
  assert.match(cards.find(c=>c.id==='oddity').line,/exactly where/)
})

test('a ranked Sunday Merchant measure is not repeated as the driving-style chapter',()=>{
 const d=driver({number_one:[{metric:'sunday_merchant',label:'places gained among classified cars',unit:'places per race',rank:1,of:22,value:.625,sample:8,tied:false}],genre:[{key:'sunday_merchant',label:'Sunday Merchant',description:'adjusted gains',value:.62,percentile:1},{key:'launcher',label:'First-Lap Menace',description:'lap one',value:.4,percentile:.7}]})
 const cards=w.buildCards(d,season,names)
 assert.equal(cards.find(c=>c.id==='genre').metric,'launcher')
})

test('no race is told twice across the oddity, best Sunday, model and what-if chapters',()=>{
  const d=driver({shape:[{round:1,grid:8,finish:1,status:'Finished',points:25},{round:2,grid:17,finish:1,status:'Finished',points:25},{round:3,grid:6,finish:2,status:'Finished',points:18}],oddities:[{text:'Won a Grand Prix from 17th on the grid.',kind:'extreme',shared_by:1,rarity:1}]})
  const told=w.buildCards(d,season,names).filter(c=>c.round!==undefined).map(c=>c.round)
  assert.equal(new Set(told).size,told.length,told.join())
})

test('retirement and penalty counts never lead a chapter, and oddities use fan wording',()=>{
  const cards=w.buildCards(driver({oddities:[{text:'Most retirements on the grid (14).',kind:'extreme',shared_by:1,rarity:1},{text:'Joint-most classified finishes on the grid (21).',kind:'extreme',shared_by:2,rarity:1}]}),season,names)
  assert.equal(cards.find(c=>c.id==='oddity').line,'Joint-most races finished on the grid (21).')
  assert.ok(!cards.some(c=>/retirement|penalt/i.test(c.line+c.big)))
})

test('ranked stats read the way a fan would say them',()=>{
  assert.deepEqual(w.plainStat({metric:'quali_gap_teammate_ms',value:-496,label:'',unit:'ms (median)'}),['0.496s','quicker than your teammate in a typical qualifying'])
  assert.deepEqual(w.plainStat({metric:'q3_rate',value:90.9,label:'',unit:'% of sessions'}),['91%','of qualifying sessions ending in Q3'])
  assert.equal(w.plainStat({metric:'lap1_gain',value:1.86,label:'',unit:''})[0],'+1.9')
  assert.deepEqual(w.plainStat({metric:'something_new',value:3,label:'new things',unit:'x'}),['3','new things'])
})

test('the numbers chapter shows ten fan numbers at most, swapping zero wins for a best finish',()=>{
  const {headlineNumbers}=load('../src/lib/wrapped-metrics.ts',{'./wrapped':w})
  const base=driver(),rows=headlineNumbers(base,names)
  assert.ok(rows.length<=10)
  assert.equal(rows[0][1],'in the championship')
  const winless=headlineNumbers(driver({summary:{...base.summary,wins:0,podiums:0,poles:0}}),names)
  assert.ok(winless.some(([,l])=>l==='best finish'))
  assert.ok(!winless.some(([,l])=>/^wins?$|^podiums?$|^poles?$/.test(l)))
})

test('the driver index teases the most distinctive chapter, not the generic opening',()=>{
  const cards=w.buildCards(driver(),season,names)
  assert.notEqual(w.teaser(cards).hook,cards[0].line)
  const d=driver({number_one:[],oddities:[]}),plain=w.buildCards({...d,model:{...d.model,biggest_beat:null}},season,names)
  assert.match(w.teaser(plain).hook,/GP: (Started|We had you)/)
})

test('the numbers chapter is the complete tally: every season metric appears once, grouped',()=>{
  const {seasonMetrics,metricGroups}=load('../src/lib/wrapped-metrics.ts',{'./wrapped':w})
  const d=driver(),groups=metricGroups(d,names),shown=groups.flatMap(g=>g.rows.map(r=>r.label.replace(' (classified)','¹')))
  for(const m of seasonMetrics(d))assert.equal(shown.filter(l=>l===m.label).length,1,m.label)
  assert.ok(groups.length>=3)
})
