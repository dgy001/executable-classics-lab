"""Complete the user's latest project; retain every original Stage block/asset."""
from scratch_builder import *

SOURCE=ROOT/'source'/'Scratch_Project_(1)_原始备份.sb3'
z=zipfile.ZipFile(SOURCE); original=json.loads(z.read('project.json'))
for name in z.namelist():
    if name!='project.json':assets[name]=z.read(name)
for t in original['targets']:
    for k,(n,val) in t['variables'].items():V[n]=k
    for k,n in t['broadcasts'].items():BCAST[n]=k

stage,s=target('Stage',copy.deepcopy(original['targets'][0]['costumes']),True,
    sounds=copy.deepcopy(original['targets'][0]['sounds'])+[
        sound('提示',[(220,.4),(330,.2)],.25),sound('处分',[(100,.6),(107,.4)],.65)])
s.d.update(copy.deepcopy(original['targets'][0]['blocks']))
stage['lists']=copy.deepcopy(original['targets'][0]['lists'])
stage['variables']=copy.deepcopy(original['targets'][0]['variables'])

def panel(title,lines,footer='空格 / 点击 继续',small=False,color='#edcd72'):
    y=213 if small else 88;h=132 if small else 242
    p=rect(14,y,452,h,'#101925','#8797a1',r=4,opacity=.94)
    p+=rect(14,y,5,h,color,r=2)+text(29,y+31,title,17,color)
    step=19 if small else 26
    for i,l in enumerate(lines):p+=text(29,y+58+i*step,l,10.5 if small else 12,'#f0ede4')
    p+=text(449,y+h-13,footer,9,'#b6c7c9','end')
    return p

panels=[];PANEL={}
def card(name,title,lines,footer='空格 / 点击 继续',small=False,color='#edcd72'):
    PANEL[name]=len(panels)+1;panels.append(costume(name,panel(title,lines,footer,small,color)))

cover=rect(20,35,440,283,'#101a27','#bccabf',4,.9)
cover+=text(39,75,'AI 创新班',30,'#ffdd68')+text(40,106,'你的 Agency 还能继续提升吗？',15,'#f0eee8')
cover+=text(41,145,'你进入了高中 使用AI大杀四方！',12)+text(41,166,'但是老师居然禁止了你的AI！',12)+text(41,187,'为了奖学金，你还是在努力学习……',12)
cover+=rect(39,214,400,39,'#edd079',r=3)+text(239,240,'空格 / 点击 开始游戏',15,'#122234','middle')
cover+=text(40,278,'WASD / 方向键 移动 · 按住空格 自动瞄准',10)+text(40,297,'鼠标按住 手动射击 · P 暂停 · 约 4 分钟',10,'#a4b9bd')
PANEL['封面']=1;panels.append(costume('封面',cover))
card('入学','你进入了高中！',['你使用AI大杀四方','你进入了AI创新班 非常高兴！','AI好伙伴陪你打怪！','按住空格自动瞄准，WASD / 方向键移动。'])
card('禁AI','老师居然禁止了你的AI！',['你只能从初始武器开始了','你感到生气/疑惑','但是为了奖学金，你还是在努力学习','打怪完成作业，提升Agency和武器等级！'])
card('休息','你放松时想打会儿游戏！',['你已经写了好多作业了','你想放松一下！','1  玩一会儿游戏（精神 +15）','2  继续写作业（经验 +4，精神 −4）'],footer='按 1 或 2 选择')
card('T1','老师静步出现在你的身后……',['你只是想打会儿游戏！','（收获T1处罚，精神 −10）'],small=True,color='#ef9187')
card('晚自习','你还在努力学习',['你不断写作业 晚自习','面对不合理的种种制度','你变得越来越强了！','逾期3份作业会收获T2。先清有红章的作业！'])
card('迟到','你留白迟到了',['你刚刚还在写作业！','但是你还是迟到了','（精神 −5）'],small=True,color='#ef9187')
card('退回','你的作业被退回修改了',['你又要重新写了！','有红章的作业需要多打几次','但是你还在努力学习！'],small=True)
card('荣誉','你被踢出了荣誉等级的课堂',['你被老师看不起了','可是你明明变得越来越强了！','（精神 −8）'],small=True,color='#ef9187')
card('T2','你不断没有赶完讨厌的作业！',['你被讨厌了','（收获T2处罚，精神 −12）'],small=True,color='#ef9187')
card('相信','你变得越来越强了',['你相信，只要Agency等级不断提升，','不合理的规则也不会困住你……','再坚持一节！','奖学金目标：完成30份作业，Agency达到5级。'])
card('选择','你还要继续吗？',['你面对了好多不合理的制度','你已经变得很强了！','1  为了奖学金，继续努力','2  试图反抗学校（T3，游戏结束）'],footer='按 1 或 2 选择')
card('反抗','你试图反抗了学校！',['你居然敢反抗！','你被开除了，没有人会在意你的努力。','（T3。游戏结束）'],footer=' ',small=True,color='#ff8e85')
card('T3','T3。游戏结束',['你试图反抗了学校！','你居然敢反抗！','你被开除了，没有人会在意你的努力。','你的Agency等级还在。你已经不在学校了。'],footer='R 再玩一次',color='#ff8e85')
card('奖学金','你获得了奖学金！',['你终于拿到了奖学金','你已经很久没有用过AI了','你还没来得及高兴','你的作业又来了。'],footer='R 再玩一次')
card('落选','你没有拿到奖学金',['你的作业还是没有赶完','你还不够强吗？','但是你已经很努力了……','（需要完成30份作业，Agency达到5级）'],footer='R 再玩一次',color='#ef9187')
card('耗尽','你受伤了',['你已经没有力气继续写作业了','你没能坚持到奖学金审核','你的作业逾期了。','（精神耗尽。游戏结束）'],footer='R 再玩一次',color='#ef9187')
card('暂停','你暂停了游戏',['WASD / 方向键：移动','按住空格：自动瞄准；鼠标按住：手动射击','Q：冲刺（Agency 3级解锁）；M：静音','白色作业 / 红章作业可以打；红色怪物要躲。'],footer='P 继续游戏')
pt,p=target('剧情',panels)
p.flag([p.hide(),p.forever([p.iff(p.gt(v('面板'),0),[p.costume(v('面板')),p.goto(0,0),p.front(),p.show()],[p.hide()])])])

D={'模式':'标题','面板':1,'章节':0,'health':100,'经验':0,'Agency':1,'score':0,'倒计时':12,'剩余秒':12,'逾期':0,'累计逾期':0,'T1次数':0,'T2次数':0,'AI':1,'玩家X':0,'玩家Y':0,'攻击':0,'攻击冷却':0,'无敌':0,'冲刺冷却':0,'静音':0,'选择':0,'提示':0,'提示帧':0,'在场':0,'过去等级':1,'事件已发生':0,'最近距离':999,'目标X':0,'目标Y':0,'方向X':1,'方向Y':0,'子弹伤害':1,'总时间':0,'weapon_level':1,'weapon_alive':0,'Level':1}
S=s.set;ADD=s.add
def showcard(n):return [S('模式','剧情'),S('面板',PANEL[n]),s.call('等待翻页')]
def end(n):return [S('模式','结局'),S('面板',PANEL[n]),s.send('清场'),s.b('control_stop',fields={'STOP_OPTION':['this script',None]})]
s.proc('等待翻页',[s.wait(.2),s.waituntil(s.neg(s.advance())),s.waituntil(s.advance()),s.waituntil(s.neg(s.advance()))])
s.proc('等待选择',[s.wait(.2),s.waituntil(s.both(s.neg(s.key('1')),s.neg(s.key('2')))),s.waituntil(s.either(s.key('1'),s.key('2'))),s.iff(s.key('1'),[S('选择',1)],[S('选择',2)]),s.waituntil(s.both(s.neg(s.key('1')),s.neg(s.key('2'))))])
s.proc('更新等级',[
    S('Agency',s.op('add',s.math('floor',s.op('divide',v('经验'),8)),1)),s.iff(s.gt(v('Agency'),9),[S('Agency',9)]),S('weapon_level',v('Agency')),S('Level',v('Agency')),
    S('子弹伤害',s.op('add',1,s.math('floor',s.op('divide',v('Agency'),3)))),
    s.iff(s.gt(v('Agency'),v('过去等级')),[S('过去等级',v('Agency')),S('提示',3),S('提示帧',90),s.send('升级音')])
])
s.proc('进行关卡',[
    S('面板',0),S('模式','战斗'),S('事件已发生',0),S('倒计时',v('剩余秒')),s.send('进入关卡'),
    s.until(s.either(s.lt(v('剩余秒'),.01),s.lt(v('health'),1)),[
        s.wait(.1),s.iff(s.eq(v('模式'),'战斗'),[
            ADD('剩余秒',-.1),ADD('总时间',.1),S('倒计时',s.math('ceiling',v('剩余秒'))),s.call('更新等级'),
            s.iff(s.both(s.eq(v('事件已发生'),0),s.both(s.gt(v('章节'),1),s.lt(v('剩余秒'),18))),[
                S('事件已发生',1),S('模式','剧情'),S('提示帧',0),
                s.iff(s.eq(v('章节'),2),[ADD('health',-5)]+showcard('迟到'),showcard('退回')),
                S('面板',0),S('模式','战斗'),S('无敌',30)
            ]),
            s.iff(s.gt(v('逾期'),2),[
                ADD('逾期',-3),ADD('T2次数',1),ADD('health',-12),S('模式','剧情'),S('面板',PANEL['T2']),s.play('处分'),s.send('T2',True),
                s.iff(s.gt(v('health'),0),[s.call('等待翻页'),S('面板',0),S('模式','战斗'),S('无敌',45)])
            ])
        ])
    ]),S('模式','剧情'),s.send('清场',True),s.iff(s.lt(v('health'),1),end('耗尽'))
])
seq=[S(k,val) for k,val in D.items()]+[s.send('清场',True),s.b('looks_switchbackdropto',{'BACKDROP':s.menu('looks_backdrops','BACKDROP','School')}),s.b('looks_cleargraphiceffects'),s.call('等待翻页')]
seq+=showcard('入学')+[S('剩余秒',12),s.call('进行关卡')]
seq+=showcard('禁AI')+[S('AI',0),S('经验',0),S('score',0),S('Agency',1),S('weapon_level',1),S('过去等级',1),S('章节',1),S('剩余秒',28),s.call('进行关卡')]
seq+=[S('面板',PANEL['休息']),s.call('等待选择'),s.iff(s.eq(v('选择'),1),[
    ADD('health',15),s.iff(s.gt(v('health'),100),[S('health',100)]),ADD('health',-10),ADD('T1次数',1),S('面板',PANEL['T1']),s.play('处分'),s.send('T1',True),s.call('等待翻页')
],[ADD('health',-4),ADD('经验',4)]),s.call('更新等级')]
seq+=showcard('晚自习')+[S('章节',2),S('剩余秒',34),s.call('进行关卡')]
seq+=[ADD('health',-8)]+showcard('荣誉')+[S('章节',3),S('剩余秒',36),s.call('进行关卡')]
seq+=showcard('相信')+[S('章节',4),S('剩余秒',38),s.call('进行关卡')]
seq+=[S('面板',PANEL['选择']),s.call('等待选择'),s.iff(s.eq(v('选择'),2),[
    S('模式','结局动画'),S('面板',PANEL['反抗']),s.send('清场',True),s.play('处分'),s.send('die',True)]+end('T3'),[
    s.iff(s.both(s.gt(v('score'),29),s.gt(v('Agency'),4)),end('奖学金'),end('落选'))])]
s.flag([s.send('新游戏')]);s.receive('新游戏',seq)
s.keyhat('r',[s.iff(s.eq(v('模式'),'结局'),[s.send('新游戏')])])
s.keyhat('p',[s.iff(s.eq(v('模式'),'战斗'),[S('模式','暂停'),S('面板',PANEL['暂停'])],[s.iff(s.eq(v('模式'),'暂停'),[S('面板',0),S('模式','战斗')])])])
s.keyhat('m',[S('静音',s.op('subtract',1,v('静音')))])
s.flag([s.forever([s.b('sound_setvolumeto',{'VOLUME':s.op('multiply',s.op('subtract',1,v('静音')),45)}),s.wait(.1)])])

# The user's own player drawings, weapons, enemy drawing and robot stay in use.
player,pb=target('学生',copy.deepcopy(original['targets'][1]['costumes']),sounds=[sound('升级',[(523,.5),(784,.3),(1046,.2)],.4),sound('受伤',[(120,.6),(96,.4)],.2)])
player['comments']=copy.deepcopy(original['targets'][1]['comments'])
player['size']=60
pb.flag([pb.hide(),pb.size(60),pb.forever([
    pb.iff(pb.eq(v('模式'),'战斗'),[
        pb.show(),pb.set('方向X',0),pb.set('方向Y',0),
        pb.iff(pb.either(pb.key('w'),pb.key('up arrow')),[pb.set('方向Y',1)]),pb.iff(pb.either(pb.key('s'),pb.key('down arrow')),[pb.set('方向Y',-1)]),
        pb.iff(pb.either(pb.key('a'),pb.key('left arrow')),[pb.set('方向X',-1)]),pb.iff(pb.either(pb.key('d'),pb.key('right arrow')),[pb.set('方向X',1)]),
        pb.b('motion_changexby',{'DX':pb.op('multiply',v('方向X'),3.6)}),pb.b('motion_changeyby',{'DY':pb.op('multiply',v('方向Y'),3.6)}),
        pb.iff(pb.gt(v('冲刺冷却'),0),[pb.add('冲刺冷却',-1)]),
        pb.iff(pb.both(pb.key('q'),pb.both(pb.gt(v('Agency'),2),pb.lt(v('冲刺冷却'),1))),[
            pb.set('冲刺冷却',90),pb.set('无敌',20),pb.b('motion_changexby',{'DX':pb.op('multiply',v('方向X'),45)}),pb.b('motion_changeyby',{'DY':pb.op('multiply',v('方向Y'),45)})
        ]),
        pb.iff(pb.gt(pb.xy('x'),215),[pb.b('motion_setx',{'X':215})]),pb.iff(pb.lt(pb.xy('x'),-215),[pb.b('motion_setx',{'X':-215})]),
        pb.iff(pb.gt(pb.xy('y'),107),[pb.b('motion_sety',{'Y':107})]),pb.iff(pb.lt(pb.xy('y'),-127),[pb.b('motion_sety',{'Y':-127})]),
        pb.set('玩家X',pb.xy('x')),pb.set('玩家Y',pb.xy('y')),
        pb.iff(pb.gt(v('无敌'),0),[pb.add('无敌',-1),pb.effect('GHOST',45),pb.effect('COLOR',15)],[pb.effect('GHOST',0),pb.effect('COLOR',0)]),
        pb.iff(pb.gt(v('攻击冷却'),0),[pb.add('攻击冷却',-1)]),pb.iff(pb.gt(v('攻击'),0),[pb.add('攻击',-1)]),
        pb.iff(pb.both(pb.either(pb.key('space'),pb.mouse()),pb.lt(v('攻击冷却'),1)),[
            pb.set('攻击',3),pb.set('攻击冷却',pb.op('subtract',16,pb.math('floor',pb.op('divide',v('Agency'),2))))
        ])
    ],[pb.iff(pb.eq(v('模式'),'暂停'),[],[pb.hide()])]),
    pb.b('sound_setvolumeto',{'VOLUME':pb.op('multiply',pb.op('subtract',1,v('静音')),55)})
])])
pb.receive('进入关卡',[pb.goto(0,-35),pb.costume('costume3'),pb.set('玩家X',0),pb.set('玩家Y',-35),pb.set('无敌',45),pb.set('攻击',0),pb.set('攻击冷却',0),pb.set('冲刺冷却',0)])
pb.receive('受伤',[pb.play('受伤')]);pb.receive('升级音',[pb.play('升级')])

# Enemy AI and per-clone cooldown prevent one hit from damaging all enemies.
paper=rect(6,2,24,31,'#fff5d8','#766d55',2)+text(18,18,'作',11,'#655745','middle')+line(10,24,26,24,'#b3a080')
redpaper=paper+text(20,28,'退',15,'#b5393f','middle')
enemy,e=target('作业怪',copy.deepcopy(original['targets'][2]['costumes'])+[costume('作业',paper,36,36),costume('退回',redpaper,36,36)],local={'种类':1,'耐久':1,'寿命':0,'命中冷却':0,'边':0,'速度':1})
e.flag([e.hide(),e.forever([e.wait(e.op('subtract',.95,e.op('multiply',v('章节'),.055))),e.iff(e.both(e.eq(v('模式'),'战斗'),e.lt(v('在场'),34)),[e.clone()])])])
e.flag([e.forever([e.set('最近距离',999),e.send('寻找目标',True),e.wait(.05)])])
e.receive('寻找目标',[e.iff(e.both(e.eq(v('模式'),'战斗'),e.lt(v('种类'),3)),[
    e.iff(e.lt(e.distance('学生'),v('最近距离')),[e.set('最近距离',e.distance('学生')),e.set('目标X',e.xy('x')),e.set('目标Y',e.xy('y'))])
])])
# Mark the hidden template so it is never selected as a target.
enemy['variables'][vid('种类')]=['种类',3]
e.hat('control_start_as_clone',[
    e.add('在场',1),e.set('种类',1),e.set('耐久',1),e.set('寿命',0),e.set('命中冷却',0),e.set('边',e.rnd(1,4)),
    e.iff(e.gt(v('章节'),1),[e.iff(e.lt(e.rnd(1,100),19),[e.set('种类',3)])]),
    e.iff(e.both(e.gt(v('章节'),1),e.eq(v('种类'),1)),[e.iff(e.lt(e.rnd(1,100),38),[e.set('种类',2),e.set('耐久',e.op('add',2,e.math('floor',e.op('divide',v('章节'),2))))])]),
    e.iff(e.eq(v('种类'),3),[e.costume('costume1'),e.size(55),e.effect('COLOR',125),e.effect('BRIGHTNESS',-15)],[e.costume(e.op('add',v('种类'),1)),e.size(90)]),
    e.set('速度',e.op('add',.85,e.op('multiply',v('章节'),.1))),e.iff(e.eq(v('种类'),3),[e.set('速度',1.5)]),
    e.iff(e.eq(v('边'),1),[e.goto(-225,e.rnd(-120,105))]),e.iff(e.eq(v('边'),2),[e.goto(225,e.rnd(-120,105))]),
    e.iff(e.eq(v('边'),3),[e.goto(e.rnd(-210,210),115)]),e.iff(e.eq(v('边'),4),[e.goto(e.rnd(-210,210),-135)]),e.show(),
    e.forever([e.iff(e.eq(v('模式'),'战斗'),[
        e.add('寿命',1),e.towards('学生'),e.move(v('速度')),e.iff(e.gt(v('命中冷却'),0),[e.add('命中冷却',-1)]),
        e.iff(e.both(e.lt(v('种类'),3),e.both(e.lt(v('命中冷却'),1),e.either(
            e.b('sensing_touchingobject',{'TOUCHINGOBJECTMENU':e.menu('sensing_touchingobjectmenu','TOUCHINGOBJECTMENU','武器')}),
            e.both(e.eq(v('AI'),1),e.gt(v('攻击'),0))))),[
            e.add('耐久',e.op('multiply',v('子弹伤害'),-1)),e.set('命中冷却',7),e.move(-9),
            e.iff(e.lt(v('耐久'),1),[e.add('score',1),e.add('经验',e.op('add',v('种类'),1)),e.add('在场',-1),e.delete()])
        ]),
        e.iff(e.both(e.lt(e.distance('学生'),21),e.lt(v('无敌'),1)),[
            e.add('health',-7),e.set('无敌',42),e.send('受伤'),e.move(-30),e.set('提示',2),e.set('提示帧',75)
        ]),
        e.iff(e.both(e.lt(v('种类'),3),e.gt(v('寿命'),e.op('subtract',430,e.op('multiply',v('章节'),25)))),[
            e.add('逾期',1),e.add('累计逾期',1),e.set('提示',1),e.set('提示帧',90),e.add('在场',-1),e.delete()
        ]),
        e.iff(e.both(e.eq(v('种类'),3),e.gt(v('寿命'),270)),[e.add('在场',-1),e.delete()])
    ])])
])
e.receive('清场',[e.delete(),e.hide(),e.set('在场',0)])
e.receive('进入关卡',[e.delete(),e.hide(),e.set('在场',0)])

aim,a=target('瞄准点',[costume('点',circle(1,1,1,'#fff'),2,2)])
a.flag([a.hide(),a.forever([a.goto(v('目标X'),v('目标Y'))])])
weapon,w=target('武器',copy.deepcopy(original['targets'][3]['costumes']),local={'飞行帧':0},sounds=[sound('发射',[(660,.3),(990,.1)],.07)])
weapon['rotationStyle']='all around'
w.flag([w.hide(),w.forever([
    w.iff(w.both(w.eq(v('模式'),'战斗'),w.eq(v('攻击'),3)),[w.clone(),w.play('发射')]),
    w.b('sound_setvolumeto',{'VOLUME':w.op('multiply',w.op('subtract',1,v('静音')),26)})
])])
w.hat('control_start_as_clone',[
    w.goto(v('玩家X'),v('玩家Y')),w.costume(v('weapon_level')),w.size(85),w.iff(w.eq(v('weapon_level'),8),[w.size(30)]),
    w.iff(w.mouse(),[w.towards('_mouse_')],[w.towards('瞄准点')]),w.set('飞行帧',0),w.show(),
    w.until(w.gt(v('飞行帧'),45),[
        w.iff(w.eq(v('模式'),'战斗'),[w.move(9),w.add('飞行帧',1),
            w.iff(w.either(w.gt(w.math('abs',w.xy('x')),235),w.gt(w.math('abs',w.xy('y')),150)),[w.delete()])
        ]),w.wait(.02)
    ]),w.delete()
])
w.receive('清场',[w.delete(),w.hide()]);w.receive('进入关卡',[w.delete(),w.hide()])
robot,r=target('AI好伙伴',copy.deepcopy(original['targets'][4]['costumes']))
r.flag([r.hide(),r.size(20),r.forever([r.iff(r.both(r.eq(v('模式'),'战斗'),r.eq(v('AI'),1)),[r.goto(r.op('subtract',v('玩家X'),30),r.op('add',v('玩家Y'),12)),r.show()],[r.hide()])])])

# Transparent HUD overlays do not change or distort the user's backgrounds.
def hud(k):
    labels=['第一幕  AI好伙伴陪你大杀四方','第二幕  进入AI班失去AI变回初级','第三幕  不断打怪随机事件','第三幕  你还在不断写作业','第三幕  Agency还能继续提升！']
    b=rect(0,0,480,51,'#111b27',opacity=.92)+rect(0,324,480,36,'#111b27',opacity=.94)
    b+=text(12,15,labels[k],9,'#edd079')+text(465,15,'AI 可用' if k==0 else 'AI 禁用',8,'#83dbcf' if k==0 else '#f09c93','end')
    for x,l in [(12,'精神'),(111,'Agency'),(230,'作业'),(344,'剩余')]:b+=text(x,37,l,9,'#c0cccf')
    b+=text(12,339,'WASD / 方向键 移动   空格 自动瞄准   鼠标按住 手动射击',8.6)
    b+=text(12,353,'Q 冲刺（Lv.3）   P 暂停   M 静音   白纸 / 红章能打，红怪要躲！',8,'#acbfbd')
    return b
ht,h=target('信息条',[costume('界面'+str(k),hud(k)) for k in range(5)])
h.flag([h.hide(),h.forever([h.iff(h.eq(v('模式'),'战斗'),[h.costume(h.op('add',v('章节'),1)),h.show()],[h.hide()])])])
digits=[costume(str(i),text(22,20,str(i),15,'#fff0bf','middle'),44,26) for i in range(151)]
for name,var,x in [('精神值','health',-170),('Agency值','Agency',-51),('作业数','score',49),('剩余时间','倒计时',164)]:
    nt,n=target(name,digits)
    n.flag([n.hide(),n.goto(x,147),n.forever([n.iff(n.eq(v('模式'),'战斗'),[
        n.costume(n.op('add',n.math('floor',v(var)),1)),n.front(),n.show()
    ],[n.hide()])])])
notices=['你的作业逾期了','你受伤了','你变得越来越强了！']
no,nb=target('通知',[costume(n,rect(68,292,344,25,'#15202b',r=3,opacity=.94)+text(240,309,n,11,'#f0d08a','middle')) for n in notices])
nb.flag([nb.hide(),nb.forever([nb.iff(nb.both(nb.eq(v('模式'),'战斗'),nb.gt(v('提示帧'),0)),[
    nb.costume(v('提示')),nb.add('提示帧',-1),nb.front(),nb.show()
],[nb.hide()])])])

# Keep all original scenes and effects exactly as supplied. Added controllers only
# send their existing broadcasts; R also replays the original School/reset pair.
for n,val in D.items():stage['variables'][vid(n)]=[n,val]
stage['broadcasts']={i:n for n,i in BCAST.items()}
for t in targets:
    for b in t['blocks'].values():
        if b['opcode']=='event_broadcast_menu':
            n=b['fields']['BROADCAST_OPTION'][0];b['fields']['BROADCAST_OPTION'][1]=bc(n)
stage['currentCostume']=0
pt.update(visible=True,currentCostume=0,layerOrder=100)
for i,t in enumerate(targets):
    if t['name']!='剧情':t['layerOrder']=i
stage['comments']['implementation']={'blockId':None,'x':1000,'y':0,'width':450,'height':200,'minimized':False,'text':'以 Scratch_Project_(1).sb3 为基础完成。\n原 Stage 的53块场景积木原样保留：T1、T2、die 由玩法触发。\nAI体验 → 禁AI → 作业/升级 → T1选择 → T2逾期 → 荣誉事件 → 奖学金/反抗。\nWASD/方向键移动，空格自动瞄准，鼠标手动，Q冲刺，P暂停，M静音，结局R重玩。'}

def validate():
    for k,b in original['targets'][0]['blocks'].items():assert stage['blocks'][k]==b,('Original stage changed',k)
    assert stage['costumes']==original['targets'][0]['costumes']
    for t in targets:
        for key,b in t['blocks'].items():
            for field in ['next','parent']:
                if b.get(field):assert b[field] in t['blocks'],(t['name'],key,field)
            for n,inp in b['inputs'].items():
                if isinstance(inp[1],str):assert inp[1] in t['blocks'],(t['name'],key,n)
        for c in t['costumes']:assert c['md5ext'] in assets
    for n in z.namelist():
        if n!='project.json':assert assets[n]==z.read(n)
validate()
project=dict(targets=targets,monitors=[],extensions=[],meta={'semver':'3.0.0','vm':'0.2.0','agent':'Native Scratch 3 project'})
(ROOT/'project.json').write_text(json.dumps(project,ensure_ascii=False,indent=2))
(ROOT/'story-panels.json').write_text(json.dumps(PANEL,ensure_ascii=False,indent=2))
with zipfile.ZipFile(OUT/'AI创新班_完整版.sb3','w',zipfile.ZIP_DEFLATED) as out:
    out.writestr('project.json',json.dumps(project,ensure_ascii=False,separators=(',',':')))
    for n,data in assets.items():out.writestr(n,data)
print(json.dumps({'output':str(OUT/'AI创新班_完整版.sb3'),'targets':len(targets),'blocks':sum(len(t['blocks']) for t in targets),'original_stage_blocks_preserved':53,'original_assets_preserved':25},ensure_ascii=False))
