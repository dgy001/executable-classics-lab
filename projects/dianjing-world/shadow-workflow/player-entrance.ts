// Run before first paint; reveal only once the hosted performance has drawn a frame.
export const shadowEntranceHead = `<style id="shadow-player-entrance">
html.shadow-entering,html.shadow-entering body{background:#020202!important}
html.shadow-entering:before{content:"";position:fixed;inset:0;z-index:2147483645;background:#020202;pointer-events:none}
html.shadow-entering:not(.shadow-revealing) body>.shell{visibility:hidden}
html.shadow-entering.shadow-revealing:before{animation:shadow-black-reveal 3s cubic-bezier(.22,.62,.18,1) both}
html.shadow-entering.shadow-revealing body>.shell{animation:shadow-focus-in 3s cubic-bezier(.2,.62,.18,1) both}
#shadow-entrance-skip{position:fixed;top:18px;right:22px;z-index:2147483646;border:0;padding:7px 1px;background:transparent;color:#eedaB6b8;font:10px/1.2 system-ui;letter-spacing:.12em;cursor:pointer}
@keyframes shadow-black-reveal{0%,22%{opacity:1}100%{opacity:0}}
@keyframes shadow-focus-in{0%{filter:brightness(.28) saturate(.58) blur(9px);opacity:.58}34%{filter:brightness(.46) saturate(.7) blur(6px);opacity:.76}72%{filter:brightness(.82) saturate(.9) blur(1.8px);opacity:.95}100%{filter:none;opacity:1}}
@media(prefers-reduced-motion:reduce){html.shadow-entering.shadow-revealing:before,html.shadow-entering.shadow-revealing body>.shell{animation-duration:.01ms}}
</style><script id="shadow-player-entrance-script">
(()=>{
 if(new URLSearchParams(location.search).get('entrance')!=='1')return;
 const root=document.documentElement;root.classList.add('shadow-entering');
 let released=false,finished=false,skip,timer;
 const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);observer.disconnect();root.classList.remove('shadow-entering','shadow-revealing');skip?.remove();};
 const release=()=>{
   if(root.dataset.performanceError){finish();return;}
   if(released||finished||root.dataset.performanceReady!=='1')return;
   released=true;observer.disconnect();
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(finished)return;
     root.classList.add('shadow-revealing');
     skip=document.createElement('button');skip.id='shadow-entrance-skip';skip.textContent='跳过转场';skip.type='button';skip.onclick=finish;document.body.append(skip);
     timer=setTimeout(finish,matchMedia('(prefers-reduced-motion:reduce)').matches?50:3200);
   }));
 };
 const observer=new MutationObserver(release);observer.observe(root,{attributes:true,attributeFilter:['data-performance-ready','data-performance-error']});
 root.addEventListener('animationend',event=>{if(event.animationName==='shadow-black-reveal')finish();});
 addEventListener('pageshow',event=>{if(event.persisted)finish();});
 release();
})();</script>`;

export function injectPerformanceEntrance(html: string): string {
  if (html.includes('id="shadow-player-entrance"')) return html;
  return html.replace(/<head\b[^>]*>/i, head => head + shadowEntranceHead);
}
