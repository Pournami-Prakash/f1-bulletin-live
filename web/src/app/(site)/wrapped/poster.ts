import { shapeLine, surname, type Card, type WrappedStoryDriver } from '@/lib/wrapped'
export type PosterStyle='race'|'team'|'night'
export async function savePoster(driver:WrappedStoryDriver,style:PosterStyle,teamColor:string,award:string|null,flex:Card|null){
  await document.fonts.ready
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Poster rendering unavailable')
  const ink=style==='night'?'#f4f3ef':'#15151e'
  ctx.fillStyle=style==='team'?teamColor:style==='night'?'#15151e':'#f4f3ef';ctx.fillRect(0,0,1080,1350)
  if(style==='team'){ctx.fillStyle='#ffffff38';ctx.fillRect(0,0,1080,1350)}
  ctx.fillStyle=ink
  for(let x=0;x<18;x++)for(let y=0;y<2;y++)if((x+y)%2===0)ctx.fillRect(x*60,y*20,60,20)
  const display=getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim()||'sans-serif'
  const text=(value:string,x:number,y:number,size:number,font='sans-serif',max=950)=>{ctx.font=`${size}px ${font}`;ctx.fillText(value,x,y,max)}
  const wrap=(value:string,y:number)=>{ctx.font='27px sans-serif';let line='',row=0;for(const word of value.split(' ')){if(ctx.measureText(line+' '+word).width>950&&line){text(line,54,y+row*36,27);row++;line=word}else line+=(line?' ':'')+word}if(line)text(line,54,y+row*36,27)}
  text('F1 BULLETIN / WRAPPED 2026',54,92,21)
  text(surname(driver.name).toUpperCase(),50,260,170,display)
  text('THE SEASON, UNWRAPPED.',54,350,88,display)
  if(award)wrap(award,408)
  else text(driver.teams.join(' / '),54,408,25)
  const stats=[[driver.summary.wins,'GP WINS'],[driver.summary.podiums,'PODIUMS'],[driver.summary.points,'CHAMPIONSHIP POINTS']]
  stats.forEach(([value,label],i)=>{text(String(value),54+i*330,565,116,display);text(String(label),54+i*330,606,20)})
  text('EVERY GRAND PRIX FINISH',54,690,22)
  const shape=shapeLine(driver.shape),last=Math.max(...shape.map(p=>p.round),1),x=(round:number)=>90+(round-1)/Math.max(last-1,1)*915,y=(position:number)=>740+(position-1)/21*215
  ctx.strokeStyle=ink;ctx.globalAlpha=.2;ctx.lineWidth=1
  for(const p of [1,10,20]){ctx.beginPath();ctx.moveTo(90,y(p));ctx.lineTo(1005,y(p));ctx.stroke()}
  ctx.globalAlpha=1;ctx.lineWidth=5;ctx.strokeStyle=style==='night'?teamColor:ink;ctx.beginPath();let previous=0
  for(const p of shape){if(p.finish===null){previous=0;continue}if(previous&&p.round===previous+1)ctx.lineTo(x(p.round),y(p.finish));else ctx.moveTo(x(p.round),y(p.finish));previous=p.round}ctx.stroke();ctx.fillStyle=ink
  for(const p of shape){ctx.beginPath();ctx.arc(x(p.round),p.finish===null?982:y(p.finish),p.finish===null?4:5,0,Math.PI*2);ctx.fill()}
  for(const p of [1,10,20])text('P'+p,27,y(p)+7,18)
  text('R1',90,1023,18);text('R'+last,950,1023,18)
  text('Gaps = races not finished. Grand Prix results only.',54,1064,19)
  if(flex){text(flex.big,54,1145,70,display);wrap(flex.line+' · '+flex.kicker,1192)}else wrap(driver.summary.classified+' classified finishes from '+driver.summary.starts+' starts.',1150)
  text('R1–'+last+' SNAPSHOT / Points include sprints.',54,1280,18)
  text('f1bulletin.pournamiprakash.dev/wrapped',54,1320,21)
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Export failed')),'image/png'))
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=driver.slug+'-wrapped-2026.png';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
