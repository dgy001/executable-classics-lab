async(page)=>{
  const read=()=>page.evaluate(()=>Object.fromEntries(Object.values(window.__agencyVM.runtime.getTargetForStage().variables).map(v=>[v.name,v.value])));
  const set=kv=>page.evaluate(kv=>{const st=window.__agencyVM.runtime.getTargetForStage();for(const [k,x]of Object.entries(kv))Object.values(st.variables).find(v=>v.name===k).value=x;},kv);
  const tap=async(k)=>{await page.keyboard.down(k);await page.waitForTimeout(100);await page.keyboard.up(k);};
  const wait=async(key,value,time=6000)=>{const t=Date.now();while(Date.now()-t<time){if(String((await read())[key])===String(value))return;await page.waitForTimeout(100);}throw Error('Timeout '+key+'='+value);};
  const start=async()=>{await page.evaluate(()=>window.__agencyVM.greenFlag());await page.waitForTimeout(400);};
  const final=async()=>{
    const t=Date.now();
    while(Date.now()-t<25000){
      const st=await read();
      if(st['剧情页']==='最终选择')return;
      if(st['模式']==='战斗'){await set({'剩余秒':.01,health:6});}
      else if(st['模式']==='剧情'){
        await page.waitForTimeout(260);await tap(st['剧情页']==='休息'?'2':'Space');
      }
      await page.waitForTimeout(120);
    }
    throw Error('Cannot reach final choice '+JSON.stringify(await read()));
  };
  let results={};
  await start();await final();await set({score:40,Agency:5,'经验':100});await page.waitForTimeout(300);await tap('1');await wait('模式','结局');
  results.scholarship=(await read())['结局'];if(results.scholarship!=='奖学金')throw Error('Scholarship guard failed');
  await tap('r');await wait('剧情页','开场');await final();await set({score:0,Agency:1,'经验':0});await page.waitForTimeout(300);await tap('1');await wait('模式','结局');
  results.insufficientScore=(await read())['结局'];if(results.insufficientScore!=='落选')throw Error('Score gate failed');
  await page.evaluate(r=>{window.__qaOther=r},results);
  return results;
}
