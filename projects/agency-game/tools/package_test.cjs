const fs=require('fs');
const path=require('path');
const P=require('@turbowarp/packager');
(async()=>{
  const p=new P.Packager();
  p.project=await P.loadProject(fs.readFileSync(path.join(__dirname,'../output/Scratch_Project_完成版.sb3')));
  p.options.autoplay=true;
  p.options.compiler.enabled=false;
  p.options.custom.js='window.__agencyVM=scaffolding.vm;';
  p.options.app.windowTitle='Scratch 项目验证';
  p.options.controls.greenFlag.enabled=true;
  const r=await p.package();
  fs.writeFileSync(path.join(__dirname,'../output/native-test.html'),r.data);
  console.log('Test player ready');
})().catch(e=>{console.error(e);process.exit(1)});
