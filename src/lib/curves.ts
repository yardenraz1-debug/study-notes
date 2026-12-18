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
