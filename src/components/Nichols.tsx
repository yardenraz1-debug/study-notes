"use client";
import {useId,useMemo,useState} from "react";
import {contour,nichols,response} from "@/lib/curves";

const baseline=response(40,false,false);
const fmt=(n:number)=>Number.isFinite(n)?n.toFixed(2):"∞";
type Point={phase:number;gain:number};
const presets=["מקורי","מסנן רעש","מסנן וקידום"];

function axes(focus:boolean) {
  const x=(angle:number)=>36+302*(angle+(focus?220:270))/(focus?130:180);
  const y=(gain:number)=>focus?136-113*gain/18:136-113*gain/60;
  function path(pts:Point[]) {
    return pts.map((p,i)=>(i===0 || Math.abs(p.phase-pts[i-1].phase)>180?"M":"L")+x(p.phase).toFixed(2)+" "+y(p.gain).toFixed(2)).join("");
  }
  return {x,y,path};
}
const levels=[-12,-6,-3,1,3,6,12].map(db=>{
  const points=contour(db);
  return {db,full:axes(false).path(points),zoom:axes(true).path(points)};
});
export function Nichols(){
  const [k,setK]=useState(40);
  const [stage,setStage]=useState(2);
  const [focus,setFocus]=useState(false);
  const [freq,setFreq]=useState<number|null>(null);
  const [level,setLevel]=useState(3);
  const [compare,setCompare]=useState(true);
  const id=useId();
  const data=useMemo(()=>response(k,stage>0,stage===2),[k,stage]);
  const cursor=nichols(freq??data.cross.w,k,stage>0,stage===2);
  const {x,y,path}=axes(focus);
  const grid=levels.map(l=>({...l,d:focus?l.zoom:l.full}));
  function probe(svg:SVGSVGElement,cx:number,cy:number){
    const r=svg.getBoundingClientRect(), px=(cx-r.left)*360/r.width,py=(cy-r.top)*278/r.height;
    const distance=(p:Point)=>(x(p.phase)-px)**2+(y(p.gain)-py)**2;
    setFreq(data.points.reduce((a,b)=>distance(a)<distance(b)?a:b).w);
  }
  const inView=x(cursor.phase)>=36 && x(cursor.phase)<=338 && y(cursor.gain)>=23 && y(cursor.gain)<=249;
  return <div className="exp nichols">
    <div className="lab-tabs">{presets.map((n,i)=><button key={i} aria-pressed={stage===i}
      onClick={()=>{setStage(i);setFreq(null)}}>{n}</button>)}</div>
    <div className="lab-model" dir="ltr">L₀(s) = {k}/[s(s+4)]{stage>0?" · Cₙ":""}{stage===2?" · Lead":""}</div>
    <div className="scope-box">
      <div className="scope" dir="ltr">
        <div><b>|L| · dB</b><output>|T| = {fmt(cursor.closed)} dB</output></div>
        <svg viewBox="0 0 360 278" role="img" aria-label="ניקולס, הגבר מול פאזה"
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);probe(e.currentTarget,e.clientX,e.clientY)}}
          onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))probe(e.currentTarget,e.clientX,e.clientY)}}>
          <defs><clipPath id={id}><rect x="36" y="23" width="302" height="226"/></clipPath></defs>
          {(focus?[-220,-180,-150,-120,-90]:[-270,-240,-210,-180,-150,-120,-90]).map(v=><g key={v}>
            <path d={`M${x(v)} 23V249`} stroke={v===-180?"#94acbf":"#2e455e"}/><text x={x(v)} y="266" textAnchor="middle">{v}°</text></g>)}
          {(focus?[-18,-12,-6,0,6,12,18]:[-60,-40,-20,0,20,40,60]).map(v=><g key={v}>
            <path d={`M36 ${y(v)}H338`} stroke={v===0?"#94acbf":"#2e455e"}/><text x="29" y={y(v)+4} textAnchor="end">{v}</text></g>)}
          <g clipPath={`url(#${id})`} fill="none">
            {grid.map(l=><path key={l.db} d={l.d} stroke={level===l.db?"#bca0ff":"#496079"} strokeWidth={level===l.db?1.8:.85}/>)}
            {compare && <path d={path(baseline.points)} stroke="#ffc178" strokeWidth="1.8" strokeDasharray="5 4"/>}
            <path d={path(data.points)} stroke="#65ead1" strokeWidth="2.4"/>
            <path d={`M${x(-180)} 136 H${x(data.cross.phase)}`} stroke="#f7b05b" strokeWidth="3"/>
            <path d={`M${x(-180)-5} 136h10m-5 -5v10`} stroke="#ff747a" strokeWidth="2.6"/>
            <circle cx={x(cursor.phase)} cy={y(cursor.gain)} r="5" fill="#65ead1" stroke="white" strokeWidth="2"/>
          </g>
        </svg>
      </div>
      <div className="lab-readout" dir="ltr"><b>ω = {fmt(cursor.w)} rad/s</b><span>{fmt(cursor.phase)}° · {fmt(cursor.gain)} dB</span></div>
      <input aria-label="תדר בניקולס" type="range" dir="ltr" min={-2} max={3} step={.001} value={Math.log10(cursor.w)} onChange={e=>setFreq(10**Number(e.target.value))}/>
      {!inView && <small style={{color:"#ffeea0"}}>הסמן מחוץ לחלון. לחץ על חציה כדי לחזור.</small>}
    </div>
    <div className="lab-metrics" dir="ltr"><span>PM {fmt(data.pm)}°</span><span>GM {fmt(data.gm)} dB</span><span>Peak {fmt(data.peak.closed)} dB</span></div>
    <div className="lab-tabs">
      <button onClick={()=>setFreq(null)}>חציה</button><button onClick={()=>setFreq(data.peak.w)}>שיא</button>
      <button onClick={()=>setFreq(data.band.w)}>רוחב סרט</button>
      <button aria-pressed={focus} onClick={()=>setFocus(!focus)}>{focus?"גרף מלא":"זום ליד ‎−180°"}</button>
    </div>
    <label className="dial"><span>הגבר K</span><b>{k}</b><input type="range" dir="ltr" min="10" max="85" value={k} onChange={e=>setK(+e.target.value)}/></label>
    <label className="contour-select">קו גובה סגול של החוג הסגור
      <select dir="ltr" value={level} onChange={e=>setLevel(+e.target.value)}>{levels.map(l=><option key={l.db} value={l.db}>{l.db} dB</option>)}</select>
    </label>
    <label className="baseline-toggle"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> השווה למקור המקווקו (K = 40)</label>
    <p>גרור את הסמן על העקומה הירוקה. המרחק האופקי מהפלוס האדום עד לחציית 0 dB הוא שולי הפאזה. לחץ על שיא כדי למדוד את ההגבר המרבי של החוג הסגור.</p>
    <details><summary>מה הוספנו לחוג?</summary>
      <p dir="ltr">Cₙ(s) = 57.3 / (s + 57.3)<br/>Lead(s) = (1 + 0.0564s) / (1 + 0.00513s)<br/>T = L / (1 + L)</p>
      <p>מסנן הרעש מוסיף פיגור פאזה. רשת הקידום מפצה עליו. הקדם־מסנן בכניסה אינו חלק מהחוג הפתוח.</p>
    </details>
    <div className="mission" data-hit={data.pm>=45 && data.peak.closed<=2}>
      <b role="status">{data.pm>=45 && data.peak.closed<=2?"✓ הצלחת":"אתגר"}</b> · השג שולי פאזה של לפחות 45° ושיא של עד 2 dB. מה קורה לתדר החציה כשמקטינים את ההגבר?
    </div>
    <small>Loop Shaping · איור 7 בעמ׳ 15 ודוגמה 10.1 בעמ׳ 20</small>
  </div>;
}
