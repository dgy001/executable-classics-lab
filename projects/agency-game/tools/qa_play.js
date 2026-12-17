async(page)=>{
  const names=['模式','剧情页','health','score','Agency','幕','剩余时间','逾期数','T1次数','T2次数','结局'];
  const read=()=>page.evaluate(ns=>Object.fromEntries(Object.values(window.__agencyVM.runtime.getTargetForStage().variables).filter(v=>ns.includes(v.name)).map(v=>[v.name,v.value])),names);
  const tap=async(k)=>{await page.keyboard.down(k);await page.waitForTimeout(100);await page.keyboard.up(k);};
  const start=Date.now();let last='',dir='',seen=[];let wi=0;
  const waypoints=[[125,-75],[125,90],[-125,90],[-125,-75]];
  while(Date.now()-start<35000){
    const st=await read();const key=st['模式']+'/'+st['剧情页']+'/'+st['幕'];
    if(key!==last){seen.push(st);last=key;}
    if(st['模式']==='战斗'){
      await page.keyboard.down('Space');
      const pos=await page.evaluate(()=>{const t=window.__agencyVM.runtime.targets.find(t=>t.isOriginal&&t.getName()==='Sprite1');return [t.x,t.y]});
      let [x,y]=waypoints[wi];
      if(Math.hypot(x-pos[0],y-pos[1])<22){wi=(wi+1)%4;[x,y]=waypoints[wi];}
      const d=Math.abs(x-pos[0])>Math.abs(y-pos[1])?(x>pos[0]?'ArrowRight':'ArrowLeft'):(y>pos[1]?'ArrowUp':'ArrowDown');
      if(d!==dir){if(dir)await page.keyboard.up(dir);await page.keyboard.down(d);dir=d;}
    }else{
      await page.keyboard.up('Space');if(dir){await page.keyboard.up(dir);dir='';}
      if(st['模式']==='暂停')await tap('p');
      if(st['模式']==='剧情'){
        await page.waitForTimeout(300);
        if(st['剧情页']==='休息')await tap('1');
        else if(st['剧情页']==='最终选择')break;
        else await tap('Space');
      }
      if(st['模式']==='结局'||st['模式']==='结局动画')break;
    }
    await page.waitForTimeout(130);
  }
  if(dir)await page.keyboard.up(dir);
  await page.keyboard.up('Space');
  let final=await read();
  if(final['模式']==='战斗'){await tap('p');await page.waitForTimeout(150);final=await read();}
  await page.evaluate(s=>{window.__qaTrace=(window.__qaTrace||[]).concat(s)},seen);
  await page.screenshot({path:'output/playwright/native-gameplay.png'});
  return {seen,final};
}
