import test from "node:test";
import assert from "node:assert/strict";
import {dailyDeck,dailyScore,localDay} from "../src/lib/quiz";
import {response,contour} from "../src/lib/curves";
import {cacheTrace,arbitration} from "../src/lib/traces";

test("seven stable unique questions per course with fresh picks tomorrow",()=>{
  for(const n of [0,4,7,23,25,91]) {
    const qs=Array.from({length:n},(_,i)=>({id:String(i)}));
    const deck=dailyDeck(qs,"course","2026-12-18");
    assert.equal(new Set(deck.map(q=>q.id)).size,Math.min(7,n));
    assert.deepEqual(deck,dailyDeck(qs.slice().reverse(),"course","2026-12-18"));
    if(n>=14)assert.ok(dailyDeck(qs,"course","2026-12-19").every(q=>!deck.includes(q)));
  }
  assert.equal(localDay(new Date("2026-12-17T22:01Z")),"2026-12-18");
  assert.equal(localDay(new Date("2026-07-10T21:01Z")),"2026-07-11");
  const a={answers:[{question_id:"a",concept_key:null,correct:false}]};
  assert.equal(dailyScore(["a"],[a]),0);
  assert.equal(dailyScore(["b"],[a]),null);
  assert.equal(dailyScore(["a","b"],[a]),null);
});
test("Nichols example, margins and constant closed-loop magnitude",()=>{
  const r=response(40,true,true);
  assert.ok(Math.abs(r.cross.w-5.89)<.01);
  assert.ok(Math.abs(r.pm-45)<.06);
  assert.ok(Math.abs(r.gm-37.7)<.05);
  assert.ok(Math.abs(r.peak.closed-2.53)<.01);
  assert.ok(Math.abs(r.band.closed+3)<1e-6);
  assert.ok(Math.abs(response(40,false,false).peak.closed-4.44)<.01);
  for(const db of [-12,-6,-3,1,3,6,12]) for(const {phase,gain} of contour(db)){
    const m=10**(gain/20);
    const closed=20*Math.log10(m/Math.sqrt(1+m*m+2*m*Math.cos(phase*Math.PI/180)));
    assert.ok(Math.abs(closed-db)<1e-8);
  }
});
test("cache hit order and fairness",()=>{
  const lru=cacheTrace("ABCADA",3,true),fifo=cacheTrace("ABCADA",3,false);
  assert.equal(lru[4].victim,"B");assert.equal(fifo[4].victim,"A");
  assert.ok(lru[5].hit && !fifo[5].hit);
  assert.deepEqual(arbitration([7,7,0,7,7],true).map(x=>x.winner),[0,1,undefined,2,0]);
  assert.deepEqual(arbitration([7,7,7],false)[2].wait,[0,3,3]);
  for(let n=0;n<512;n++)assert.ok(arbitration([n&7,(n>>3)&7,(n>>6)&7],true).every(r=>Math.max(...r.wait)<=2));
});
