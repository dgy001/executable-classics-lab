const canvas=document.getElementById('world'), ctx=canvas.getContext('2d');
const W=640,H=360; canvas.width=W;canvas.height=H;
const C={night:'#19242a',dark:'#29272b',shadow:'#342e2c',wood:'#694631',wood2:'#946343',gold:'#d6a362',cream:'#eed29a',paper:'#efddb3',teal:'#476969',red:'#ac594b',ink:'#3a3836'};
let hero={x:320,target:320,walking:false},worldTime=0,lastFrame=0,worldFrame=0;
const keys=new Set();
const rr=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();}
function line(x,y,x2,y2,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function hash(n){const x=Math.sin(n*123.71+5)*43758.5453;return x-Math.floor(x)}
function arch(x,y,w,h){rr(x+5,y,w-10,h,C.dark);rr(x,y+16,w,h-16,C.dark);rr(x+5,y+6,w-10,h-12,'#83a29a');rr(x+12,y,w-24,h,'#83a29a');rr(x+9,y+10,w-18,h-18,'#b5bfa0');rr(x+8,y+30,w-16,h-38,'#d7c99d');
 for(let i=0;i<6;i++){const bx=x+7+i*(w-14)/6,ht=11+hash(i+x)*28;rr(bx,y+h-12-ht,11,ht,'#758781');poly([[bx-2,y+h-12-ht],[bx+5,y+h-20-ht],[bx+12,y+h-12-ht]],'#616e70')}
 rr(x+w/2-2,y+2,4,h-4,'#534837');rr(x+3,y+h/2,w-6,4,'#534837');rr(x-5,y+h,w+10,6,'#96734e');rr(x-8,y+h+6,w+16,4,'#4a372d')}
function book(x,y,w,h,color){rr(x,y,w,h,'#322f2b');rr(x+1,y+1,w-2,h-2,color);rr(x+3,y+2,w-6,2,'#d3b67f');rr(x+3,y+h-4,w-6,2,'#d3b67f');rr(x+2,y+5,1,h-10,'#312f2b')}
function paper(x,y,w,h,angle=0){ctx.save();ctx.translate(x,y);ctx.rotate(angle);rr(2,3,w,h,'#44352e');rr(0,0,w,h,C.paper);rr(2,2,w-4,h-4,'#f3e3c0');for(let i=0;i<Math.floor((h-7)/3);i++)rr(4,5+i*3,w-8-((i%3)*2),1,'#9c8a6d');ctx.restore()}
function candle(x,y,t){rr(x-5,y+10,14,3,'#3d342b');rr(x,y,4,12,'#e2c58c');rr(x+1,y-6,3,6,'#f3c571');rr(x,y-4-Math.floor(Math.sin(t*5)*1.5),5,3,'#f9dda0')}
function shelf(x,y,w){rr(x,y,w,5,C.wood2);rr(x,y+5,w,4,'#3b302b');rr(x+6,y+9,6,12,C.wood);rr(x+w-12,y+9,6,12,C.wood);let bx=x+7;for(let i=0;bx<x+w-8;i++){const bw=6+Math.floor(hash(i+x)*6),bh=16+Math.floor(hash(i+y)*16);book(bx,y-bh,bw,bh,['#92604a','#556d68','#c09b60','#78424a'][i%4]);bx+=bw+2}}
function press(t){
 rr(280,304,134,12,'#40362c');rr(287,296,125,10,'#92613b');rr(298,125,13,178,'#533b2b');rr(301,125,4,178,'#a87b4b');rr(389,125,13,178,'#533b2b');rr(389,125,4,178,'#a87b4b');
 rr(286,116,126,20,'#513a2b');rr(286,116,126,5,'#b18550');rr(292,132,114,4,'#2b2c28');
 rr(341,100,15,146,'#362f29');rr(342,100,4,146,'#c0a17a');for(let y=104;y<243;y+=6){rr(340,y,18,2,'#937957');rr(339,y+2,18,2,'#514334')}
 rr(326,96,45,8,'#59422e');rr(329,94,39,3,'#b58b54');rr(330,147,38,10,C.wood2);
 const down=(state.pressFlash>0?Math.sin(Math.min(1,state.pressFlash)*Math.PI)*13:0);
 rr(316,213+down,67,16,'#4b3d2e');rr(316,213+down,67,4,'#ad854c');rr(309,230+down,81,7,'#bd9354');
 rr(277,258,143,12,'#4d3428');rr(277,255,143,6,'#c49259');rr(290,272,114,9,'#89613c');rr(286,281,121,5,'#432e26');
 rr(305,247,74,7,'#353737');rr(310,245,65,3,'#9d8c6b');
 const handleY=170+down;line(348,handleY,425,handleY+15,'#372d26',7);line(347,handleY-1,424,handleY+14,'#b38a55',3);rr(418,handleY+10,14,10,'#6a4e33');
 for(const x of [298,394])for(const y of[123,259,292]){rr(x,y,3,3,'#d0ac69');rr(x+1,y+1,2,2,'#554332')}
 if(state.done.some(Boolean))paper(397,242,24,15,-.09);
}
function character(x,y,t,printer=false){const walk=hero.walking&&!printer;const step=walk?Math.floor(Math.sin(t*12)*3):0;rr(x-9,y+3,23,4,'#3d332d');rr(x-7,y-12,6,16+(step>0?step:0),'#33373b');rr(x+3,y-12,6,16-(step>0?step:0),'#33373b');rr(x-9,y+1+Math.max(0,step),10,4,'#252d31');rr(x+3,y+1-Math.max(0,step),11,4,'#252d31');
 rr(x-9,y-33,21,25,printer?'#785342':'#b46548');rr(x-3,y-28,12,21,printer?'#d0b98a':'#e1c58c');rr(x-11,y-31,5,17+step,'#977753');rr(x+10,y-31,5,17-step,'#977753');rr(x-10,y-16+step,4,5,'#deb383');rr(x+10,y-15-step,4,5,'#deb383');
 rr(x-7,y-49,17,18,'#d5a87e');rr(x-10,y-47,5,12,'#734b32');rr(x-6,y-51,18,7,printer?'#716458':'#4c695e');rr(x-10,y-47,26,4,printer?'#716458':'#4c695e');rr(x+6,y-41,2,2,'#302d2b');rr(x+9,y-37,3,2,'#c08e63');if(printer){rr(x-4,y-35,12,9,'#b2a18a');rr(x-2,y-29,8,6,'#b2a18a')}
}
function drawWorld(now){const t=now/1000,dt=Math.min((now-lastFrame)/1000,.06);lastFrame=now;worldTime=t;
 if(!document.querySelector('dialog[open]')&&!document.hidden){if(keys.has('ArrowLeft')||keys.has('a'))hero.target=hero.x-12;if(keys.has('ArrowRight')||keys.has('d'))hero.target=hero.x+12;hero.target=Math.max(44,Math.min(596,hero.target));const diff=hero.target-hero.x;hero.walking=Math.abs(diff)>1;hero.x+=Math.sign(diff)*Math.min(Math.abs(diff),dt*100);}
 state.pressFlash=Math.max(0,(state.pressFlash||0)-dt*.8);
 rr(0,0,W,H,C.night);rr(14,17,612,258,'#615343');rr(19,22,602,245,'#887354');
 for(let row=0;row<10;row++){for(let col=0;col<18;col++){let x=20+col*36-(row%2)*18,y=24+row*24;rr(x,y,33,21,['#806c50','#8d7758','#927b59','#79684e'][Math.floor(hash(row*18+col)*4)]);rr(x+2,y+2,29,1,'#9b8460')}}
 rr(18,18,604,10,'#3c332c');rr(18,28,604,4,'#ab8250');rr(18,95,604,11,'#554130');rr(18,95,604,3,'#a9804f');
 for(const x of [18,211,433,610]){rr(x,23,12,257,'#4c3a2d');rr(x+1,23,3,254,'#a27c4a');rr(x+11,28,4,245,'#60472e')}
 poly([[224,30],[233,30],[318,95],[305,95]],'#513c2c');poly([[435,30],[425,30],[343,95],[356,95]],'#513c2c');
 arch(60,50,83,104);arch(477,51,85,101);
 ctx.globalAlpha=.075;poly([[64,90],[142,90],[320,296],[125,296]],'#f9dea1');poly([[480,90],[561,90],[612,270],[492,270]],'#f9dea1');ctx.globalAlpha=1;
 rr(230,47,181,38,'#74644c');rr(235,51,171,30,'#bfa674');rr(239,54,163,24,'#d1b985');ctx.fillStyle='#57482e';ctx.font='bold 12px Georgia';ctx.textAlign='center';ctx.fillText('ARS  IMPRESSORIA',320,70);
 shelf(42,207,137);shelf(465,199,127);
 rr(17,269,607,75,'#72523b');for(let row=0;row<8;row++){let y=270+row*12;rr(18,y,605,1,'#412f28');for(let col=0;col<9;col++){let x=18+col*79+(row%2?36:0);rr(x,y+1,1,10,'#45332b');rr(x+3,y+4,30+hash(row*9+col)*25,1,'#936c45')}}
 rr(201,310,233,27,'#4e4140');rr(207,313,220,21,'#78504a');for(let i=0;i<18;i++){rr(207+i*12,312,5,2,'#c39c65');rr(207+i*12,333,5,2,'#c39c65')}
 // Type and receipt desk.
 rr(49,274,10,41,'#463429');rr(170,273,11,42,'#463429');rr(44,249,143,17,'#5f402e');rr(43,245,146,9,'#b48b53');rr(47,245,138,2,'#d3a66c');rr(59,233,71,11,'#4b382c');
 for(let row=0;row<3;row++)for(let col=0;col<11;col++){rr(62+col*6,233+row*3,4,2,['#cabfa3','#9e9988','#6e786e'][Math.floor(hash(row*11+col)*3)])}
 paper(141,231,25,16,.08);rr(167,237,9,9,'#293332');rr(169,234,5,4,'#293332');line(169,235,179,222,'#d3b480',2);candle(53,229,t);
 press(t);
 // Anatomy and book table.
 rr(466,273,9,39,'#48362b');rr(590,273,10,39,'#48362b');rr(454,249,153,18,'#684932');rr(451,246,160,8,'#b88c54');rr(455,247,152,2,'#d2a569');
 poly([[482,227],[506,226],[522,234],[522,247],[502,241],[482,243]],'#f0dbad');poly([[522,234],[542,227],[563,229],[563,244],[540,242],[522,247]],'#dfc695');line(522,235,522,246,'#7a623e');
 for(let i=0;i<5;i++){line(485,231+i*2,503,230+i*2,'#9d8660');line(539,232+i*2,558,233+i*2,'#9d8660')}
 rr(570,228,20,16,'#d8c69b');rr(573,224,14,5,'#d8c69b');rr(574,232,4,4,'#5a5140');rr(582,232,4,4,'#5a5140');rr(577,239,7,5,'#b9a57e');rr(578,241,1,3,'#665a44');rr(581,241,1,3,'#665a44');candle(599,228,t+2);
 for(let i=0;i<4;i++)book(458,228-i*5,20,5,['#476363','#8b5346'][i%2]);
 // Loose sheets, drying line, hanging paper.
 line(235,177,423,180,'#c2a87d');for(let i=0;i<4;i++){paper(246+i*42,178+Math.sin(t+i)*.5,25,24,.025*Math.sin(t*.6+i));rr(251+i*42,176,2,5,'#61432d')}
 // Foreground objects and cat.
 rr(29,314,38,25,'#574332');rr(26,318,44,3,'#a47c4c');rr(29,334,38,3,'#a47c4c');for(let i=0;i<4;i++)rr(33+i*9,315,2,24,'#372f29');
 rr(571,318,37,19,'#554c43');rr(577,313,17,13,'#a28960');poly([[577,316],[578,308],[583,314]],'#a28960');poly([[587,314],[593,308],[594,317]],'#a28960');rr(580,316,2,1,'#292b2a');rr(588,316,2,1,'#292b2a');line(594,330,607,326+Math.sin(t)*2,'#a28960',4);
 character(236,300,t,true);character(hero.x,329,t);
 ctx.globalAlpha=.25;for(let i=0;i<24;i++){const x=55+hash(i)*525,y=45+((hash(i+77)*220+t*(1+hash(i+90)*2))%230);rr(x,y,1,1,'#f5d49a')}ctx.globalAlpha=1;
 // Pixel frame.
 rr(0,0,640,9,'#20292b');rr(0,351,640,9,'#20292b');rr(0,0,9,360,'#20292b');rr(631,0,9,360,'#20292b');rr(9,9,622,2,'#b68d55');rr(9,349,622,2,'#b68d55');
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)worldFrame=requestAnimationFrame(drawWorld);else worldFrame=setTimeout(()=>drawWorld(performance.now()),250);
}
function walkTo(i){hero.target=[115,348,535][i];}
function sound(kind='tap'){if(!state.sound)return;try{const a=window.audioCtx||(window.audioCtx=new(window.AudioContext||window.webkitAudioContext)());if(a.state==='suspended')a.resume();const o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.type='triangle';o.frequency.setValueAtTime(kind==='success'?523:kind==='press'?110:330,a.currentTime);o.frequency.exponentialRampToValueAtTime(kind==='success'?784:80,a.currentTime+.16);g.gain.setValueAtTime(.045,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.2);o.start();o.stop(a.currentTime+.22)}catch{}}
