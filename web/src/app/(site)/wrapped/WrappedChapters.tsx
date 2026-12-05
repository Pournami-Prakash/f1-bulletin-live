'use client'
import { useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, Download, Share2 } from 'lucide-react'
import { CIRCUITS } from '@/components/circuit_paths'
import { circuitOutlineName, ordinal, raceName, surname, type Card, type WrappedRound, type WrappedStoryDriver } from '@/lib/wrapped'
import { headlineNumbers } from '@/lib/wrapped-metrics'
import { savePoster, type PosterStyle } from './poster'
import SeasonChart from './SeasonChart'
import styles from './wrapped.module.css'

type Props={card:Card;driver:WrappedStoryDriver;color:string;names:Record<string,string>;rounds:WrappedRound[];rivalHref:string|null;cards:Card[]}
const fmt=(n:number)=>n.toLocaleString('en-GB',{maximumFractionDigits:1})
const done=(status:string)=>['Finished','Lapped'].includes(status)
function Metric({value,label}:{value:string|number;label:string}){return <div className={styles.evidenceMetric}><strong>{value}</strong><span>{label}</span></div>}

function Teammate({driver,names}:{driver:WrappedStoryDriver;names:Record<string,string>}){
  const mates=[...driver.garage].sort((a,b)=>b.shared-a.shared),[selected,setSelected]=useState(0),m=mates[selected],them=surname(names[m.teammate]??m.teammate)
  const sat=m.quali[0]===m.quali[1]?'Level on Saturdays.':m.quali[0]>m.quali[1]?'You owned Saturdays.':`${them} owned Saturdays.`
  const sun=m.race_both_classified[0]===m.race_both_classified[1]?'Level on Sundays.':m.race_both_classified[0]>m.race_both_classified[1]?'Sundays went your way.':`Sundays went ${them}’s way.`
  const gap=m.median_quali_gap_ms
  return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>SAME CAR / {m.team}</p><h2 className={styles.recapHeadline}>{sat}<br/>{sun}</h2>{gap!==null&&<p className={styles.storySupport}>{gap<0?`${(Math.abs(gap)/1000).toFixed(3)}s quicker than ${them} in a typical qualifying.`:gap>0?`${(gap/1000).toFixed(3)}s behind ${them} in a typical qualifying.`:`Dead level with ${them} in a typical qualifying.`}</p>}{mates.length>1&&<label className={styles.mateSelect}>Teammate<select aria-label="Teammate matchup" value={selected} onChange={e=>setSelected(Number(e.target.value))}>{mates.map((m,i)=><option key={m.team+m.teammate} value={i}>{names[m.teammate]??m.teammate} · {m.team}</option>)}</select></label>}</div>
    <div className={styles.duelEvidence}><div className={styles.matchupNames}><b>{surname(driver.name)}</b><b>{them}</b></div>{[['Qualifying',m.quali],['Races (both finished)',m.race_both_classified],['Points',m.points]].map(([label,raw])=>{const pair=raw as [number,number];return <div className={styles.evidenceDuel} key={label as string}><span>{label as string}</span><strong>{fmt(pair[0])}<i>—</i>{fmt(pair[1])}</strong><div className={styles.comparisonBar}><i style={{width:pair[0]/(pair[0]+pair[1]||1)*100+'%'}}/></div></div>})}</div></div>
}

function Poster({driver,card,color,cards,rounds}:{driver:WrappedStoryDriver;card:Card;color:string;cards:Card[];rounds:WrappedRound[]}){
  const [theme,setTheme]=useState<PosterStyle>('team'),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
  const flex=cards.find(c=>c.id==='number-one')
  async function download(){setBusy(true);try{await savePoster(driver,theme,color,card.claim==='EDITORIAL'?card.big:null,flex??null);setMessage('Your season poster is saved.')}catch{setMessage('Couldn’t save the poster. Please try again.')}finally{setBusy(false)}}
  async function share(){try{const url=new URL(location.href);url.search='';if(navigator.share)await navigator.share({title:driver.name+' · Wrapped 2026',url:url.href});else{await navigator.clipboard.writeText(url.href);setMessage('Story link copied.')}}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage('Couldn’t share. Copy the story URL from your browser.')}}
  return <div className={styles.recapChapter} data-poster={theme} style={{'--team':color}as CSSProperties}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>THE WHOLE SEASON / YOURS TO KEEP</p><h2 className={styles.recapHeadline}>{surname(driver.name)}.<br/>Wrapped.</h2><p className={styles.posterAward}>{card.big}</p><div className={styles.posterActions}><div className={styles.swatches} role="group" aria-label="Poster colour">{(['race','team','night']as const).map(t=><button type="button" key={t} data-swatch={t} aria-label={t+' poster'} aria-pressed={t===theme} onClick={()=>setTheme(t)}>{t===theme&&<Check size={14}/>}</button>)}</div><button type="button" className={styles.darkButton} disabled={busy} onClick={download}><Download size={15}/>{busy?'Saving…':'Save poster'}</button><button type="button" className={styles.iconButton} aria-label="Share this story" onClick={share}><Share2 size={17}/></button></div><p className={styles.shareStatus} role="status">{message||card.line}</p></div><div className={styles.posterEvidence}><SeasonChart driver={driver} rounds={rounds}/></div></div>
}

export function Chapter({card,driver,color,names,rounds,rivalHref,cards}:Props){
  if(card.id==='title')return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker}</p><h2 className={styles.recapHeadline}>{card.big}</h2><p className={styles.introNarrative}>{card.line}</p></div>{card.claim!=='EDITORIAL'&&<strong className={styles.giantMetric} aria-hidden="true">{driver.number?'#'+driver.number:driver.code}</strong>}</div>
  if(card.id==='numbers')return <div className={styles.numbersRecap}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>YOUR SEASON IN NUMBERS</p></div><dl className={styles.headlineMetrics}>{headlineNumbers(driver,names).map(([value,label])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
  if(card.id==='number-one')return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker}</p><strong className={styles.giantMetric}>{card.big}</strong><h2 className={styles.recapHeadline}>{card.line}.</h2></div></div>
  if(card.id==='genre')return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>YOUR DRIVING STYLE</p><h2 className={styles.recapHeadline}>{card.big}</h2><p className={styles.introNarrative}>{card.line}</p>{card.detail&&<p className={styles.storySupport}>Also in your mix: {card.detail}</p>}</div></div>
  if(card.id==='garage')return <Teammate driver={driver} names={names}/>
  if(card.id==='model'){
    const beat=driver.model.biggest_beat!,p=driver.model.series.find(p=>p.round===(card.round??beat.round))!
    return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{raceName(rounds,p.round)} / {p.live?'OUR FORECAST':'A REPLAY OF OUR MODEL'}</p><h2 className={styles.recapHeadline}><em>{card.big}</em><br/>That was your {beat.outcome} chance.<br/>{p.finish===1?'You won.':`You finished ${ordinal(p.finish!)}.`}</h2><p className={styles.introNarrative}>{p.live&&p.published?'Our bad.':'The model never saw it coming.'}</p></div><div className={styles.twoMetrics}><Metric value={p.predicted?'P'+p.predicted:'—'} label="Where we had you"/><Metric value={p.finish?'P'+p.finish:'—'} label="Where you finished"/>{card.detail&&<p className={styles.storySupport}>{card.detail}</p>}</div></div>
  }
  if(card.id==='high'){
    const p=driver.shape.find(p=>p.round===card.round)!,r=rounds.find(r=>r.round===card.round),circuit=CIRCUITS.find(c=>c.name===circuitOutlineName(r?.circuit??''))
    return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker} / {card.big}</p><h2 className={styles.recapHeadline}>{card.line}</h2><div className={styles.threeMetrics}><Metric value={p.grid?'P'+p.grid:'—'} label="Started"/><Metric value={'P'+p.finish} label="Finished"/><Metric value={p.points??0} label="Points"/></div></div><div className={styles.circuitEvidence}>{circuit&&<svg viewBox={`0 0 ${circuit.vw} ${circuit.vh}`} role="img" aria-label={r?.circuit}><path d={circuit.d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/></svg>}<p>{r?.circuit}</p></div></div>
  }
  if(card.id==='poster')return <Poster driver={driver} card={card} color={color} cards={cards} rounds={rounds}/>
  if(card.id==='oddity'){
    const matches=/exactly where they started/i.test(card.line)?driver.shape.filter(p=>p.grid===p.finish&&done(p.status)):[]
    return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker}</p><h2 className={styles.recapHeadline}>{card.line}</h2><p className={styles.storySupport}>{card.receipt}</p></div>{card.round?<div className={styles.oddityEvidence}><div className={styles.twoMetrics}><Metric value={'P'+card.grid} label="Started"/><Metric value={'P'+card.finish} label="Finished"/></div><p>{raceName(rounds,card.round)}</p></div>:matches.length>0&&<div className={styles.contributingRaces}>{matches.slice(0,5).map(p=><div key={p.round}><b>{raceName(rounds,p.round)}</b><span>P{p.grid} → P{p.finish}</span></div>)}{matches.length>5&&<div><span>and {matches.length-5} more</span></div>}</div>}</div>
  }
  if(card.id==='rival'&&driver.rival){const r=driver.rival,them=surname(names[r.driver]??r.driver);return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>YOUR RIVAL</p><h2 className={styles.recapHeadline}>{surname(driver.name)}<br/>× {them}</h2><p className={styles.introNarrative}>{fmt(r.adjacent_laps)} laps running right next to each other in the order.</p>{rivalHref&&<Link href={rivalHref} className={styles.storyAction}>{them}’s side of the story <ArrowUpRight size={16}/></Link>}</div><div className={styles.duelEvidence}><div className={styles.matchupNames}><b>{surname(driver.name)}</b><b>{them}</b></div>{[['Finished ahead',r.finished_ahead],['Out-qualified',r.quali],['Laps ahead',r.laps_ahead]].map(([label,raw])=>{const pair=raw as[number,number];return <div key={label as string} className={styles.evidenceDuel}><span>{label as string}</span><strong>{fmt(pair[0])}<i>—</i>{fmt(pair[1])}</strong></div>})}</div></div>}
  if(card.id==='what-if'){
    const w=driver.what_if.find(w=>w.round===card.round)!
    return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker} / {raceName(rounds,w.round)}</p><h2 className={styles.recapHeadline}>Running {ordinal(w.position_when_out!)}.<br/>Lap {w.laps_completed} of {w.race_laps}.<br/>{card.line.slice(card.line.indexOf('Then'))}</h2></div><div className={styles.retirementEvidence}><div className={styles.retirementLaps} role="img" aria-label={`${w.laps_completed} of ${w.race_laps} laps completed.`}>{Array.from({length:w.race_laps},(_,i)=><i key={i} data-done={i<w.laps_completed}/>)}</div><div className={styles.twoMetrics}><Metric value={w.race_laps-w.laps_completed} label="laps from the flag"/><Metric value={w.best_position_held?'P'+w.best_position_held:'—'} label="best position that day"/></div></div></div>
  }
  return <div className={styles.recapChapter}><div className={styles.chapterLead}><p className={styles.chapterEyebrow}>{card.kicker}</p><h2 className={styles.recapHeadline}>{card.big}</h2><p className={styles.introNarrative}>{card.line}</p></div></div>
}
