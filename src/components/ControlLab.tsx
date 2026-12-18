"use client";

import { Nichols } from "./Nichols";
import { useState, useId } from "react";
import { loop, step, inverse } from "@/lib/curves";

type PlotProps = {
  fn:(x:number)=>number; reference?:(x:number)=>number;
  unit:string; time?:number; ticks:number[]; mark:number;
  cursor:number; select:(x:number)=>void;
};
const fmt=(n:number)=>Number(n.toFixed(2));
function Plot({fn,reference,unit,time,ticks,mark,cursor,select}:PlotProps) {
  const id=useId();
  const x=(u:number)=>42+300*u;
  const arg=(u:number)=>time ? time*u : 10**(3*u-1);
  const y=(v:number)=>12+106*(ticks[0]-v)/(ticks[0]-ticks[ticks.length-1]);
  const line=(f:(v:number)=>number)=>Array.from({length:241},(_,i)=>{
    const u=i/240;
    return (i?"L":"M")+fmt(x(u))+","+fmt(y(f(arg(u))));
  }).join(" ");
  const value=fn(arg(cursor));
  const probe=(svg:SVGSVGElement,clientX:number)=>{
    const r=svg.getBoundingClientRect();
    select(Math.max(0,Math.min(1,((clientX-r.left)*360/r.width-42)/300)));
  };
  return <div dir="ltr" className="scope">
    <div><b>{unit}</b><output>{fmt(value)}</output></div>
    <svg viewBox="0 0 360 144" role="img" aria-label={unit+" "+fmt(value)}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);probe(e.currentTarget,e.clientX)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))probe(e.currentTarget,e.clientX)}}>
      <defs><clipPath id={id}><rect x="41" y="9" width="303" height="112"/></clipPath></defs>
      {ticks.map(v=><g key={v}><path d={`M42 ${y(v)}H342`} stroke={v===mark?"#92adbf":"#324860"} strokeDasharray={v===mark?"4 3":""}/>
        <text x="35" y={y(v)+4} textAnchor="end">{v}</text></g>)}
      {(time?[0,.25,.5,.75,1]:[0,1/3,2/3,1]).map(u=><g key={u}>
        <path d={`M${x(u)} 12V118`} stroke="#324860"/><text x={x(u)} y="135" textAnchor="middle">{fmt(arg(u))}</text>
      </g>)}
      <g clipPath={`url(#${id})`} fill="none">
        {reference && <path d={line(reference)} stroke="#ffc178" strokeWidth="1.7" strokeDasharray="5 4"/>}
        <path d={line(fn)} stroke="#65ead1" strokeWidth="2.4"/>
        <path d={`M${x(cursor)} 10V119`} stroke="#edf6ff" strokeDasharray="3 3"/>
        <circle cx={x(cursor)} cy={y(value)} r="4.2" fill="#65ead1" stroke="#fff" strokeWidth="1.6"/>
      </g>
    </svg>
  </div>;
}

function Dial({label,value,min,max,delta=1,update,unit=""}:{
  label:string; value:number; min:number; max:number; delta?:number; update:(v:number)=>void; unit?:string
}) {
  return <label className="dial"><span>{label}</span><bdi dir="ltr">{fmt(value)} {unit}</bdi>
    <input type="range" dir="ltr" min={min} max={max} step={delta} value={value}
      onChange={e=>update(Number(e.target.value))}/></label>;
}

const names=["בודה והשהיה","ריסון","אפס ימני","ניקולס"];
function Experiment({mode}:{mode:number}) {
  const [k,setK]=useState(40);
  const [delay,setDelay]=useState(0);
  const [z,setZ]=useState(.45);
  const [a,setA]=useState(1);
  const [freeze,setFreeze]=useState<[number,number]|null>(null);
  const [u,setU]=useState<number|null>(null);
  const [hint,setHint]=useState(false);
  const l=loop(k,delay);
  const old=freeze && loop(...freeze);
  const bode=mode===0, damp=mode===1;
  const t=damp?14:8;
  const peak=z===1?0:100*Math.exp(-Math.PI*z/Math.sqrt(1-z*z));
  const target=bode?(Math.log10(l.cross)+1)/3:damp?(z===1?1:Math.min(1,Math.PI/Math.sqrt(1-z*z)/t)):1/(1+a)/t;
  const cursor=u??target;
  const probe={cursor,select:setU};
  const hit=bode?Math.abs(l.margin-45)<=1:damp?peak<=5 && z<1:inverse(a,1/(1+a))>=-.05;
  const task=bode?"כוון את שולי הפאזה ל־45° (±1°).":damp?"מצא ריסון קטן מ־1 עם תגובת יתר של עד 5%.":"הזז את האפס עד שעומק הירידה יהיה לכל היותר 5%.";
  return <div className="exp">
    <div className="lab-model" dir="ltr">{bode?<>L(s) = {k}e<sup>−{fmt(delay/1000)}s</sup> / [s(s + 4)]</>:damp?<>G(s) = 1 / (s² + {fmt(2*z)}s + 1)</>:<>G(s) = (1 − s/{a}) / (s + 1)²</>}</div>
    <div className="scope-box">
      {bode ? <>
        <Plot {...probe} fn={l.gain} reference={old?.gain ?? undefined} unit="|L| · dB" ticks={[60,40,20,0,-20,-40,-60,-80]} mark={0}/>
        <Plot {...probe} fn={l.phase} reference={old?.phase ?? undefined} unit="∠L · °" ticks={delay || freeze?.[1]?[-90,-135,-180,-225,-270,-315,-360]:[-90,-120,-150,-180]} mark={-180}/>
      </> : <Plot {...probe} fn={damp?v=>step(z,v):v=>inverse(a,v)} unit="y(t)" time={t}
        reference={v=>step(1,v)} ticks={damp?[1.8,1.5,1,.5,0]:[1,.5,0,-.5,-1]} mark={1}/>}
      <div className="lab-readout" dir="ltr">
        <b>{bode?"ω = "+fmt(10**(3*cursor-1))+" rad/s":(damp?"ωₙt = ":"t = ")+fmt(cursor*t)+(damp?"":" s")}</b>
        <button onClick={()=>setU(null)}>{bode?"לחציה":damp?z===1?"לסוף":"לשיא":"למינימום"}</button>
      </div>
      <input aria-label="מיקום הסמן בגרף" dir="ltr" type="range" min="0" max="1" step=".001" value={cursor} onChange={e=>setU(+e.target.value)}/>
    </div>
    <div className="lab-metrics" dir="ltr">{bode?<><span>ω<sub>co</sub> = {fmt(l.cross)} rad/s</span><span>PM = {fmt(l.margin)}°</span></>:damp?<><span>M<sub>p</sub> = {fmt(peak)}%</span><span>ζ = {z}</span></>:<><span>y<sub>min</sub> = {fmt(inverse(a,1/(a+1)))}</span><span>t<sub>min</sub> = {fmt(1/(a+1))} s</span></>}</div>
    {bode?<><Dial label="הגבר K" value={k} min={6} max={100} update={setK}/>
      <Dial label="השהיה τ" value={delay} min={0} max={30} update={setDelay} unit="ms"/>
      <button className="freeze" onClick={()=>setFreeze(freeze?null:[k,delay])}>{freeze?"הסרת ההשוואה":"שמירת העקומות להשוואה"}</button>
    </>:damp?<Dial label="מקדם ריסון ζ" value={z} min={.1} max={1} delta={.01} update={setZ}/>:<Dial label="מיקום האפס a" value={a} min={.5} max={6} delta={.1} update={setA}/>}
    <p>{bode?(freeze?"הקו הכתום המקווקו מציג את המצב ששמרת. ":"")+"גרור את הקו הלבן בשני הגרפים. הגדל את ההשהיה ושים לב שההגבר נשאר קבוע בזמן שהפאזה יורדת.":damp?"הקו המקווקו מציג ריסון קריטי. השווה את זמן העלייה ואת החריגה מעל ערך היעד.":"הקו המקווקו מציג את אותה מערכת ללא האפס. האפס הימני גורם למוצא לנוע בהתחלה בכיוון ההפוך."}</p>
    <div className="mission" data-hit={hit}><b role="status">{hit?"✓ הצלחת":"אתגר"}</b> · {task}
      <button aria-expanded={hint} onClick={()=>setHint(!hint)}>{hint?"הסתר":"רמז"}</button>
      {hint && <p>{bode?"אפס את ההשהיה. ב־4 רדיאנים לשנייה הקוטב מוסיף פיגור של 45°. נסה להזיז לשם את החציה.":damp?"נסה את הסביבה של 0.7. ריסון גבוה יותר מקטין את תגובת היתר.":"ככל שהאפס רחוק יותר מהראשית, השפעתו על התגובה קטנה."}</p>}
    </div>
    <small>עיבוד לפי Loop Shaping · {bode?"איור 4, עמ׳ 10 והשהיה בעמ׳ 24":damp?"איור 1, עמ׳ 4":"איור 9, עמ׳ 21"}</small>
  </div>;
}

export function ControlLab() {
  const [mode,setMode]=useState(0);
  const [reset,setReset]=useState(0);
  const [open,setOpen]=useState(false);
  return <section className="control-lab">
    <button className="lab-open" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <svg width="56" height="38" viewBox="0 0 56 38" aria-hidden="true"><path d="M2 29H54M2 12H54" stroke="#648499" strokeDasharray="3 3"/><path d="M2 32C9 32 8 1 17 5S24 25 33 20S38 12 54 14" stroke="#65ead1" fill="none" strokeWidth="2.5"/></svg>
      <span><b>מעבדת משוב</b><small>בודה, ניקולס, ריסון ואפס ימני</small></span><strong>{open?"−":"＋"}</strong>
    </button>
    {open && <div className="lab-controls">
      <div className="lab-tabs">{names.map((n,i)=><button key={n} aria-pressed={i===mode} onClick={()=>setMode(i)}>{n}</button>)}
        <button onClick={()=>setReset(reset+1)}>איפוס</button></div>
      {mode===3 ? <Nichols key={reset}/> : <Experiment key={mode+"-"+reset} mode={mode}/>}
    </div>}
  </section>;
}
