"use client";
import {useState} from "react";
import {arbitration,cacheTrace} from "@/lib/traces";

function Cache(){
  const [ways,setWays]=useState(3);
  const [trace,setTrace]=useState("ABCADA");
  const [step,setStep]=useState(4);
  const list=trace.slice(0,step);
  const results=[cacheTrace(list,ways,true),cacheTrace(list,ways,false)];
  const diff=results[0].findIndex((v,i)=>v.hit!==results[1][i].hit);
  return <>
    <p>כל האותיות הן בלוקים שונים באותו סט. לפני הגישה הבאה, נסה לנחש מי ייצא מהמטמון.</p>
    <div className="lab-tabs">מספר דרכים {[2,3,4].map(n=><button key={n} aria-pressed={ways===n} onClick={()=>setWays(n)}>{n}</button>)}</div>
    <div className="trace-list" dir="ltr">{Array.from(trace,(v,i)=><button key={i} aria-label={"גישה "+(i+1)+" אל "+v} data-on={i<step} aria-current={i===step-1?"step":undefined} onClick={()=>setStep(i+1)}>{v}</button>)}</div>
    <div className="lab-tabs">
      <button disabled={!step} onClick={()=>setStep(step-1)}>חזור צעד</button>
      <button aria-pressed={true} disabled={step>=trace.length} onClick={()=>setStep(step+1)}>הבא {trace[step]}</button>
      <button onClick={()=>{setTrace("ABCADA");setWays(3);setStep(0)}}>מהתחלה</button>
    </div>
    <div aria-live="polite">{results.map((r,i)=>{
      const last=r.at(-1);
      return <div className="policy" key={i}>
        <div dir="ltr"><b>{i?"FIFO":"LRU"}</b> · {last?.hits??0}/{step} hits
          <span>{last ? last.hit?"Hit":"Miss":"—"}</span></div>
        <div key={ways+"-"+step} className="slots" dir="ltr">{Array.from({length:ways},(_,j)=>
          <b key={j} data-on={!!last && last.slots[j]===last.tag}>{last?.slots[j]??"·"}</b>)}</div>
        <small>{last?.victim ? "פונה הבלוק "+last.victim+". " : ""}{last?.slots.length===ways ? "הבא לפינוי משמאל · "+last.slots[0] : "יש מקום פנוי"}</small>
      </div>;
    })}</div>
    <p>בנה רצף משלך. כל לחיצה מוסיפה גישה אחרי הצעד הנוכחי ומחליפה את ההמשך.</p>
    <div className="lab-tabs" dir="ltr">{"ABCDE".split("").map(t=><button key={t} disabled={step>=24} onClick={()=>{setTrace(list+t);setStep(step+1)}}>{t}</button>)}<button onClick={()=>{setTrace("");setStep(0)}}>ניקוי</button></div>
    <div className="mission" data-hit={diff>=0}>{diff>=0 ? "✓ בתור "+(diff+1)+" התוצאות שונות. פגיעה ב־LRU מרעננת את סדר השימוש, וב־FIFO נשמר סדר הכניסה." : "אתגר · מצא רצף שמייצר פגיעה בשיטה אחת והחטאה בשנייה."}</div>
  </>;
}

function Arbiter(){
  const [requests,setRequests]=useState([7,7,7,7,7,7,7,7]);
  const fixed=arbitration(requests,false), round=arbitration(requests,true);
  const firstMiss=fixed.findIndex(t=>t.wait.some(n=>n>=3));
  return <>
    <p>לחץ על בקשות כדי להדליק ולכבות אותן. בכל מחזור אפשר להעניק שירות ללקוח אחד. בעדיפות קבועה לקוח 0 קודם, ובסבב מתחילים אחרי הזוכה הקודם.</p>
    <div dir="ltr" className="cycles">
      <b>clk</b>{requests.map((_,j)=><b key={j}>{j+1}</b>)}
      {[0,1,2].map(i=><div key={i}>
        <b>req{i}</b>{requests.map((mask,j)=><button key={j} aria-label={`לקוח ${i} במחזור ${j+1}`} aria-pressed={!!(mask & (1<<i))}
          onClick={()=>setRequests(requests.map((v,n)=>n===j?v^(1<<i):v))}>{(mask>>i)&1}</button>)}
      </div>)}
      {[fixed,round].map((stream,i)=><div key={i}><b>{i?"RR":"Fixed"}</b>
        {stream.map((r,j)=><span key={j} data-alert={r.wait.some(n=>n>=3)}>{r.winner??"·"}</span>)}
      </div>)}
    </div>
    <small>שתי השורות התחתונות מציגות את מספר הזוכה. נקודה מסמנת מחזור ללא בקשות.</small>
    <div className="lab-tabs"><button onClick={()=>setRequests(Array(8).fill(7))}>עומס מלא</button>
      <button onClick={()=>setRequests([1,3,6,7,4,0,7,3])}>בקשות משתנות</button>
      <button onClick={()=>setRequests(Array(8).fill(0))}>ניקוי</button></div>
    <div className="mission" role="status" data-hit={firstMiss<0 && requests.every(Boolean)}>
      {firstMiss>=0 ? `במחזור ${firstMiss+1} לקוח ${fixed[firstMiss].wait.indexOf(3)} כבר המתין שלושה מחזורים רצופים בשיטה הקבועה. המחזורים באדום מסמנים חריגה.`:
        requests.every(Boolean)?"✓ אין חריגות וכל המחזורים מנוצלים.":"אין חריגה, אבל יש מחזור ללא עבודה."}
    </div>
    <p>אתגר · השאר לפחות בקשה אחת בכל מחזור ומנע המתנה של שלושה מחזורים רצופים גם בשיטה הקבועה.</p>
  </>;
}

export function TraceLab({slug}:{slug:string}){
  const cache=slug==="comp-arch";
  if(!cache && slug!=="tachan") return null;
  return <details className="control-lab trace-lab">
    <summary className="lab-open"><span><b>{cache?"מעבדת מטמון":"מעבדת בוררות"}</b>
      <small>{cache?"אותו רצף גישות · LRU מול FIFO":"עדיפות קבועה מול סבב · מי מחכה יותר?"}</small></span><strong aria-hidden="true"/></summary>
    <div className="lab-controls exp">{cache?<Cache/>:<Arbiter/>}</div>
  </details>;
}
