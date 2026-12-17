import { Script } from 'node:vm';
import { injectPerformanceEntrance } from './player-entrance.ts';

export const DIRECT_PERFORMANCE_VERSION = 'ai-direct-performance-v2';
export const DIRECT_PERFORMANCE_MODEL = 'gpt-6-astra';
// Keep the connection contract small; leave choreography to the model.
export const DIRECT_PERFORMANCE_PROMPT = `根据输入的故事和图片制作皮影演出。只返回完整 HTML，CSS 和普通 JavaScript 内联；图片使用 assets 中的 url，不依赖外部代码。
把它演成一出短戏：人物当场对话、接话和反应，旁白只补必要的前情、时间跳跃与后记，不逐段朗读故事大纲。动作利落完成，台词读得完就推进，停顿要有戏，别把一个动作匀速拖满整句或重复晃动凑时长。道具按真实用途与人物的手、身体和桌面配比例，保持接触和落点；呈现灯光透过皮影与幕布的平面演出感。
页面在自适应 iframe 中只显示舞台画面；标题、幕次、字幕、播放、暂停、进度、重播和返回由宿主呈现。assets.contentBounds是图片非透明部分的像素范围，可直接用于裁切绘制和比例计算，避免透明留边影响大小与落脚；沙箱内不要依赖getImageData读取远程图片。图片加载完成后设置 window.shadowPlay = { duration, render }：duration 是全剧秒数；render(seconds) 立即绘制该时刻并返回 { subtitle, sceneTitle } 两个字符串。宿主会反复传入 0 到 duration 之间任意时间，页面不自行推进时间。`;

export interface PerformanceAsset {
  id: string; kind: 'role' | 'background' | 'prop'; name: string;
  url: string; width: number; height: number;
  contentBounds?: { x: number; y: number; width: number; height: number };
}
export interface PerformanceInput {
  story: { title: string; source: string; text: string; treatment?: string;
    scenes: Array<{ title: string; settingId: string; roleIds: string[]; propIds: string[]; beats: Array<{ action: string; line?: string }> }> };
  assets: PerformanceAsset[];
}
export function performanceMessages(input: PerformanceInput, images: Array<{ id: string; dataUrl: string }> = []) {
  return [
    { role: 'system', content: DIRECT_PERFORMANCE_PROMPT },
    { role: 'user', content: [
      { type: 'text', text: JSON.stringify(input) },
      ...images.flatMap(image => [{ type: 'text', text: `asset: ${image.id}` }, { type: 'image_url', image_url: { url: image.dataUrl } }]),
    ] },
  ];
}

export function parsePerformanceHtml(raw: string): string {
  const html = raw.replace(/^\s*```(?:html)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  if (!/^<!doctype html>/i.test(html) || !/<\/html>\s*$/i.test(html)) throw new Error('演出页面未输出完整');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  if (!scripts.length) throw new Error('演出页面缺少程序');
  for (const [, attributes, source] of scripts) {
    if (/\bsrc\s*=|\btype\s*=\s*["']?module\b/i.test(attributes)) throw new Error('演出程序需要使用内联普通 JavaScript');
    if (!/\btype\s*=\s*["'](?:application\/json|application\/ld\+json)["']/i.test(attributes)) new Script(source);
  }
  return html;
}

const frameBridge = `
(()=>{
 const send = data => parent.postMessage({channel:'shadow-performance',...data}, '*');
 // Track the performance's own image requests in this iframe. A swallowed
 // image error must not count as a ready frame, and no parent download is needed.
 const performanceImages=[];
 window.Image=new Proxy(window.Image,{construct(Target,args){
   const image=Reflect.construct(Target,args);performanceImages.push(image);
   image.addEventListener('error',()=>send({type:'error',message:'图片暂时无法读取，请刷新重试'}),{once:true});
   return image;
 }});
 // Existing canvas-shell performances keep their DOM references; only the host displays their chrome.
 addEventListener('DOMContentLoaded',()=>{
   const canvas=document.querySelector('body > .shell > main > .stage > canvas');
   if(!canvas)return;
   const shell=canvas.parentElement.parentElement.parentElement;
   shell.setAttribute('data-hosted-stage','');
   const style=document.createElement('style');
   style.textContent='[data-hosted-stage]{width:100%!important;height:100%!important;padding:0!important;background:transparent!important}[data-hosted-stage]>header,[data-hosted-stage]>footer{display:none!important}[data-hosted-stage]>main{width:100%!important;height:100%!important;flex:1!important;padding:0!important;margin:0!important}[data-hosted-stage]>main>.stage{border:0!important;box-shadow:none!important}[data-hosted-stage]>main>.stage:after,[data-hosted-stage]>main>.stage>.corner{display:none!important}';
   document.head.append(style);
 });
 addEventListener('error', e => send({type:'error',message:e.message||'图片或程序加载失败'}));
 addEventListener('unhandledrejection', e => send({type:'error',message:String(e.reason?.message||e.reason)}));
 addEventListener('message', e => {
   if(e.source!==parent || e.data?.type!=='shadow-render') return;
   try {
     const result=window.shadowPlay.render(e.data.time);
     if(!result || typeof result.subtitle!=='string' || typeof result.sceneTitle!=='string') throw Error('render 缺少字幕或幕名');
     send({type:'frame',time:e.data.time,...result});
   } catch(error) {send({type:'error',message:error.message});}
 });
 const started=Date.now();
 const timer=setInterval(()=>{
   const play=window.shadowPlay;
   const imagesReady=[...performanceImages,...document.images].filter(image=>image.src).every(image=>image.complete&&image.naturalWidth>0);
   if(imagesReady && play && Number.isFinite(play.duration) && play.duration>0 && typeof play.render==='function') {
     clearInterval(timer);
     try {
       // srcdoc may execute before the iframe has its final viewport size.
       dispatchEvent(new Event('resize'));
       const chapters=[],step=Math.max(.5,play.duration/600);
       let previous='';
       for(let time=0;time<play.duration;time+=step){
         const title=play.render(time).sceneTitle;
         if(title!==previous){
           let from=Math.max(0,time-step),to=time;
           if(chapters.length)for(let i=0;i<8;i++){const mid=(from+to)/2;if(play.render(mid).sceneTitle===title)to=mid;else from=mid;}
           chapters.push({title,start:to});previous=title;
         }
       }
       play.render(0);send({type:'ready',duration:play.duration,chapters});
     } catch(error){send({type:'error',message:error.message});}
   } else if(Date.now()-started>60000) {clearInterval(timer);send({type:'error',message:'演出接口未就绪'});}
 },50);
})();`;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function performancePlayer(html: string, title: string, returnUrl: string, assetUrls: string[] = [], shell: { styles: string; era?: string; scenes?: Array<{ title: string; source: string; act?: string }> } = { styles: '' }): string {
  const frame = html.replace(/<head\b[^>]*>/i, match => `${match}<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src http: https: data: blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data: blob:; base-uri 'none'; form-action 'none'"><script>${frameBridge}</script>`);
  return injectPerformanceEntrance(`<!doctype html><html lang="zh-CN" data-direct-performance="${DIRECT_PERFORMANCE_VERSION}" data-player-shell="shouzhudaitu-master" data-player-layout="stage-first-v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${escapeHtml(title)} · 皮影</title>
<style>${shell.styles}</style>
<style>
/* One host owns the title, subtitles and transport; the iframe is the stage. */
.shell{width:min(1120px,calc(100% - 48px));padding:20px 0 32px}
.player-topline{display:flex;align-items:center;justify-content:space-between;margin:0 0 16px;color:#9e8762;font:11px/1.5 system-ui;letter-spacing:.16em}
#dianjing-return{position:static;color:#bca67f;font:12px/1.5 system-ui;letter-spacing:.06em;text-decoration:none;padding:5px 0}
#dianjing-return:hover{color:#f0d8aa}
.player>header{height:auto;min-height:92px;padding:22px 28px;gap:12px 28px;flex-wrap:wrap}
.player h1{font-size:clamp(22px,2.5vw,30px);line-height:1.5;letter-spacing:.1em;overflow-wrap:anywhere}
.player header>span{display:block;color:#b39c76;font:12px/1.7 system-ui;letter-spacing:.04em}
.stage-shell{padding:8px}.stage>.frame{border-width:6px;box-shadow:inset 0 0 0 1px #8f492766}.stage>.frame:before{display:none}
.performance-frame{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#130b08}
.player>.caption{position:static;width:auto;max-width:none;min-height:88px;margin:0;padding:16px 28px;display:grid;align-items:center;border:0;text-align:center;text-shadow:none}
.player .caption blockquote{width:100%;max-width:920px;margin:0 auto;font-size:clamp(16px,1.8vw,22px);line-height:1.65;letter-spacing:.06em;white-space:pre-line}
.player>.controls{height:auto;min-height:62px;padding:12px 28px;gap:18px}
.controls button{min-height:36px;white-space:nowrap}.controls #play{min-width:62px;padding:0}.controls #replay{padding:0 0 0 8px}
.controls time{width:auto;flex-shrink:0;white-space:nowrap;font-variant-numeric:tabular-nums}
.controls button:disabled{opacity:.4;cursor:wait}.controls button:focus-visible,.chapters button:focus-visible{outline:1px solid #d2b47b;outline-offset:3px}
#seek{position:absolute;inset:-12px 0;width:100%;height:38px;margin:0;opacity:0;cursor:pointer}#timeline:focus-within{outline:1px solid #d2b47b;outline-offset:4px}
.player>.chapters{display:flex;margin:0;padding:0 28px;border:0;border-top:1px solid #b67c431f;background:transparent;overflow-x:auto}
.player>.chapters button{display:flex;align-items:center;gap:12px;flex:1 0 140px;padding:18px 16px;border:0;line-height:1.5}
.player>.chapters b{margin:0;font-size:11px}.player>.chapters span{font-size:13px;letter-spacing:.06em}
.source-note{padding:16px 28px;border-top:1px solid #b67c431f;color:#a18d6a;font-size:12px;line-height:1.9}
.source-note summary{width:max-content;cursor:pointer;font:11px/1.7 system-ui;letter-spacing:.12em;color:#bca67f}
.source-note cite{display:block;max-width:800px;margin-top:12px;font-style:normal;letter-spacing:.04em}
#status{margin:0;padding:12px 22px;color:#a58a60;font:12px/1.6 system-ui}#status:empty{display:none}#status.error{color:#eab5a3}[hidden]{display:none!important}
@media(max-width:720px){.shell{width:100%;padding:12px 0 20px}.player-topline{margin:0 18px 12px}.player>header{min-height:0;padding:18px;display:block}.player header>span{margin-top:6px;font-size:11px}.stage-shell{padding:4px}.player>.caption{padding:14px 18px;min-height:84px}.player>.controls{padding:10px 16px;gap:10px}.player>.chapters{padding:0 6px}.player>.chapters button{flex-basis:110px;padding:14px 10px;gap:8px}.player>.chapters span{font-size:12px}.source-note{padding:14px 18px}}
</style></head>
<body><main class="shell"><div class="player-topline"><a id="dianjing-return" href="${escapeHtml(returnUrl)}" aria-label="返回三境大厅">← 返回三境</a><span>典境 · 皮影</span></div><section class="player">
<header><h1 id="title">${escapeHtml(title)}</h1><span id="scene"></span></header>
<div class="stage-shell"><div class="stage"><iframe class="performance-frame" id="stage" title="皮影演出" sandbox="allow-scripts"></iframe><div class="frame"></div></div></div>
<div class="caption" id="caption"><blockquote id="subtitle" aria-label="白话台词" aria-live="off"></blockquote></div>
<footer class="controls"><button id="play" aria-label="播放" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg><span>播放</span></button>
<div class="timeline" id="timeline"><i id="progress"></i><input id="seek" aria-label="演出进度" type="range" min="0" max="1" step="0.01" value="0" disabled></div><time id="time">00:00</time><button id="replay" disabled>重播</button></footer>
<p id="status" role="status">正在加载演出…</p><nav class="chapters" id="nav" aria-label="分幕"></nav><details class="source-note" id="citation" hidden><summary>本幕原文</summary><cite id="source"></cite></details></section></main>
<script>
(()=>{
 const frame=document.getElementById('stage'),play=document.getElementById('play'),replay=document.getElementById('replay'),seek=document.getElementById('seek'),status=document.getElementById('status');
 let time=0,duration=0,playing=false,last=0,pending=false,chapters=[],currentScene='';
 const scenePlan=${scriptJson(shell.scenes || [])},nav=document.getElementById('nav');
 const format=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
 const fail=message=>{playing=false;play.disabled=replay.disabled=seek.disabled=true;status.textContent='演出运行失败：'+message;status.className='error';document.documentElement.dataset.performanceError=message;};
 const draw=()=>{pending=true;frame.contentWindow.postMessage({type:'shadow-render',time},'*');seek.value=time;document.getElementById('progress').style.width=(duration?time/duration*100:0)+'%';document.getElementById('time').textContent=format(time)+' / '+format(duration);};
 const playLabel=label=>{play.querySelector('span').textContent=label;play.setAttribute('aria-label',label);play.querySelector('path').setAttribute('d',playing?'M8 5v14M16 5v14':'M8 5v14l11-7Z');};
 const pause=()=>{playing=false;playLabel('播放');};
 const start=()=>{if(!duration||play.disabled)return;if(time>=duration)time=0;playing=true;last=performance.now();playLabel('暂停');};
 const jump=value=>{time=Math.max(0,Math.min(duration,value));last=performance.now();draw();};
 addEventListener('message',event=>{
   if(event.source!==frame.contentWindow||event.data?.channel!=='shadow-performance')return;
   const data=event.data;
   if(data.type==='error'){fail(data.message);return;}
   if(data.type==='ready') {
     duration=data.duration;seek.max=duration;chapters=data.chapters||[];
     nav.style.setProperty('--chapter-count',String(chapters.length));
     chapters.forEach((chapter,index)=>{const button=document.createElement('button'),number=document.createElement('b'),label=document.createElement('span');button.dataset.start=chapter.start;button.setAttribute('aria-label',chapter.title);number.textContent=String(index+1).padStart(2,'0');label.textContent=chapter.title.replace(/^第[一二三四五六七八九十百零〇两0-9]+幕[：:·\\s]*/,'');button.append(number,label);nav.append(button);});
     draw();
   }
   if(data.type==='frame'){
     pending=false;document.getElementById('subtitle').textContent=data.subtitle;
     if(currentScene!==data.sceneTitle){
       currentScene=data.sceneTitle;const index=chapters.findIndex(chapter=>chapter.title===currentScene),scene=scenePlan.find(scene=>scene.title===currentScene);
       document.getElementById('scene').textContent=currentScene+(index>=0?' · '+(index+1)+'/'+chapters.length:'');
       document.getElementById('source').textContent=scene?.source||'';document.getElementById('citation').hidden=!scene?.source;
       [...nav.children].forEach((button,i)=>{button.classList.toggle('active',i===index);if(i===index)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
     }
     if(!document.documentElement.dataset.performanceReady&&!document.documentElement.dataset.performanceError){document.documentElement.dataset.performanceReady='1';play.disabled=replay.disabled=seek.disabled=false;status.textContent='';}
   }
 });
 play.onclick=()=>playing?pause():start();replay.onclick=()=>{jump(0);start();};seek.oninput=()=>jump(Number(seek.value));
 nav.onclick=event=>{const button=event.target.closest('button[data-start]');if(button)jump(Number(button.dataset.start));};
 addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 function tick(now){if(playing&&!pending){time=Math.min(duration,time+(now-last)/1000);last=now;draw();if(time>=duration)pause();}else if(!playing){last=now;}requestAnimationFrame(tick);}requestAnimationFrame(tick);
 window.shadowPlayer={seek:jump,pause,play:start,getTime:()=>time,get duration(){return duration},get playing(){return playing}};
 // The generated performance declares readiness only after its own images load.
 frame.srcdoc=${scriptJson(frame)};
 setTimeout(()=>{if(!document.documentElement.dataset.performanceReady)fail('加载超时，可刷新重试');},65000);
})();</script></body></html>`);
}
