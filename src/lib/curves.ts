// Loop Shaping, figures 1, 4 and 9. Frequency is in rad/s, delay in ms.
export function loop(k: number, delay: number) {
  const cross = Math.sqrt(Math.sqrt(64+k*k)-8);
  const gain = (w:number) => 20*Math.log10(k/(w*Math.hypot(w,4)));
  const phase = (w:number) => -90-(Math.atan(w/4)+w*delay/1000)*180/Math.PI;
  return {cross, gain, phase, margin:180+phase(cross)};
}
export function step(z:number, t:number) {
  if(z===1) return 1-(1+t)*Math.exp(-t);
  const b=Math.sqrt(1-z*z);
  return 1-Math.exp(-z*t)*(Math.cos(b*t)+z*Math.sin(b*t)/b);
}
export function inverse(a:number,t:number) {
  return 1-(1+t+t/a)*Math.exp(-t);
}

// Figure 7 and Example 10.1. Noise filter 57.3/(s+57.3), lead zero/pole in seconds.
export function nichols(w:number,k:number,filtered:boolean,lead:boolean) {
  const g = k / (w*Math.hypot(w,4)) / (filtered?Math.hypot(1,w/57.3):1)
    * (lead?Math.hypot(1,w*.0564)/Math.hypot(1,w*.00513):1);
  const angle = -Math.PI/2-Math.atan(w/4)-(filtered?Math.atan(w/57.3):0)
    +(lead?Math.atan(.0564*w)-Math.atan(.00513*w):0);
  return {w,phase:angle*180/Math.PI,gain:20*Math.log10(g),
    closed:20*Math.log10(g/Math.hypot(1+g*Math.cos(angle),g*Math.sin(angle)))};
}

export function response(k:number,filtered:boolean,lead:boolean) {
  const at=(w:number)=>nichols(w,k,filtered,lead);
  const points=Array.from({length:601},(_,j)=>at(10**(-2+5*j/600)));
  const peak=points.reduce((a,b)=>a.closed>b.closed?a:b);
  function crossing(key:"phase"|"gain"|"closed",level:number) {
    let lo=.01, hi=1000;
    for(let i=0;i<45;i++) {
      const mid=Math.sqrt(lo*hi);
      if(at(mid)[key]>level) lo=mid; else hi=mid;
    }
    return at(hi);
  }
  const cross=crossing("gain",0);
  const gm=filtered?-crossing("phase",-180).gain:Infinity;
  return {points,peak,cross,pm:180+cross.phase,gm,band:crossing("closed",-3)};
}

// Constant |T| circles in the complex L plane, then unwrap around -180 degrees.
export function contour(db:number) {
  const m=10**(db/20), center=m*m/(1-m*m), radius=m/Math.abs(1-m*m);
  return Array.from({length:721},(_,i)=>{
    const t=i*Math.PI/360, re=center+radius*Math.cos(t), im=radius*Math.sin(t);
    const a=Math.atan2(im,re)*180/Math.PI;
    return {phase:a>0?a-360:a,gain:20*Math.log10(Math.hypot(re,im))};
  });
}
