const $=s=>document.querySelector(s);
const stage=$('#stage'),wusong=$('#farmer'),tiger=$('#tiger'),frontArm=$('.rig-front-arm'),backArm=$('.rig-back-arm');
const staff=$('#staff'),brokenStaff=$('#brokenStaff'),wineBowls=$('#wineBowls'),wineCup=$('#wineCup'),warningBoard=$('#warningBoard'),roar=$('#roar'),impact=$('#impact');
const caption=$('#caption'),kicker=$('#kicker'),quote=$('#quote'),narration=$('#narration'),sceneLabel=$('#sceneLabel');
const playBtn=$('#play'),timeline=$('#timeline'),progress=$('#progress'),timeEl=$('#time'),opening=$('#opening'),ending=$('#ending'),transition=$('#transition');
const chapters=[...document.querySelectorAll('#chapters button')];

const scenes=[
 {title:'三碗不过冈',duration:6500,k:'阳谷县 · 冈下酒店',q:'门前招旗，上书“三碗不过冈”。',n:'武松行至冈下，入店吃酒。',action:drinkThree},
 {title:'前后十八碗',duration:6500,k:'透瓶香 · 出门倒',q:'武松前后共吃了十八碗。',n:'店家不肯再筛，武松只道自己不曾醉。',action:drinkEighteen},
 {title:'酒家劝阻',duration:5500,k:'店家相劝',q:'如今景阳冈上有一只极大的大虫，夜夜出来伤人。',n:'店家劝他结伴过冈，武松反疑是留客诡计。',action:warning},
 {title:'执意过冈',duration:6500,k:'印信榜文',q:'武松读了印信榜文，方知端的有虎。',n:'欲待回转，又怕被人耻笑，仍借酒兴上冈。',action:climb},
 {title:'一扑一掀一剪',duration:9000,k:'景阳冈 · 狂风骤起',q:'那大虫又饥又渴，把两只爪在地下略按一按，和身望上一扑。',n:'武松一闪，再闪，又闪，避过猛虎三般拿人本事。',action:threeAttacks},
 {title:'哨棒折断',duration:6000,k:'枯树之前',q:'只一棒，从半空劈将下来。',n:'不想正打在枯树上，哨棒折作两截。',action:staffBreaks},
 {title:'揪虎痛打',duration:9000,k:'赤手伏虎',q:'武松把大虫顶花皮揪住，按将下来。',n:'脚踢面门，铁锤般大小的拳头只顾打。',action:punchTiger},
 {title:'打虎扬名',duration:7000,k:'水浒传 · 第二十三回',q:'醉来打杀山中虎，扬得声名满四方。',n:'猛虎不再动弹，景阳冈自此除去一害。',action:victory}
];
const starts=scenes.map((_,i)=>scenes.slice(0,i).reduce((s,x)=>s+x.duration,0)),TOTAL=scenes.reduce((s,x)=>s+x.duration,0);
let elapsed=0,current=-1,playing=false,last=0,raf=0,anims=[];

function a(el,frames,duration,local,easing='ease-in-out'){
 if(!el)return;const x=el.animate(frames,{duration,easing,fill:'both'});x.currentTime=Math.max(0,Math.min(local,duration));if(!playing)x.pause();anims.push(x);
}
function clearAnims(){anims.forEach(x=>x.cancel());anims=[]}
function reset(){
 [wusong,tiger,frontArm,backArm,staff,brokenStaff,wineBowls,wineCup,warningBoard,roar,impact].forEach(x=>{if(x){x.style.opacity='';x.style.transform=''}});
 tiger.style.opacity='0';wineBowls.style.opacity='0';wineCup.style.opacity='0';warningBoard.style.opacity='0';brokenStaff.style.opacity='0';roar.style.opacity='0';staff.style.opacity='1';
}
function drinkMotion(duration,local,fast=false){
 wineBowls.style.opacity='1';wineCup.style.opacity='1';
 a(wusong,[{transform:'translateX(8%)'},{transform:'translateX(13%) rotate(-1deg)',offset:.5},{transform:'translateX(8%)'}],duration,local,fast?'steps(10,end)':'ease-in-out');
 const frames=fast
  ?[{transform:'rotate(0)'},{transform:'rotate(-86deg)',offset:.15},{transform:'rotate(0)',offset:.3},{transform:'rotate(-86deg)',offset:.48},{transform:'rotate(0)',offset:.63},{transform:'rotate(-86deg)',offset:.8},{transform:'rotate(0)'}]
  :[{transform:'rotate(0)'},{transform:'rotate(-82deg)',offset:.35},{transform:'rotate(-82deg)',offset:.58},{transform:'rotate(0)'}];
 a(frontArm,frames,duration,local,fast?'steps(12,end)':'ease-in-out');
 a(wineCup,fast?[{opacity:0,transform:'translate(330%,210%)'},{opacity:1,transform:'translate(0,0)',offset:.15},{opacity:0,transform:'translate(330%,210%)',offset:.3},{opacity:1,transform:'translate(0,0)',offset:.48},{opacity:0,transform:'translate(330%,210%)',offset:.64},{opacity:1,transform:'translate(0,0)',offset:.8},{opacity:0,transform:'translate(330%,210%)'}]:[{opacity:0,transform:'translate(330%,210%)'},{opacity:1,transform:'translate(0,0)',offset:.35},{opacity:1,transform:'translate(0,0)',offset:.58},{opacity:0,transform:'translate(330%,210%)'}],duration,local,'steps(10,end)');
}
function drinkThree(local){drinkMotion(6500,local,false)}
function drinkEighteen(local){drinkMotion(6500,local,true);a(wineBowls,[{opacity:1},{opacity:.8,offset:.45},{opacity:.25}],6500,local)}
function warning(local){wineBowls.style.opacity='.35';a(wusong,[{transform:'translateX(8%)'},{transform:'translateX(8%) rotate(2deg)',offset:.5},{transform:'translateX(8%)'}],5500,local,'steps(5,end)');a(frontArm,[{transform:'rotate(0)'},{transform:'rotate(-28deg)',offset:.35},{transform:'rotate(14deg)',offset:.65},{transform:'rotate(0)'}],5500,local,'steps(6,end)')}
function climb(local){warningBoard.style.opacity='1';a(warningBoard,[{opacity:0,transform:'translateY(8px) rotate(-2deg)'},{opacity:1,transform:'translateY(0) rotate(-2deg)',offset:.18},{opacity:1},{opacity:0,offset:1}],6500,local);a(wusong,[{transform:'translateX(-35%) rotate(0)'},{transform:'translateX(65%) rotate(-3deg)',offset:.38},{transform:'translateX(165%) rotate(3deg)',offset:.72},{transform:'translateX(215%) rotate(-2deg)'}],6500,local,'steps(10,end)')}
function threeAttacks(local){
 tiger.style.opacity='1';roar.style.opacity='1';
 a(tiger,[{opacity:0,transform:'translateX(0)'},{opacity:1,transform:'translateX(-118%)',offset:.14},{transform:'translateX(-150%) translateY(-10%) rotate(-5deg)',offset:.27},{transform:'translateX(-116%) translateY(2%)',offset:.38},{transform:'translateX(-151%) translateY(-14%) rotate(5deg)',offset:.52},{transform:'translateX(-118%) translateY(4%)',offset:.64},{transform:'translateX(-150%) translateY(0) rotate(-3deg)',offset:.78},{transform:'translateX(-132%) translateY(4%)'}],9000,local,'cubic-bezier(.22,.78,.23,1)');
 a(wusong,[{transform:'translateX(210%)'},{transform:'translateX(172%) rotate(-8deg)',offset:.27},{transform:'translateX(215%) rotate(4deg)',offset:.38},{transform:'translateX(170%) rotate(-9deg)',offset:.52},{transform:'translateX(214%) rotate(5deg)',offset:.64},{transform:'translateX(168%) rotate(-7deg)',offset:.78},{transform:'translateX(205%)'}],9000,local,'steps(12,end)');
 a(roar,[{opacity:0,transform:'scale(.5)'},{opacity:1,transform:'scale(1)',offset:.14},{opacity:0,transform:'scale(1.6)',offset:.34},{opacity:0}],9000,local);a(impact,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(.5)',offset:.76},{opacity:0,transform:'scale(5)',offset:.9}],9000,local)
}
function staffBreaks(local){
 tiger.style.opacity='1';a(tiger,[{transform:'translateX(-132%)'},{transform:'translateX(-145%) rotate(-4deg)',offset:.45},{transform:'translateX(-132%)'}],6000,local,'steps(6,end)');
 a(wusong,[{transform:'translateX(200%)'},{transform:'translateX(190%) rotate(-8deg)',offset:.42},{transform:'translateX(198%)'}],6000,local);
 a(staff,[{opacity:1,transform:'rotate(-13deg)'},{opacity:1,transform:'rotate(-112deg)',offset:.43},{opacity:0,transform:'rotate(-112deg)',offset:.48},{opacity:0}],6000,local,'cubic-bezier(.2,.8,.2,1)');
 a(brokenStaff,[{opacity:0,transform:'scale(.6)'},{opacity:0,transform:'scale(.6)',offset:.42},{opacity:1,transform:'scale(1.1)',offset:.5},{opacity:1,transform:'translateY(55%) rotate(18deg)'}],6000,local)
}
function punchTiger(local){
 tiger.style.opacity='1';staff.style.opacity='0';
 a(tiger,[{transform:'translateX(-140%) translateY(8%) rotate(-3deg)'},{transform:'translateX(-150%) translateY(25%) rotate(11deg)',offset:.2},{transform:'translateX(-150%) translateY(27%) rotate(7deg)',offset:.36},{transform:'translateX(-150%) translateY(24%) rotate(12deg)',offset:.52},{transform:'translateX(-150%) translateY(27%) rotate(7deg)',offset:.68},{transform:'translateX(-150%) translateY(25%) rotate(11deg)'}],9000,local,'steps(12,end)');
 a(wusong,[{transform:'translateX(205%) translateY(0) rotate(0)'},{transform:'translateX(215%) translateY(-12%) rotate(-11deg)',offset:.2},{transform:'translateX(215%) translateY(-12%) rotate(-6deg)'}],9000,local,'ease-out');
 a(frontArm,[{transform:'rotate(-35deg)'},{transform:'rotate(-105deg)',offset:.18},{transform:'rotate(-28deg)',offset:.32},{transform:'rotate(-105deg)',offset:.46},{transform:'rotate(-28deg)',offset:.6},{transform:'rotate(-105deg)',offset:.74},{transform:'rotate(-28deg)',offset:.88},{transform:'rotate(-80deg)'}],9000,local,'steps(14,end)');
 a(impact,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(.5)',offset:.18},{opacity:0,transform:'scale(4)',offset:.28},{opacity:1,transform:'scale(.5)',offset:.46},{opacity:0,transform:'scale(4)',offset:.56},{opacity:1,transform:'scale(.5)',offset:.74},{opacity:0,transform:'scale(4)'}],9000,local)
}
function victory(local){tiger.style.opacity='1';staff.style.opacity='0';a(tiger,[{opacity:1,transform:'translateX(-150%) translateY(28%) rotate(10deg)'},{opacity:.72,transform:'translateX(-150%) translateY(31%) rotate(13deg)'}],7000,local);a(wusong,[{transform:'translateX(175%) translateY(-3%)'},{transform:'translateX(175%) translateY(-4%) scale(1.02)',offset:.5},{transform:'translateX(175%) translateY(-3%)'}],7000,local,'steps(5,end)');a(frontArm,[{transform:'rotate(-22deg)'},{transform:'rotate(-58deg)',offset:.45},{transform:'rotate(-22deg)'}],7000,local,'steps(4,end)')}

function findScene(t){for(let i=scenes.length-1;i>=0;i--)if(t>=starts[i])return i;return 0}
function apply(i,local=0,flash=true){
 clearAnims();reset();current=i;stage.dataset.scene=i;stage.classList.toggle('at-tavern',i<3);const s=scenes[i];
 caption.classList.add('hide');setTimeout(()=>{kicker.textContent=s.k;quote.textContent=s.q;narration.textContent=s.n;caption.classList.remove('hide')},100);
 sceneLabel.textContent=`${s.title} · ${i+1}/8`;chapters.forEach((x,j)=>x.classList.toggle('active',j===i));
 if(flash&&i){transition.classList.remove('go');void transition.offsetWidth;transition.classList.add('go')}s.action(local)
}
function fmt(ms){const s=Math.floor(ms/1000);return`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function render(force=false,flash=true){const safe=Math.min(elapsed,TOTAL),i=findScene(Math.min(safe,TOTAL-1)),local=safe-starts[i];if(force||i!==current)apply(i,local,flash);progress.style.width=`${safe/TOTAL*100}%`;timeEl.textContent=`${fmt(safe)} / ${fmt(TOTAL)}`}
function setPlaying(v){playing=v;stage.classList.toggle('playing',v);playBtn.querySelector('span').textContent=v?'暂停':elapsed>=TOTAL?'重播':'播放';playBtn.querySelector('svg').innerHTML=v?'<path d="M8 5h3v14H8ZM15 5h3v14h-3Z"/>':'<path d="M8 5v14l11-7Z"/>';anims.forEach(x=>v?x.play():x.pause());cancelAnimationFrame(raf);if(v){last=performance.now();raf=requestAnimationFrame(tick)}}
function tick(now){if(!playing)return;elapsed+=now-last;last=now;if(elapsed>=TOTAL){elapsed=TOTAL;render();setPlaying(false);ending.classList.add('show');return}render();raf=requestAnimationFrame(tick)}
function seek(t,flash=false){elapsed=Math.max(0,Math.min(t,TOTAL));ending.classList.remove('show');render(true,flash);if(playing){last=performance.now();anims.forEach(x=>x.play())}}
playBtn.onclick=()=>{if(elapsed>=TOTAL)seek(0);setPlaying(!playing)};$('#replay').onclick=()=>{seek(0);setPlaying(true)};
timeline.onclick=e=>{const r=timeline.getBoundingClientRect();seek((e.clientX-r.left)/r.width*TOTAL)};chapters.forEach((x,i)=>x.onclick=()=>seek(starts[i],true));
stage.onpointermove=e=>{const r=stage.getBoundingClientRect();stage.style.setProperty('--px',`${((e.clientX-r.left)/r.width-.5)*-8}px`);stage.style.setProperty('--py',`${((e.clientY-r.top)/r.height-.5)*-5}px`)};
window.onload=()=>{const p=new URLSearchParams(location.search),n=Number(p.get('scene')),at=Math.max(0,Math.min(1,Number(p.get('at'))||0)),preview=Number.isInteger(n)&&n>=0&&n<scenes.length;if(preview)elapsed=starts[n]+scenes[n].duration*at;render(true,false);if(preview)opening.classList.add('off');else setTimeout(()=>opening.classList.add('off'),1400);if(p.get('autoplay')!=='0')setTimeout(()=>setPlaying(true),preview?120:1650)};
