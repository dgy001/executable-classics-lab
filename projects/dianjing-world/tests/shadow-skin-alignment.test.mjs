import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {alignSkinToRig} from '../shadow-workflow/skin-alignment.ts';
import {constrainSkinToRig} from '../shadow-workflow/index.ts';

const manifest = () => ({templateId:'alignment-test',canvas:{width:240,height:160},parts:[
  {id:'body',label:'身体',maskSvg:'<ellipse cx="115" cy="70" rx="60" ry="28"/>'},
  {id:'head',label:'头',maskSvg:'<path d="M163 59L204 40L225 45L222 63L173 79Z"/>'},
  {id:'rear',label:'后足',maskSvg:'<path d="M65 77L92 87L55 133L18 140L22 128L49 118Z"/>'},
  {id:'front',label:'前足',maskSvg:'<path d="M144 81L162 76L196 115L220 126L219 137L182 130Z"/>'},
]});
async function art(m, transform='', missing='') {
  return sharp(Buffer.from(`<svg width="240" height="160"><g fill="#94652c" transform="${transform}">${m.parts.filter(p=>p.id!==missing).map(p=>p.maskSvg).join('')}</g></svg>`)).png().toBuffer();
}

test('aligns a recentered puppet without replacing or losing its head and feet', async () => {
  const m=manifest(), bytes=await art(m,'translate(-6 4) scale(.89 .96)');
  const result=await alignSkinToRig(bytes,m);
  assert.ok(result.alignment.overlapAfter > .94);
  assert.ok(result.alignment.overlapAfter > result.alignment.overlapBefore + .1);
  const fitted=await constrainSkinToRig(result.bytes,m);
  assert.equal(fitted.audit.passed,true);
  for(const coverage of Object.values(fitted.audit.partCoverage)) assert.ok(coverage>.85);
  const raw=await sharp(result.bytes).ensureAlpha().raw().toBuffer();
  for(let x=0;x<240;x++) assert.equal(raw[x*4+3]+raw[((159*240)+x)*4+3],0,'no tip is clipped at the canvas edge');
});

test('leaves an already aligned drawing untouched', async () => {
  const m=manifest(),bytes=await art(m),result=await alignSkinToRig(bytes,m);
  assert.equal(result.alignment,undefined);
  assert.deepEqual(result.bytes,bytes);
});

test('alignment cannot invent a missing foot or bypass the body check', async () => {
  const m=manifest(),bytes=await art(m,'translate(-6 4) scale(.89 .96)','rear');
  const result=await alignSkinToRig(bytes,m),audit=(await constrainSkinToRig(result.bytes,m)).audit;
  assert.equal(audit.passed,false);
  assert.match(audit.issues.join(' '),/后足/);
});
