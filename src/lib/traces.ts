// A single cache set. Oldest (or least recently used) at the left.
export function cacheTrace(sequence:string, ways:number, lru:boolean) {
  const set:string[]=[];
  let hits=0;
  return Array.from(sequence,tag=>{
    const i=set.indexOf(tag);
    const hit=i>=0;
    if(hit) hits++;
    const victim=!hit && set.length===ways ? set.shift():undefined;
    if(hit && lru) set.splice(i,1);
    if(!hit || lru) set.push(tag);
    return {tag,hit,victim,hits,slots:[...set]};
  });
}

// Three clients, one grant per clock. Rotate only after a successful grant.
export function arbitration(masks:number[], rotate:boolean) {
  let first=0;
  const wait=[0,0,0];
  return masks.map(mask=>{
    const winner=[0,1,2].map(i=>(first+i)%3).find(i=>mask & (1<<i));
    if(rotate && winner!==undefined) first=(winner+1)%3;
    for(let i=0;i<3;i++) wait[i]=i!==winner && (mask & (1<<i)) ? wait[i]+1 : 0;
    return {winner,wait:[...wait],first};
  });
}
