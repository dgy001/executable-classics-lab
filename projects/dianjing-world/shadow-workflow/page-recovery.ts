// This lives in the HTML so it still works when the player script cannot load.
export function injectShadowPageRecovery(html: string): string {
  const panel = `<aside id="dianjing-player-recovery" role="alert" hidden><strong id="dianjing-player-recovery-title">皮影暂时没能打开</strong><p>已生成的作品仍保留。重新打开即可再试，无需重新生成。</p><a href="">重新打开</a><a id="dianjing-player-recovery-return">返回三境</a></aside>`;
  const style = `<style id="dianjing-player-recovery-style">#dianjing-player-recovery[hidden]{display:none}#dianjing-player-recovery{position:fixed;z-index:2147483647;left:50%;bottom:28px;transform:translateX(-50%);box-sizing:border-box;width:min(460px,calc(100% - 32px));padding:22px;background:#17120d;color:#ead9b9;border:1px solid #7b6242;font:14px/1.7 system-ui,sans-serif;box-shadow:0 12px 45px #0008}#dianjing-player-recovery strong{font-size:19px;font-weight:500}#dianjing-player-recovery p{margin:10px 0 14px;color:#c4b598}#dianjing-player-recovery a{color:#f0d8aa;text-underline-offset:5px;margin-right:24px}</style>`;
  const script = `<script id="dianjing-player-recovery-script">(function(){
    var root=document.documentElement,failed=false,timer;
    var uncover=function(){root.classList.remove('dianjing-revealing','dianjing-ready')};
    var show=function(){failed=true;uncover();var panel=document.getElementById('dianjing-player-recovery');if(!panel)return;panel.hidden=false;var back=document.getElementById('dianjing-return');if(back)document.getElementById('dianjing-player-recovery-return').href=back.href;if(root.dataset.playbackAssetsReady==='1')document.getElementById('dianjing-player-recovery-title').textContent='播放暂时中断'};
    var ready=function(){clearTimeout(timer);failed=false;var panel=document.getElementById('dianjing-player-recovery');if(panel)panel.hidden=true;setTimeout(uncover,3400)};
    addEventListener('dianjing:playback-ready',ready);
    addEventListener('DOMContentLoaded',function(){if(failed)show()},{once:true});
    addEventListener('pageshow',function(){if(root.dataset.playbackAssetsReady==='1')ready()});
    addEventListener('error',function(event){var target=event.target;if((target&&target.tagName==='SCRIPT'&&/\\/script\\.js(?:[?#]|$)/.test(target.src))||/\\/script\\.js(?:[?#]|$)/.test(event.filename||''))show()},true);
    addEventListener('unhandledrejection',function(){if(root.dataset.playbackAssetsReady!=='1')show()});
    timer=setTimeout(function(){if(root.dataset.playbackAssetsReady==='1')ready();else show()},12000);
  })()</script>`;
  return html
    .replace(/<style id="dianjing-player-recovery-style">[\s\S]*?<\/style>/gi, "")
    .replace(/<script id="dianjing-player-recovery-script">[\s\S]*?<\/script>/gi, "")
    .replace(/<aside id="dianjing-player-recovery"[\s\S]*?<\/aside>/gi, "")
    .replace(/<head([^>]*)>/i, `<head$1>${style}${script}`)
    .replace(/<body([^>]*)>/i, `<body$1>${panel}`);
}
