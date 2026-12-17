"""Continue the uploaded Scratch project using its own sprites and native UI."""
from scratch_builder import *

SOURCE=ROOT/'source'/'Scratch_Project_(1)_原始备份.sb3'
z=zipfile.ZipFile(SOURCE);original=json.loads(z.read('project.json'))
for n in z.namelist():
    if n!='project.json':assets[n]=z.read(n)
for t in original['targets']:
    for key,(name,value) in t['variables'].items():V[name]=key
    for key,name in t['broadcasts'].items():BCAST[name]=key

builders=[]
for old in original['targets']:
    t=copy.deepcopy(old);b=Blocks()
    if t['isStage']:b.d.update(copy.deepcopy(t['blocks']))
    else:t['blocks']={};t['visible']=False;t['rotationStyle']="don't rotate"
    t['blocks']=b.d;targets.append(t);builders.append(b)
stage,player,enemy,weapon,robot=targets
s,p,e,w,r=builders

def say(b,value):return b.b('looks_say',{'MESSAGE':value})
def touch(b,name):return b.b('sensing_touchingobject',{'TOUCHINGOBJECTMENU':b.menu('sensing_touchingobjectmenu','TOUCHINGOBJECTMENU',name)})

controller,c=target('游戏流程',copy.deepcopy(weapon['costumes'][-1:]))
S=c.set;A=c.add
D={'模式':'剧情','剧情文字':'','剧情页':'开场','幕':0,'health':6,'score':0,'Agency':1,'weapon_level':1,'weapon_alive':0,'Level':1,'damage':1,'经验':0,'剩余时间':10,'剩余秒':10,'玩家X':0,'玩家Y':0,'AI可用':1,'发射编号':0,'发射冷却':0,'无敌':0,'冲刺冷却':0,'静音':0,'选择':0,'逾期数':0,'累计逾期':0,'T1次数':0,'T2次数':0,'活怪数':0,'目标距离':999,'目标X':0,'目标Y':0,'方向X':0,'方向Y':0,'事件完成':0,'上次等级':1,'提示文字':'','提示时间':0,'结局':'','升级提示':0}

def story(key,txt,wait=True):
    seq=[S('模式','剧情'),S('剧情页',key),S('剧情文字',txt),c.send('讲剧情',True)]
    if wait:seq+=[c.call('等待空格')]
    return seq
def result(name,txt,animate=False):
    seq=[S('结局',name),S('模式','结局动画'),S('剧情页',name),S('剧情文字',txt),c.send('清怪',True),c.send('讲剧情',True)]
    if animate:seq+=[c.send('die',True)]
    # Stay in the ending until the "new game" broadcast restarts this receiver.
    # Some runtimes return from a custom block for "stop this script"; an idle
    # loop prevents an early death from falling through to the next chapter.
    return seq+[S('模式','结局'),S('剧情文字',txt+'\n\n按 R 再来一次'),c.send('讲剧情',True),c.forever([c.wait(.5)])]

c.proc('等待空格',[c.wait(.18),c.waituntil(c.neg(c.advance())),c.waituntil(c.advance()),c.waituntil(c.neg(c.advance()))])
c.proc('等选择',[c.wait(.2),c.waituntil(c.both(c.neg(c.key('1')),c.neg(c.key('2')))),c.waituntil(c.either(c.key('1'),c.key('2'))),c.iff(c.key('1'),[S('选择',1)],[S('选择',2)]),c.waituntil(c.both(c.neg(c.key('1')),c.neg(c.key('2'))))])
c.proc('升级',[
    S('Agency',c.op('add',1,c.math('floor',c.op('divide',v('经验'),25)))),c.iff(c.gt(v('Agency'),9),[S('Agency',9)]),
    S('weapon_level',v('Agency')),S('Level',v('Agency')),S('damage',c.op('add',1,c.math('floor',c.op('divide',v('Agency'),3)))),
    c.iff(c.gt(v('Agency'),v('上次等级')),[S('上次等级',v('Agency')),S('升级提示',60),S('提示文字','你变得越来越强了！'),S('提示时间',60),c.send('升级声音')])
])
c.proc('打一关',[
    c.send('清怪',True),c.send('收起剧情',True),S('模式','战斗'),S('剩余时间',v('剩余秒')),S('事件完成',0),S('提示时间',0),c.send('开打',True),
    c.until(c.either(c.lt(v('剩余秒'),.01),c.lt(v('health'),1)),[
        c.wait(.1),c.iff(c.eq(v('模式'),'战斗'),[
            A('剩余秒',-.1),S('剩余时间',c.math('ceiling',v('剩余秒'))),c.call('升级'),
            c.iff(c.both(c.eq(v('事件完成'),0),c.both(c.gt(v('幕'),1),c.lt(v('剩余秒'),18))),[
                S('事件完成',1),c.iff(c.eq(v('幕'),2),story('迟到','你留白迟到了\n你刚刚还在写作业！\n\n按空格继续'),story('退回','你的作业被退回修改了\n你又要重新写了！\n\n按空格继续')),
                c.send('收起剧情',True),S('模式','战斗'),S('无敌',40)
            ]),
            c.iff(c.gt(v('逾期数'),2),[
                A('逾期数',-3),A('T2次数',1),A('health',-1)
            ]+story('T2','你不断没有赶完讨厌的作业！\n你被讨厌了\n（收获T2处罚）',False)+[
                c.send('T2',True),c.iff(c.gt(v('health'),0),[c.call('等待空格'),c.send('收起剧情',True),S('模式','战斗'),S('无敌',60)])
            ])
        ])
    ]),S('模式','剧情'),c.send('清怪',True),
    c.iff(c.lt(v('health'),1),result('没能坚持','你受伤了\n你已经没有力气继续写作业了\n你的作业逾期了。\n\n游戏结束',True)),
    A('health',2),c.iff(c.gt(v('health'),6),[S('health',6)])
])

seq=[S(k,x) for k,x in D.items()]+[c.hide(),c.send('清怪',True),c.send('复原舞台',True)]
seq+=story('开场','你进入了高中使用AI大杀四方！\n进入了AI创新班 非常高兴\n\n按空格开始')
seq+=story('操作','AI好伙伴陪你大杀四方！\n\n方向键 / WASD 移动\n按住空格自动瞄准\n按住鼠标可以自己瞄准\nP 暂停，M 静音')
seq+=[S('剩余秒',10),c.call('打一关'),S('AI可用',0)]
seq+=story('禁AI','老师居然禁止了你的AI！\n你只能从初始武器开始了\n你感到生气/疑惑\n\n按空格继续')
seq+=story('努力','但是为了奖学金，你还是在努力学习\n\n打怪完成作业，提升Agency！\n变红的怪是退回的作业，要多打几次\n\n按空格继续')
seq+=[S('AI可用',0),S('health',6),S('score',0),S('经验',0),S('Agency',1),S('weapon_level',1),S('上次等级',1),S('幕',1),S('剩余秒',30),c.call('打一关')]
seq+=story('休息','你放松时想打会儿游戏！\n\n1 玩会儿游戏（恢复1点health）\n2 继续写作业（获得4点经验）',False)
seq+=[c.call('等选择'),c.iff(c.eq(v('选择'),1),[
    A('health',1),c.iff(c.gt(v('health'),6),[S('health',6)])
]+story('游戏','你打了会儿游戏！\n你感觉好多了',False)+[c.wait(1.5),A('T1次数',1),A('health',-1)]+story('T1','老师静步出现在你的身后……\n（收获T1处罚）',False)+[c.send('T1',True),c.call('等待空格')],[A('经验',4)]),c.call('升级')]
seq+=story('晚自习','你不断写作业 晚自习\n面对不合理的种种制度\n\n你变得越来越强了\n\n按空格继续')
seq+=[S('幕',2),S('剩余秒',35),c.call('打一关')]
seq+=story('荣誉','你被踢出了荣誉等级的课堂\n你被老师看不起了\n\n可是你明明变得越来越强了！\n\n按空格继续')
seq+=[S('幕',3),S('剩余秒',35),c.call('打一关')]
seq+=story('相信','你相信，只要Agency等级不断提升，\n不合理的规则也不会困住你……\n\n奖学金需要完成30份作业、Agency达到5级\n\n按空格继续')
seq+=[S('幕',4),S('剩余秒',35),c.call('打一关')]
seq+=story('最终选择','你已经变得很强了！\n但是你还是在面对不合理的制度\n\n1 为了奖学金，继续努力\n2 试图反抗学校（T3，游戏结束）',False)
seq+=[c.call('等选择'),c.iff(c.eq(v('选择'),2),result('T3','你试图反抗了学校！\n你居然敢反抗！\n你被开除了，没有人会在意你的努力。\n\nT3。游戏结束',True),[
    c.iff(c.both(c.gt(v('score'),29),c.gt(v('Agency'),4)),result('奖学金','你获得了奖学金！\n你已经很久没有用过AI了\n\n你的作业又来了。'),result('落选','你没有拿到奖学金\n你还不够强吗？\n但是你已经很努力了……'))])]
c.flag([c.send('新游戏')]);c.receive('新游戏',seq)
c.keyhat('r',[c.iff(c.eq(v('模式'),'结局'),[c.send('新游戏')])])
c.keyhat('p',[c.iff(c.eq(v('模式'),'战斗'),[S('模式','暂停'),S('剧情文字','你暂停了游戏\nP 继续\nQ 冲刺（Agency 3级解锁）'),c.send('讲剧情',True)],[c.iff(c.eq(v('模式'),'暂停'),[c.send('收起剧情',True),S('模式','战斗')])])])
c.keyhat('m',[S('静音',c.op('subtract',1,v('静音')))])

# Only this additional reset stack touches the stage. The supplied 53 blocks
# remain byte-for-byte identical, including every T1/T2/die transition.
s.receive('复原舞台',[s.b('looks_switchbackdropto',{'BACKDROP':s.menu('looks_backdrops','BACKDROP','School')}),s.b('looks_cleargraphiceffects')])

# Original player movement, with bounds and a short protection period after hits.
p.flag([p.hide(),p.size(100),p.costume('costume3'),p.forever([
    p.iff(p.eq(v('模式'),'战斗'),[
        p.show(),p.set('方向X',0),p.set('方向Y',0),
        p.iff(p.either(p.key('w'),p.key('up arrow')),[p.set('方向Y',1)]),p.iff(p.either(p.key('s'),p.key('down arrow')),[p.set('方向Y',-1)]),
        p.iff(p.either(p.key('a'),p.key('left arrow')),[p.set('方向X',-1)]),p.iff(p.either(p.key('d'),p.key('right arrow')),[p.set('方向X',1)]),
        p.b('motion_changexby',{'DX':p.op('multiply',v('方向X'),5)}),p.b('motion_changeyby',{'DY':p.op('multiply',v('方向Y'),5)}),
        p.iff(p.gt(v('冲刺冷却'),0),[p.add('冲刺冷却',-1)]),
        p.iff(p.both(p.key('q'),p.both(p.gt(v('Agency'),2),p.lt(v('冲刺冷却'),1))),[
            p.set('冲刺冷却',90),p.set('无敌',20),p.b('motion_changexby',{'DX':p.op('multiply',v('方向X'),45)}),p.b('motion_changeyby',{'DY':p.op('multiply',v('方向Y'),45)})
        ]),
        p.iff(p.gt(p.xy('x'),215),[p.b('motion_setx',{'X':215})]),p.iff(p.lt(p.xy('x'),-215),[p.b('motion_setx',{'X':-215})]),
        p.iff(p.gt(p.xy('y'),136),[p.b('motion_sety',{'Y':136})]),p.iff(p.lt(p.xy('y'),-142),[p.b('motion_sety',{'Y':-142})]),
        p.set('玩家X',p.xy('x')),p.set('玩家Y',p.xy('y')),
        p.iff(p.gt(v('无敌'),0),[p.add('无敌',-1),p.effect('GHOST',35)],[p.effect('GHOST',0)]),
        p.iff(p.gt(v('发射冷却'),0),[p.add('发射冷却',-1)]),
        p.iff(p.both(p.either(p.key('space'),p.mouse()),p.lt(v('发射冷却'),1)),[
            p.add('发射编号',1),p.set('发射冷却',p.op('subtract',12,p.math('floor',p.op('divide',v('Agency'),2))))
        ]),
        p.iff(p.gt(v('提示时间'),0),[p.add('提示时间',-1),say(p,v('提示文字'))],[say(p,'')])
    ]),p.b('sound_setvolumeto',{'VOLUME':p.op('multiply',p.op('subtract',1,v('静音')),45)})
])])
p.receive('新游戏',[p.goto(-90,-80),p.costume('costume3')])
p.receive('讲剧情',[p.show(),p.effect('GHOST',0),say(p,v('剧情文字'))])
p.receive('收起剧情',[say(p,'')])
p.receive('开打',[p.goto(0,-40),p.show(),p.set('玩家X',0),p.set('玩家Y',-40),p.set('无敌',60),p.set('发射冷却',0),p.set('冲刺冷却',0)])
p.receive('damage',[p.play('pop'),p.costume('costume2'),p.wait(.15),p.costume('costume3')])
p.receive('升级声音',[p.play('pop')])

# Each monster has its own life, hit cooldown and deadline.
for n,val in {'克隆':0,'退回作业':0,'怪物生命':1,'怪物年龄':0,'受击冷却':0,'出生边':0}.items():enemy['variables'][vid(n)]=[n,val]
e.flag([e.hide(),e.forever([e.wait(e.op('subtract',.95,e.op('multiply',v('幕'),.07))),e.iff(e.both(e.eq(v('模式'),'战斗'),e.lt(v('活怪数'),35)),[e.clone()])])])
e.flag([e.forever([e.set('目标距离',999),e.send('寻找最近怪物',True),e.wait(.07)])])
e.receive('寻找最近怪物',[e.iff(e.both(e.eq(v('克隆'),1),e.eq(v('模式'),'战斗')),[
    e.iff(e.lt(e.distance('Sprite1'),v('目标距离')),[e.set('目标距离',e.distance('Sprite1')),e.set('目标X',e.xy('x')),e.set('目标Y',e.xy('y'))])
])])
c.flag([c.hide(),c.forever([c.goto(v('目标X'),v('目标Y'))])])
e.hat('control_start_as_clone',[
    e.set('克隆',1),e.add('活怪数',1),e.set('退回作业',0),e.set('怪物生命',1),e.set('怪物年龄',0),e.set('受击冷却',0),e.set('出生边',e.rnd(1,4)),e.b('looks_cleargraphiceffects'),e.size(80),
    e.iff(e.both(e.gt(v('幕'),1),e.lt(e.rnd(1,100),36)),[e.set('退回作业',1),e.set('怪物生命',e.op('add',2,e.math('floor',e.op('divide',v('幕'),2)))),e.effect('COLOR',75)]),
    e.iff(e.eq(v('出生边'),1),[e.goto(-225,e.rnd(-130,135))]),e.iff(e.eq(v('出生边'),2),[e.goto(225,e.rnd(-130,135))]),
    e.iff(e.eq(v('出生边'),3),[e.goto(e.rnd(-210,210),148)]),e.iff(e.eq(v('出生边'),4),[e.goto(e.rnd(-210,210),-150)]),e.show(),
    e.forever([e.iff(e.eq(v('模式'),'战斗'),[
        e.add('怪物年龄',1),e.towards('Sprite1'),e.move(e.op('add',1.2,e.op('multiply',v('幕'),.17))),
        e.iff(e.gt(v('受击冷却'),0),[e.add('受击冷却',-1)]),
        e.iff(e.both(e.lt(v('受击冷却'),1),e.either(touch(e,'Sprite3'),e.both(e.eq(v('AI可用'),1),e.either(e.key('space'),e.mouse())))),[
            e.add('怪物生命',e.op('multiply',v('damage'),-1)),e.set('受击冷却',8),e.move(-12),
            e.iff(e.lt(v('怪物生命'),1),[e.add('score',1),e.add('经验',e.op('add',2,v('退回作业'))),e.add('活怪数',-1),e.delete()])
        ]),
        e.iff(e.both(e.lt(e.distance('Sprite1'),27),e.both(e.lt(v('无敌'),1),e.eq(v('AI可用'),0))),[
            e.add('health',-1),e.set('无敌',60),e.send('damage'),e.move(-38),e.set('提示文字','你受伤了'),e.set('提示时间',40)
        ]),
        e.iff(e.gt(v('怪物年龄'),e.op('subtract',420,e.op('multiply',v('幕'),18))),[
            e.add('逾期数',1),e.add('累计逾期',1),e.set('提示文字','你的作业逾期了'),e.set('提示时间',65),e.add('活怪数',-1),e.delete()
        ])
    ])])
])
e.receive('清怪',[e.delete(),e.hide(),e.set('活怪数',0)])

# Use every original weapon costume (1-9), with actual moving projectiles.
weapon['rotationStyle']='all around'
for n,val in {'飞行时间':0,'上次发射':0}.items():weapon['variables'][vid(n)]=[n,val]
w.flag([w.hide(),w.forever([
    w.iff(w.both(w.eq(v('模式'),'战斗'),w.neg(w.eq(v('上次发射'),v('发射编号')))),[
        w.set('上次发射',v('发射编号')),w.clone()
    ])
])])
w.hat('control_start_as_clone',[
    w.goto(v('玩家X'),v('玩家Y')),w.costume(v('weapon_level')),w.size(100),
    w.iff(w.mouse(),[w.towards('_mouse_')],[w.iff(w.lt(v('目标距离'),990),[w.towards('游戏流程')],[w.b('motion_pointindirection',{'DIRECTION':0})])]),
    w.set('飞行时间',0),w.show(),
    w.until(w.gt(v('飞行时间'),55),[
        w.iff(w.eq(v('模式'),'战斗'),[w.move(7),w.add('飞行时间',1),
            w.iff(w.either(w.gt(w.math('abs',w.xy('x')),235),w.gt(w.math('abs',w.xy('y')),174)),[w.delete()])
        ]),w.wait(.02)
    ]),w.delete()
])
w.receive('清怪',[w.delete(),w.hide(),w.set('上次发射',v('发射编号'))])
r.flag([r.hide(),r.size(40),r.forever([
    r.iff(r.eq(v('AI可用'),1),[
        r.iff(r.eq(v('模式'),'战斗'),[r.goto(r.op('subtract',v('玩家X'),45),r.op('add',v('玩家Y'),15))],[r.goto(90,-50)]),r.show()
    ],[r.hide()])
])])

# Native Scratch monitors, without custom artwork or a separate game interface.
for idx,(name,label) in enumerate([('health','health'),('Agency','Agency'),('score','score'),('剩余时间','剩余时间')]):
    monitors.append({'id':vid(name),'mode':'default','opcode':'data_variable','params':{'VARIABLE':name},'spriteName':None,'value':D[name],'width':0,'height':0,'x':4,'y':4+idx*26,'visible':False,'sliderMin':0,'sliderMax':100,'isDiscrete':True})
    c.flag([c.forever([c.iff(c.eq(v('模式'),'战斗'),[c.b('data_showvariable',fields={'VARIABLE':[name,vid(name)]})],[c.b('data_hidevariable',fields={'VARIABLE':[name,vid(name)]})]),c.wait(.1)])])
for name,val in D.items():stage['variables'][vid(name)]=[name,val]
for t in targets:
    for b in t['blocks'].values():
        if b['opcode']=='event_broadcast_menu':
            name=b['fields']['BROADCAST_OPTION'][0];b['fields']['BROADCAST_OPTION'][1]=bc(name)
stage['broadcasts']={key:name for name,key in BCAST.items()}
stage['currentCostume']=0
stage['videoState']='off'

# Compact, readable workspaces with explicit comments for future editing.
controller['comments']['guide']={'blockId':None,'x':0,'y':-200,'width':400,'height':180,'minimized':False,'text':'原稿语言与主线：AI大杀四方 → 禁AI → 作业、晚自习、随机怪物 → T1/T2 → 荣誉课堂 → 反抗T3。\n当收到新游戏：完整流程。\n自定义积木打一关：计时、事件和逾期。\n场景请继续编辑Stage里的原积木。'}
weapon['comments']['guide']={'blockId':None,'x':0,'y':-160,'width':350,'height':130,'minimized':False,'text':'原有9套武器直接随Agency等级切换。\n按住空格自动瞄准最近的怪，按住鼠标手动瞄准。\n每颗子弹都是独立克隆体，会在出界或到时后删除。'}
enemy['comments']['guide']={'blockId':None,'x':0,'y':-160,'width':350,'height':130,'minimized':False,'text':'怪物生命、年龄、受击冷却是每只怪独立的局部变量。\n变红的怪是退回作业。怪物超时算作业逾期。\n每累计3次逾期，游戏流程广播原来的T2。'}

def validate():
    for key,b in original['targets'][0]['blocks'].items():assert stage['blocks'][key]==b,('stage changed',key)
    for i,old in enumerate(original['targets']):
        assert targets[i]['costumes']==old['costumes'],('costumes changed',old['name'])
        assert targets[i]['sounds']==old['sounds'],('sounds changed',old['name'])
        assert targets[i]['name']==old['name']
    for n in z.namelist():
        if n!='project.json':assert assets[n]==z.read(n)
    for t in targets:
        blocks=t['blocks']
        for key,b in blocks.items():
            for field in ['next','parent']:
                if b.get(field):assert b[field] in blocks,(t['name'],key,field)
            for name,inp in b['inputs'].items():
                if isinstance(inp[1],str):assert inp[1] in blocks,(t['name'],key,name)
    assert len(assets)==len(z.namelist())-1,'No new artwork is added.'
validate()
project={'targets':targets,'monitors':monitors,'extensions':[],'meta':{'semver':'3.0.0','vm':'0.2.0','agent':'Scratch 3'}}
(ROOT/'project-native.json').write_text(json.dumps(project,ensure_ascii=False,indent=2))
with zipfile.ZipFile(OUT/'Scratch_Project_完成版.sb3','w',zipfile.ZIP_DEFLATED) as dest:
    dest.writestr('project.json',json.dumps(project,ensure_ascii=False,separators=(',',':')))
    for n,data in assets.items():dest.writestr(n,data)
print(json.dumps({'file':str(OUT/'Scratch_Project_完成版.sb3'),'sprites':len(targets)-1,'blocks':sum(len(t['blocks']) for t in targets),'original_stage_blocks_preserved':53,'original_costumes_and_sounds':'all','new_visual_assets':0},ensure_ascii=False))
