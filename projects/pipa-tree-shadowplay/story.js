window.SHADOWPLAY_STORY={
  meta:{id:'xiangjixuan',title:'庭有枇杷树',source:'《项脊轩志》',author:'归有光'},
  cast:{
    gui:{name:'归有光',poses:{idle:'assets/characters/gui-young.png',write:'assets/actions/gui-write.png',old:'assets/characters/gui-old.png',touch:'assets/actions/gui-touch.png'}},
    maid:{name:'老妪',poses:{idle:'assets/characters/maid.png',point:'assets/actions/maid-point.png'}},
    mother:{name:'母亲',poses:{idle:'assets/characters/mother.png',knock:'assets/actions/mother-knock.png'}},
    grandmother:{name:'祖母',poses:{idle:'assets/characters/grandmother.png',give:'assets/actions/grandmother-give.png'}},
    wife:{name:'妻子',poses:{idle:'assets/characters/wife.png'}}
  },
  scenes:[
    {act:'前情',title:'第一折 · 修轩',nav:'修轩',kicker:'十五岁 · 项脊轩',duration:8,background:'early',atmosphere:['act-write'],word:'灯',line:{speaker:'旁白',plain:'归有光十五岁时，把家里那间又小又旧的屋子修好，日夜在这里读书。',source:'项脊轩，旧南阁子也。余稍为修葺，使不上漏。'},performers:[{actor:'gui',pose:'write',x:8,bottom:8,size:62,motion:'write',enter:'left'}],cues:[{at:.1,type:'gong'}]},
    {act:'前情',title:'第二折 · 旧事',nav:'指门',kicker:'多年以前 · 一扇旧门',duration:8,background:'early',atmosphere:['act-memory'],word:'忆',line:{speaker:'老妪',plain:'你母亲从前就站在这里。',source:'某所，而母立于兹。'},performers:[{actor:'gui',pose:'idle',x:12,bottom:9,size:65,motion:'listen',enter:'left'},{actor:'maid',pose:'point',x:48,bottom:9,size:65,motion:'point',enter:'right'},{actor:'mother',pose:'knock',x:66,bottom:10,size:63,motion:'memory',enter:'fade'}],cues:[{at:1.2,type:'wood'}]},
    {act:'递进',title:'第三折 · 问儿',nav:'叩门',kicker:'往日重现 · 门外',duration:8,background:'early',atmosphere:['act-mother'],word:'念',line:{speaker:'母亲',plain:'孩子冷不冷？饿不饿？',source:'儿寒乎？欲食乎？'},performers:[{actor:'gui',pose:'idle',x:13,bottom:9,size:65,motion:'hear',enter:'left'},{actor:'mother',pose:'knock',x:53,bottom:8,size:68,motion:'knock',enter:'right'}],cues:[{at:1.0,type:'knock'},{at:2.0,type:'knock'}]},
    {act:'递进',title:'第四折 · 赠笏',nav:'赠笏',kicker:'弱冠之年 · 书窗前',duration:8,background:'early',atmosphere:['act-grandmother'],word:'望',line:{speaker:'祖母',plain:'好久不见你出来，怎么整天一个人闷在这里？这块象笏留给你——以后，你一定会有出息。',source:'吾儿，久不见若影，何竟日默默在此？……他日汝当用之！'},performers:[{actor:'gui',pose:'idle',x:13,bottom:9,size:65,motion:'bow',enter:'left'},{actor:'grandmother',pose:'give',x:48,bottom:9,size:66,motion:'offer',enter:'right'}],cues:[{at:.2,type:'wood'},{at:4.5,type:'gong-soft'}]},
    {act:'高潮前',title:'第五折 · 来归',nav:'相伴',kicker:'其后五年 · 新婚',duration:8,background:'early',atmosphere:['act-wife'],word:'伴',line:{speaker:'旁白',plain:'妻子嫁来后，常问他家里的旧事，也靠着书桌跟他学写字。',source:'时至轩中，从余问古事，或凭几学书。'},performers:[{actor:'gui',pose:'write',x:7,bottom:7,size:61,motion:'write',enter:'left'},{actor:'wife',pose:'idle',x:56,bottom:9,size:62,motion:'watch',enter:'right'}],cues:[{at:.2,type:'wood'}]},
    {act:'高潮',title:'第六折 · 妻逝',nav:'妻逝',kicker:'其后六年 · 空庭',duration:8,background:'early',atmosphere:['act-grief'],word:'别',line:{speaker:'旁白',plain:'后来，妻子去世了。屋子坏了，归有光久久没有再修。她的身影，只能在记忆里重现。',source:'其后六年，吾妻死，室坏不修。'},performers:[{actor:'gui',pose:'idle',x:14,bottom:8,size:65,motion:'grief',enter:'left'},{actor:'wife',pose:'idle',x:56,bottom:9,size:62,motion:'depart',enter:'fade'}],cues:[{at:.2,type:'gong-low'},{at:3.8,type:'rain'}]},
    {act:'尾声',title:'尾声 · 如盖',nav:'如盖',kicker:'又经多年 · 月下',duration:10,background:'final',atmosphere:['final-bg','act-ending'],word:'思',line:{speaker:'归有光',plain:'院里的枇杷树，是她去世那年种下的。如今，树冠已经像伞一样高大了。',source:'庭有枇杷树，吾妻死之年所手植也。今已亭亭如盖矣。'},performers:[{actor:'gui',pose:'touch',x:12,bottom:6,size:70,motion:'touch',enter:'left'}],cues:[{at:.2,type:'gong-soft'}]}
  ]
};
