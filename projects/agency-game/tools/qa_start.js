async (page) => {
  const vars=()=>page.evaluate(()=>Object.fromEntries(Object.values(window.__agencyVM.runtime.getTargetForStage().variables).map(v=>[v.name,v.value])));
  const tap=async(k)=>{await page.keyboard.down(k);await page.waitForTimeout(120);await page.keyboard.up(k);};
  await tap('Space');
  await page.waitForTimeout(500);
  console.log('after first',await vars());
  await tap('Space');
  await page.waitForTimeout(600);
  await page.keyboard.down('Space');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(1800);
  await page.keyboard.up('Space');
  console.log('AI combat',await vars());
  await tap('p');
  await page.waitForTimeout(300);
  const a=await vars();
  await page.waitForTimeout(600);
  const b=await vars();
  console.log('pause',a['模式'],a['剩余秒'],b['剩余秒']);
  if(a['模式']!=='暂停'||a['剩余秒']!==b['剩余秒'])throw Error('Pause failed');
  await page.screenshot({path:'output/playwright/native-paused.png'});
  await tap('p');
  await page.keyboard.down('Space');
  await page.waitForTimeout(10000);
  await page.keyboard.up('Space');
  console.log('end intro',await vars());
}
