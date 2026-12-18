import test from "node:test";
import assert from "node:assert/strict";
import { loop, step, inverse } from "../src/lib/curves";

test("Figure 4 and delay at crossover", () => {
  const reference = loop(40,0);
  assert.ok(Math.abs(reference.cross-5.73)<.01);
  assert.ok(Math.abs(reference.margin-34.9)<.1);
  for(const k of [6,23,40,100]) {
    const first = loop(k,0), delayed = loop(k,30);
    assert.ok(Math.abs(first.gain(first.cross))<1e-10);
    assert.equal(first.cross,delayed.cross);
    assert.ok(Math.abs(first.margin-delayed.margin-first.cross*.03*180/Math.PI)<1e-9);
  }
});
test("Figures 1 and 9, peak and inverse response", () => {
  for(const z of [.1,.2,.45,.7,.99,1]) {
    assert.equal(step(z,0),0);
    assert.ok(Math.abs(step(z,200)-1)<1e-7);
    if(z<1) {
      const t=Math.PI/Math.sqrt(1-z*z);
      assert.ok(Math.abs(step(z,t)-1-Math.exp(-z*t))<1e-9);
    }
  }
  for(const a of [.5,1,3,6]) {
    const t=1/(a+1);
    assert.equal(inverse(a,0),0);
    assert.ok(inverse(a,t)<0 && inverse(a,t)<inverse(a,t-.01) && inverse(a,t)<inverse(a,t+.01));
  }
});
