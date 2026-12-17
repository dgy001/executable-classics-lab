async(page)=>{
  const read=()=>page.evaluate(()=>Object.fromEntries(Object.values(window.__agencyVM.runtime.getTargetForStage().variables).map(v=>[v.name,v.value])));
  const tap=async(k)=>{await page.keyboard.down(k);await page.waitForTimeout(120);await page.keyboard.up(k);};
  await page.evaluate(()=>window.__agencyVM.greenFlag());await page.waitForTimeout(500);
  await tap('Space');await page.waitForTimeout(350);await tap('Space');await page.waitForTimeout(500);
  const ready=await read();if(ready['模式']!=='战斗')throw Error('Not ready for failure test');
  await page.evaluate(()=>{const s=window.__agencyVM.runtime.getTargetForStage();Object.values(s.variables).find(v=>v.name==='health').value=0;});
  const start=Date.now();
  while(Date.now()-start<32000){if((await read())['模式']==='结局')break;await page.waitForTimeout(200);}
  const end=await read();if(end['结局']!=='没能坚持'||end['模式']!=='结局')throw Error('Failure ending did not complete');
  await tap('r');await page.waitForTimeout(500);
  const reset=await read();if(reset['剧情页']!=='开场'||Number(reset.health)!==6)throw Error('Failure restart failed');
  const report={failureEnding:true,failureRestart:true};
  await page.evaluate(r=>{window.__qaFailure=r},report);
  return report;
}
