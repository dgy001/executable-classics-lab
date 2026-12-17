// A lower-leg bounding box is not a foot landmark after the puppet rotates.
// Locate two opaque points across the actual sole, in the skin's own canvas.
export function soleLandmarks(data:Uint8Array,width:number,height:number,channels:number,kneeY:number,owns:(pixel:number)=>boolean):{toe:{x:number;y:number};heel:{x:number;y:number}}|undefined {
 let bottom=-1;
 for(let y=height-1;y>kneeY&&bottom<0;y--)for(let x=0;x<width;x++){
  const p=y*width+x;if(owns(p)&&data[p*channels+channels-1]>128){bottom=y;break;}
 }
 if(bottom<=kneeY)return;
 const depth=Math.max(3,Math.round((bottom-kneeY)*.08));
 let best:{y:number;left:number;right:number}|undefined;
 for(let y=Math.max(Math.ceil(kneeY),bottom-depth);y<=bottom;y++){
  let left=width,right=-1;
  for(let x=0;x<width;x++){const p=y*width+x;if(owns(p)&&data[p*channels+channels-1]>128){left=Math.min(left,x);right=x;}}
  if(right>left&&(!best||right-left>best.right-best.left))best={y,left,right};
 }
 if(!best)return;
 const candidates=[];
 for(let x=best.left;x<=best.right;x++){const p=best.y*width+x;if(owns(p)&&data[p*channels+channels-1]>128)candidates.push(x);}
 if(candidates.length<2)return;
 return {toe:{x:candidates[Math.floor((candidates.length-1)*.08)],y:best.y},heel:{x:candidates[Math.ceil((candidates.length-1)*.92)],y:best.y}};
}
