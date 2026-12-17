const fs = require('fs');
const path = require('path');
const Packager = require('@turbowarp/packager');

async function main() {
  const root = path.resolve(__dirname, '..');
  const project = await Packager.loadProject(fs.readFileSync(path.join(root,'output','AI创新班_完整版.sb3')));
  const packager = new Packager.Packager();
  packager.project = project;
  packager.options.autoplay = true;
  packager.options.framerate = 30;
  packager.options.compiler.enabled = false;
  packager.options.app.windowTitle = 'AI创新班 · Agency';
  packager.options.app.packageName = 'ai-class-agency';
  packager.options.appearance.background = '#15202b';
  packager.options.appearance.accent = '#e9c771';
  packager.options.loadingScreen.text = '正在进入AI创新班……';
  packager.options.controls.greenFlag.enabled = true;
  packager.options.controls.fullscreen.enabled = true;
  packager.options.custom.js = 'window.__agencyVM = scaffolding.vm;';
  const result = await packager.package();
  const file = path.join(root,'output','AI创新班_双击开始.html');
  fs.writeFileSync(file,result.data);
  console.log(JSON.stringify({file,bytes:result.data.length,type:result.type}));
}
main().catch(err => { console.error(err); process.exit(1); });
