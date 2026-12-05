'use client'
import { useId, useState } from 'react'
import { raceName, type WrappedStoryDriver, type WrappedRound } from '@/lib/wrapped'
import styles from './wrapped.module.css'

export default function SeasonChart({driver,rounds,initialRound,forecast=false}:{driver:WrappedStoryDriver;rounds:WrappedRound[];initialRound?:number;forecast?:boolean}){
  const id=useId(),[metric,setMetric]=useState<'finish'|'points'>('finish')
  const [selected,setSelected]=useState(Math.max(0,initialRound?driver.shape.findIndex(p=>p.round===initialRound):driver.shape.length-1))
  const point=driver.shape[selected],w=720,h=230,last=Math.max(...rounds.map(r=>r.round),1)
  const rows=driver.shape.reduce<(typeof driver.shape[number]&{total:number})[]>((out,p)=>[...out,{...p,total:(out.at(-1)?.total??0)+(p.points??0)}],[])
  const maximum=Math.max(...rows.map(r=>r.total),1)
  const x=(round:number)=>42+(round-1)/Math.max(last-1,1)*(w-62)
  const y=(value:number)=>metric==='finish'?20+(value-1)/21*170:190-value/maximum*170
  const valid=(status:string)=>['Finished','Lapped'].includes(status)
  let path='',prior=0
  for(const p of rows){if(metric==='finish'&&(!p.finish||!valid(p.status))){prior=0;continue}path+=(prior&&p.round===prior+1?'L':'M')+x(p.round)+','+y(metric==='finish'?p.finish!:p.total);prior=p.round}
  let predicted='',previous=0
  if(forecast)for(const p of driver.model.series){if(!p.predicted){previous=0;continue}predicted+=(previous&&p.round===previous+1?'L':'M')+x(p.round)+','+y(p.predicted);previous=p.round}
  if(!point)return <p>No Grand Prix results in this snapshot.</p>
  const expected=driver.model.series.find(p=>p.round===point.round)
  return <div className={styles.seasonPlot}>
    {!forecast&&<div className={styles.chartControls} role="group" aria-label="Season chart measure">{(['finish','points']as const).map(m=><button key={m} type="button" aria-pressed={metric===m} onClick={()=>setMetric(m)}>{m==='finish'?'Finishes':'Points'}</button>)}</div>}
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={forecast?'Model estimates and actual GP finishes by round':metric==='finish'?'Grand Prix finishing positions by round; gaps mark races not finished':'Cumulative Grand Prix points by round; sprint points excluded'}>
      {(metric==='finish'?[1,10,20]:[0,maximum/2,maximum]).map(n=><g key={n}><line x1="42" x2={w-20} y1={y(n)} y2={y(n)} stroke="currentColor" opacity=".15"/><text x="0" y={y(n)+5}>{metric==='finish'?'P'+n:Math.round(n)}</text></g>)}
      <line x1={x(point.round)} x2={x(point.round)} y1="12" y2="200" stroke="currentColor" opacity=".25"/>
      {forecast&&<path d={predicted} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="6 5" opacity=".5"/>}
      <path d={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
      {rows.map((p,i)=><circle key={p.round} cx={x(p.round)} cy={metric==='finish'?valid(p.status)&&p.finish?y(p.finish):202:y(p.total)} r={selected===i?6:3.5} fill="currentColor" opacity={metric==='finish'&&!valid(p.status) ? 0.4 : 1} onClick={()=>setSelected(i)}/>)}
      <text x="42" y="225">R1</text><text x={w-20} y="225" textAnchor="end">R{last}</text>
    </svg>
    <div className={styles.plotReadout} aria-live="polite"><b>{raceName(rounds,point.round)}</b><span>Grid {point.grid?'P'+point.grid:'—'}</span><span>{['Finished','Lapped'].includes(point.status)?'Finish P'+point.finish:point.status}</span><span>{point.points??'—'} GP pts</span>{forecast&&<span>Model P{expected?.predicted??'—'}</span>}</div>
    <label className={styles.raceSliderLabel} htmlFor={id}>Pick a race <span>Round {point.round}</span></label><input id={id} className={styles.storySlider} type="range" aria-label="Explore race results" min="0" max={Math.max(rows.length-1,0)} value={selected} onChange={e=>setSelected(Number(e.target.value))}/>
    <p className={styles.chartFootnote}>{forecast?'Solid: actual finish · Dashed: model estimate. Includes historical replays.':metric==='finish'?'Higher on the chart = better finish. Dots on the bottom line are races you didn’t finish.':'Grand Prix points, adding up race by race. Sprints not included.'}</p>
  </div>
}
