"use client";

import {useSyncExternalStore} from "react";
import {localDay} from "@/lib/quiz";

function subscribe(update:()=>void) {
  window.addEventListener("pageshow",update);
  window.addEventListener("storage",update);
  return ()=>{
    window.removeEventListener("pageshow",update);
    window.removeEventListener("storage",update);
  };
}

export function DailyProgress({slug,ids,date,score}:{
  slug:string;ids:string[];date:string;score:number|null;
}) {
  const progress=useSyncExternalStore(subscribe,()=>{
    try {
      const draft=JSON.parse(localStorage.getItem("study:daily:"+slug) || "null");
      if(draft?.deck===date+"/"+ids.join(",") && Array.isArray(draft.answers) &&
         draft.answers.length<ids.length && localDay()===date) return Number(draft.answers.length);
    } catch { /* Saving a draft is optional. */ }
    return 0;
  },()=>0);
  return <>
    <span className="daily-track" aria-hidden>{ids.map((id,i)=><i key={id} data-lit={score!==null || i<progress}/>)}</span>
    <span>{score!==null ? `✓ ${score} מתוך ${ids.length} נכונות · לקורס`
      : progress ? `להמשיך משאלה ${progress+1} מתוך ${ids.length} ←`
      : `${ids.length} שאלות · להתחלה ←`}</span>
  </>;
}
