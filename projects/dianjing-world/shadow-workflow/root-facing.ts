// A change of facing is discrete. Interpolating +1 to -1 collapses the whole
// puppet to zero width halfway through the turn, including its hand anchors.
export function splitRootFacing<T extends {offset:number;transform:string}>(frames:T[]):{motion:T[];turns:Array<{offset:number;sign:number}>} {
  const signs=frames.map(f=>Number(f.transform.match(/scaleX\(\s*(-?[\d.]+)\s*\)/)?.[1]??1)<0?-1:1);
  const turns=frames.length?[{offset:frames[0].offset,sign:signs[0]}]:[];
  for(let i=1;i<frames.length;i++)if(signs[i]!==signs[i-1])turns.push({offset:(frames[i-1].offset+frames[i].offset)/2,sign:signs[i]});
  return {motion:frames.map(f=>({...f,transform:f.transform.replace(/scaleX\(\s*(-?[\d.]+)\s*\)/g,(_,value)=>`scaleX(${Math.abs(Number(value))})`)})),turns};
}
