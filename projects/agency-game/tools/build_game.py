"""Build an editable, extension-free Scratch 3 game and its vector artwork."""
from pathlib import Path
import copy, hashlib, io, json, math, random, struct, wave, zipfile
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'; OUT.mkdir(exist_ok=True)
SOURCE=Path('/Users/yourname/Downloads/Scratch_Project.sb3')
assets={}; targets=[]; monitors=[]
font=TTFont('/System/Library/Fonts/Hiragino Sans GB.ttc',fontNumber=0)
cmap=font.getBestCmap(); glyphs=font.getGlyphSet(); units=font['head'].unitsPerEm
glyph_cache={}

def text(x,y,s,size=12,fill='#e9e4db',anchor='start',spacing=0):
    """Outline glyphs so Chinese survives Scratch import on any computer."""
    widths=[]; paths=[]
    for c in str(s):
        g=cmap.get(ord(c),'.notdef')
        if g not in glyph_cache:
            p=SVGPathPen(glyphs); glyphs[g].draw(p)
            glyph_cache[g]=(p.getCommands(),glyphs[g].width)
        d,w=glyph_cache[g]; paths.append(d);widths.append(w*size/units+spacing)
    total=sum(widths); cursor=x-(total/2 if anchor=='middle' else total if anchor=='end' else 0)
    out=[]
    for d,w in zip(paths,widths):
        if d: out.append(f'<path d="{d}" transform="translate({cursor:.2f},{y}) scale({size/units:.6f},{-size/units:.6f})" fill="{fill}"/>')
        cursor+=w
    return ''.join(out)

def rect(x,y,w,h,fill,stroke='none',r=0,opacity=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" opacity="{opacity}"/>'
def line(x,y,x2,y2,c='#414b50',width=1,opacity=1):
    return f'<path d="M{x},{y} L{x2},{y2}" fill="none" stroke="{c}" stroke-width="{width}" opacity="{opacity}"/>'
def circle(x,y,r,c,stroke='none',opacity=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{stroke}" opacity="{opacity}"/>'
def svg(body,w=480,h=360):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'
def costume(name,body,w=480,h=360,cx=None,cy=None):
    data=svg(body,w,h).encode(); aid=hashlib.md5(data).hexdigest(); assets[aid+'.svg']=data
    return {'name':name,'bitmapResolution':1,'dataFormat':'svg','assetId':aid,'md5ext':aid+'.svg','rotationCenterX':w/2 if cx is None else cx,'rotationCenterY':h/2 if cy is None else cy}

def sound(name,freqs,duration=.3,volume=.22):
    rate=22050; b=io.BytesIO()
    with wave.open(b,'wb') as f:
        f.setparams((1,2,rate,0,'NONE','not compressed'))
        for i in range(int(rate*duration)):
            t=i/rate; env=min(1,t/.02)*(1-t/duration)**2
            v=sum(math.sin(2*math.pi*hz*t)*gain for hz,gain in freqs)*env*volume
            f.writeframesraw(struct.pack('<h',int(max(-1,min(1,v))*32700)))
    data=b.getvalue(); aid=hashlib.md5(data).hexdigest(); assets[aid+'.wav']=data
    return dict(name=name,assetId=aid,dataFormat='wav',format='',rate=rate,sampleCount=int(rate*duration),md5ext=aid+'.wav')

V={}; BCAST={}
def vid(n):
    if n not in V: V[n]='v'+str(len(V))
    return V[n]
def bc(n):
    if n not in BCAST:BCAST[n]='msg'+str(len(BCAST))
    return BCAST[n]
class Ref:
    def __init__(self,n):self.n=n
class Var:
    def __init__(self,n):self.n=n
def v(n):return Var(n)

class Blocks:
    def __init__(self):self.d={};self.count=0;self.hats=0
    def b(self,op,inputs=None,fields=None,shadow=False,mutation=None):
        self.count+=1; k=f'b{self.count}'
        b=dict(opcode=op,next=None,parent=None,inputs={},fields=fields or {},shadow=shadow,topLevel=False)
        self.d[k]=b
        for n,val in (inputs or {}).items():b['inputs'][n]=self.inp(val,k,n)
        if mutation:b['mutation']=mutation
        return Ref(k)
    def inp(self,val,parent,key):
        if isinstance(val,Ref):self.d[val.n]['parent']=parent;return [2,val.n]
        if isinstance(val,Var):return [3,[12,val.n,vid(val.n)],[10,'']]
        if isinstance(val,list):
            if not val:return [2,None]
            first=self.seq(val,parent);return [2,first.n]
        return [1,[4 if isinstance(val,(int,float)) else 10,str(val)]]
    def seq(self,seq,parent):
        for i,r in enumerate(seq):
            self.d[r.n]['parent']=parent if i==0 else seq[i-1].n
            if i:self.d[seq[i-1].n]['next']=r.n
        return seq[0]
    def hat(self,op,seq,fields=None):
        h=self.b(op,fields=fields); b=self.d[h.n];b.update(topLevel=True,x=30+(self.hats%3)*500,y=30+(self.hats//3)*500);self.hats+=1
        if seq:b['next']=self.seq(seq,h.n).n
        return h
    def flag(self,seq):return self.hat('event_whenflagclicked',seq)
    def receive(self,n,seq):return self.hat('event_whenbroadcastreceived',seq,{'BROADCAST_OPTION':[n,bc(n)]})
    def keyhat(self,key,seq):return self.hat('event_whenkeypressed',seq,{'KEY_OPTION':[key,None]})
    def set(self,n,value):return self.b('data_setvariableto',{'VALUE':value},{'VARIABLE':[n,vid(n)]})
    def add(self,n,value):return self.b('data_changevariableby',{'VALUE':value},{'VARIABLE':[n,vid(n)]})
    def op(self,op,a,b):return self.b('operator_'+op,{('NUM1' if op in ['add','subtract','multiply','divide','mod'] else 'OPERAND1'):a,('NUM2' if op in ['add','subtract','multiply','divide','mod'] else 'OPERAND2'):b})
    def eq(self,a,b):return self.op('equals',a,b)
    def gt(self,a,b):return self.op('gt',a,b)
    def lt(self,a,b):return self.op('lt',a,b)
    def both(self,a,b):return self.op('and',a,b)
    def either(self,a,b):return self.op('or',a,b)
    def neg(self,a):return self.b('operator_not',{'OPERAND':a})
    def math(self,op,a):return self.b('operator_mathop',{'NUM':a},{'OPERATOR':[op,None]})
    def rnd(self,a,b):return self.b('operator_random',{'FROM':a,'TO':b})
    def iff(self,c,yes,no=None):return self.b('control_if_else' if no is not None else 'control_if',dict(CONDITION=c,SUBSTACK=yes,**({'SUBSTACK2':no} if no is not None else {})))
    def forever(self,seq):return self.b('control_forever',{'SUBSTACK':seq})
    def repeat(self,n,seq):return self.b('control_repeat',{'TIMES':n,'SUBSTACK':seq})
    def until(self,c,seq):return self.b('control_repeat_until',{'CONDITION':c,'SUBSTACK':seq})
    def wait(self,n):return self.b('control_wait',{'DURATION':n})
    def waituntil(self,c):return self.b('control_wait_until',{'CONDITION':c})
    def menu(self,op,field,value):return self.b(op,fields={field:[value,None]},shadow=True)
    def key(self,k):return self.b('sensing_keypressed',{'KEY_OPTION':self.menu('sensing_keyoptions','KEY_OPTION',k)})
    def mouse(self):return self.b('sensing_mousedown')
    def advance(self):return self.either(self.key('space'),self.mouse())
    def send(self,n,wait=False):return self.b('event_broadcastandwait' if wait else 'event_broadcast',{'BROADCAST_INPUT':self.menu('event_broadcast_menu','BROADCAST_OPTION',n)})
    def goto(self,x,y):return self.b('motion_gotoxy',{'X':x,'Y':y})
    def xy(self,axis):return self.b('motion_'+axis+'position')
    def costume(self,n):return self.b('looks_switchcostumeto',{'COSTUME':n if isinstance(n,Ref) or isinstance(n,Var) else self.menu('looks_costume','COSTUME',n)})
    def show(self):return self.b('looks_show')
    def hide(self):return self.b('looks_hide')
    def front(self):return self.b('looks_gotofrontback',fields={'FRONT_BACK':['front',None]})
    def size(self,n):return self.b('looks_setsizeto',{'SIZE':n})
    def effect(self,n,value):return self.b('looks_seteffectto',{'VALUE':value},{'EFFECT':[n,None]})
    def towards(self,n):return self.b('motion_pointtowards',{'TOWARDS':self.menu('motion_pointtowards_menu','TOWARDS',n)})
    def distance(self,n):return self.b('sensing_distanceto',{'DISTANCETOMENU':self.menu('sensing_distancetomenu','DISTANCETOMENU',n)})
    def move(self,n):return self.b('motion_movesteps',{'STEPS':n})
    def clone(self):return self.b('control_create_clone_of',{'CLONE_OPTION':self.menu('control_create_clone_of_menu','CLONE_OPTION','_myself_')})
    def delete(self):return self.b('control_delete_this_clone')
    def play(self,n):return self.b('sound_play',{'SOUND_MENU':self.menu('sound_sounds_menu','SOUND_MENU',n)})
    def proc(self,n,seq):
        m={'tagName':'mutation','children':[],'proccode':n,'argumentids':'[]','argumentnames':'[]','argumentdefaults':'[]','warp':'false'}
        proto=self.b('procedures_prototype',shadow=True,mutation=m)
        h=self.hat('procedures_definition',seq); self.d[h.n]['inputs']['custom_block']=[1,proto.n];self.d[proto.n]['parent']=h.n
    def call(self,n):return self.b('procedures_call',mutation={'tagName':'mutation','children':[],'proccode':n,'argumentids':'[]','warp':'false'})

def target(n,costumes,stage=False,local=None,sounds=None):
    t=dict(isStage=stage,name=n,variables={vid(k):[k,val] for k,val in (local or {}).items()},lists={},broadcasts={},blocks={},comments={},currentCostume=0,costumes=costumes,sounds=sounds or [],volume=65,layerOrder=len(targets))
    if stage:t.update(tempo=60,videoTransparency=50,videoState='off',textToSpeechLanguage=None)
    else:t.update(visible=False,x=0,y=0,size=100,direction=90,draggable=False,rotationStyle="don't rotate")
    targets.append(t); b=Blocks();t['blocks']=b.d;return t,b

def eye(x,y,scale=1,color='#b65956'):
    return f'<g transform="translate({x},{y}) scale({scale})"><path d="M-16,0 Q0,-14 16,0 Q0,14 -16,0" fill="none" stroke="{color}"/>'+circle(0,0,4,color)+'</g>'

def scene(k):
    palettes=[('#334747','#1a302f','#739080','#97c4b1'),('#394347','#242d31','#81877d','#c1c4b8'),('#202932','#141e27','#435664','#718b94'),('#302831','#221b26','#685460','#bd7471'),('#2c2026','#190f18','#54333d','#c48b84'),('#20191e','#0d0b10','#493039','#bd6560')]
    wall,floor,edge,accent=palettes[k]
    s=rect(0,0,480,360,floor)+rect(0,54,480,75,wall)
    for x in range(-100,601,60):s+=line(240,100,x,330,edge,1,.28)
    for y in [145,176,214,259,314]:s+=line(0,y,480,y,edge,1,.25)
    for x in [30,386]:
        s+=rect(x,65,64,53,'#142027',edge)+rect(x+5,70,54,43,accent,opacity=.13)+line(x+32,65,x+32,118,edge)+line(x,91,x+64,91,edge)
        if k>=3:s+=eye(x+32,90,1.3)
    s+=rect(139,63,202,52,'#142926' if k<2 else '#13171c',edge)+text(240,85,['欢迎来到 AI 创新班','工具已被收回','晚自习 · 请保持安静','荣誉属于服从的人','退回。修改。重新提交。','你的努力，谁来定义？'][k],11,accent,'middle')
    s+=text(240,103,['在这里，让未来发生。','禁止使用人工智能','熄灯时间：待定','最终解释权归学校所有','提交之后，仍是提交。','AGENCY DOES NOT OPEN THIS DOOR'][k],6.8,accent,'middle')
    for x in [6,426]:
        for y in [142,198,254]:
            skew=(y-142)*.1 if k>=4 else 0
            s+=rect(x-skew,y,48,25,wall,edge,r=2)+rect(x+9-skew,y+27,28,8,wall,edge)
    s+=rect(0,0,480,54,'#0d151a')+line(16,53,464,53,edge)+rect(0,325,480,35,'#0b1116')
    if k>=3:
        for i in range(k-1):s+=eye(110+i*85,292-(i%2)*14,.55,'#653b46')
    if k>=4:
        s+=text(61,188,'不合格',12,'#75454a',spacing=3)+text(321,267,'重新提交',10,'#75454a')
        s+=line(0,129,480,143,'#753b49',2,.4)+line(0,305,480,299,'#753b49',2,.4)
    if k==5:
        for x in [111,132,347,368]:s+=rect(x,55,3,269,'#805b62',opacity=.33)
        s+=text(240,176,'继续努力',25,'#5e3842','middle',4)+text(240,206,'继续努力',17,'#47303a','middle',9)
    return s

scenes=[costume('场景'+str(k),scene(k)) for k in range(6)]
stage,s=target('Stage',scenes,True,sounds=[sound('校铃',[(440,1),(661,.45),(887,.2)],1.6),sound('禁令',[(110,1),(117,.7),(53,.3)],1.2),sound('低鸣',[(55,.45),(58,.3),(82,.2)],3,volume=.12)])

def panel(kicker,title,lines,footer='空格 / 点击  继续',tone='#b3c6ba',stamp=None):
    p=rect(0,0,480,360,'#070d12',opacity=.92)
    p+=line(27,36,453,36,'#57615f')+text(28,29,'AGENCY   /   围墙之内',8,tone)+text(452,29,kicker,8,tone,'end')
    p+=text(29,89,title,25,'#e9e4dc')+rect(29,107,28,3,tone)
    for i,l in enumerate(lines):p+=text(30,140+i*23,l,11,'#bbc0bb')
    p+=line(29,301,451,301,'#47504e')+text(30,326,footer,9,tone)
    if stamp:p+=f'<g transform="rotate(-8 391 258)">{rect(339,237,105,39,"none",tone)}{text(391,263,stamp,17,tone,"middle")}</g>'
    return p

titlebody=scene(5)+rect(0,0,480,360,'#0a1117',opacity=.78)
for x in [335,355,375,395,415,435]:titlebody+=line(x,0,x-35,360,'#bd9692',1,.2)
titlebody+=text(30,40,'一则关于成长、服从与失去的校园寓言',8,'#b7bcb0')+text(27,103,'AGENCY',54,'#e0dfd2')+text(32,148,'围墙之内',30,'#d1cbbf',spacing=7)
titlebody+=line(32,168,302,168,'#8c6765')+text(33,194,'你相信，只要不断变强，',11,'#b5bbb3')+text(33,214,'规则就再也困不住你。',11,'#b5bbb3')+text(33,248,'这里的墙，正在学习你的形状。',9,'#c2857d')
titlebody+=rect(31,281,233,32,'#a4b8a6')+text(147,302,'空格 / 点击  进入创新班',11,'#101a20','middle')+text(32,338,'约 4 分钟  ·  键盘游玩  ·  微恐 / 无跳脸',8,'#7e8d85')
panels=[costume('封面',titlebody)]
PANEL={}
def card(name,kicker,title,lines,footer='空格 / 点击  继续',tone='#adc0af',stamp=None):
    PANEL[name]=len(panels)+1;panels.append(costume(name,panel(kicker,title,lines,footer,tone,stamp)))
card('入学','录取通知','你进入了 AI 创新班。',['高中生活开始了。你很高兴。','AI 是你的超级武器，作业似乎不再可怕。','为了奖学金，你准备在这里大杀四方。','方向键 / WASD 移动，按住空格清除纸张。','先试一试：这是你最后的十秒自由。'])
card('禁用','规则更新 001','老师居然禁止了你的 AI。',['“创新班不等于允许你使用人工智能。”','屏幕熄灭了。你感到生气，也感到疑惑。','你只能从初始武器——一支铅笔开始。','可奖学金就在前面。你决定继续努力。','清作业获得 Agency；撑到倒计时结束。'],tone='#c08379',stamp='禁止使用')
card('休息','课间 · 选择','你只是想休息一会儿。',['晚自习还没有开始。你的手腕已经发酸。','屏幕上的小游戏亮了起来。','1  玩一会儿游戏：精神 +18','2  继续写作业：Agency 经验 +4，精神 −4','按数字键选择。'],footer='1  放松一下                  2  继续学习')
card('T1','处分记录 / T1','老师静步出现在你身后。',['你甚至没有听见脚步声。','“还有心情玩？看来作业太少。”','你收获了 T1 处罚：精神 −10。','休息记录被写进档案。游戏图标消失了。','下一节：没有尽头的晚自习。'],tone='#cc8a7d',stamp='T1 · 警告')
card('夜晚','第二章','晚自习没有结束铃。',['你不断写作业。天黑了，灯却更亮了。','精神 −4，经验 +4。你又多做了一点。','“留白”迟到记录已经生成。','作业逾期累计 3 次，触发一次 T2 处罚。','红色监视者无法被笔消除，请绕开它。'],tone='#a5b2be')
card('夜晚T1','第二章','晚自习没有结束铃。',['天黑了，灯却更亮了。','你想起刚才那张处分单，手又握紧了笔。','“留白”迟到记录已经生成。','作业逾期累计 3 次，触发一次 T2 处罚。','红色监视者无法被笔消除，请绕开它。'],tone='#a5b2be')
card('荣誉','名单调整','你被移出了荣誉等级课堂。',['你明明变得更强了。','老师没有看你：“你不太适合这里。”','名单调整与成绩无关。精神 −8。','你又一次相信：只要 Agency 再高一点……','从现在起，盖红章的退回作业需要多改一次。'],tone='#bd8c96',stamp='资格取消')
card('退回','审阅意见','你的作业被退回修改了。',['第一次：格式有问题。','第二次：态度有问题。','第三次：没有具体意见，请继续修改。','你不断写作业，面对不合理的种种制度。','你变得越来越强。走廊也越来越长。'],tone='#bf7a79',stamp='退回修改')
card('围墙','最后一节','规则开始长出眼睛。',['窗户不再朝向外面。','你的 Agency 不断提升，笔也越来越有力。','可每当你完成一道题，墙就向内挪一点。','你相信，不合理的规则不会一直困住你。','再坚持一节。奖学金审核就在门后。'],tone='#bd7777')
card('T2','处分记录 / T2','你总是赶不完那些作业。',['“别人怎么能按时完成？”','讨厌的作业没有减少。你却被讨厌了。','你收获了 T2 处罚：精神 −12。','每累计 3 份逾期作业，会再次触发 T2。','计时已暂停。合上处分单，继续回到座位。'],tone='#c87874',stamp='T2 · 记过')
card('选择','终审 · 选择','门后，是你的奖学金。',['你已经学会在所有目光中低头写字。','奖学金条件：完成 22 份作业，Agency ≥ 5。','1  接受审核，承诺继续遵守所有规定。','2  公开反抗：为什么努力要换来这些？','反抗将触发 T3 开除。这次选择无法撤回。'],footer='1  接受审核                  2  公开反抗',tone='#c79b83')
card('奖学金','结局 01 / 合格的人','你拿到了奖学金。',['老师终于认可你了。','你笑了一下，像是按要求交出的表情。','曾经想做的 AI 作品，还躺在禁用的电脑里。','你的 Agency 很高。你的名字很小。','下一学期，请继续努力。'],footer='R  再玩一次',tone='#c3b090',stamp='审核通过')
card('失格','结局 02 / 再努力一点','奖学金审核未通过。',['“你已经很努力了，但还不够。”','门关上了。里面还有下一位同学。','你没有被开除，也没有得到奖励。','桌上留下新的作业，和没有解释的退回。','这所学校，不缺下一次机会的承诺。'],footer='R  再玩一次',tone='#a89d9e',stamp='未达标准')
card('T3','结局 03 / 你居然敢','你试图反抗学校。',['“你居然敢反抗！”','你被开除了。T3，游戏结束。','“没有人会在意你的努力。”他们说。','你的 Agency 没有变低，门却不再为你打开。','走出校门时，你第一次没有听下一声铃。'],footer='R  再玩一次',tone='#d1837b',stamp='T3 · 开除')
card('耗尽','结局 04 / 静音','你没有力气再握住笔。',['最后一张作业滑落到地上。','校铃响了，所有人继续低头。','这一次，你没有赶上。','系统里的原因是：个人状态欠佳。','屏幕还亮着。你的座位空了。'],footer='R  再玩一次',tone='#879598',stamp='精神耗尽')
card('暂停','PAUSED','暂时离开目光。',['计时与所有追击已经暂停。','WASD / 方向键：移动','按住空格：挥笔；Q：冲刺（Agency 3 级）','每 6 点经验升一级；作业 +2，退回作业 +3。','P 返回游戏。M 切换声音。'],footer='P  继续',tone='#9ab3ae')
panelt,p=target('剧情与结局',panels)
p.flag([p.hide(),p.forever([p.iff(p.gt(v('面板'),0),[p.costume(v('面板')),p.goto(0,0),p.front(),p.show()],[p.hide()])])])

# Original assets remain available as alternate costumes in the editable file.
z=zipfile.ZipFile(SOURCE);original=json.loads(z.read('project.json'))
for n in z.namelist():
    if n!='project.json':assets[n]=z.read(n)
studentart=circle(17,30,13,'#000',opacity=.23)+rect(6,17,22,17,'#63877f',r=5)+rect(10,29,6,7,'#1e292e')+rect(20,29,6,7,'#1e292e')+circle(17,13,10,'#c7c6ab')+f'<path d="M7 13 Q4 0 17 2 Q30 0 28 15 L24 9 L11 10Z" fill="#263037"/>'+rect(12,13,2,2,'#263037')+rect(21,13,2,2,'#263037')+line(28,24,34,13,'#e1c796',3)
hurt=studentart+rect(4,3,28,32,'#b45760',r=10,opacity=.45)
st,pb=target('学生',[costume('学生',studentart,38,38),costume('受伤',hurt,38,38)]+original['targets'][1]['costumes'],sounds=[sound('挥笔',[(700,.35),(1010,.1)],.08),sound('受伤',[(120,.6),(96,.4)],.25),sound('升级',[(523,.45),(784,.25),(1046,.15)],.45)])

def S(n,value):return s.set(n,value)
def ADD(n,value):return s.add(n,value)
def showcard(name):return [S('模式','剧情'),S('面板',PANEL[name]),s.call('等待翻页')]
def end(name):return [S('模式','结局'),S('面板',PANEL[name]),s.send('清场'),s.b('control_stop',fields={'STOP_OPTION':['this script',None]})]
defaults={'模式':'标题','面板':1,'章节':0,'精神':100,'经验':0,'Agency':1,'已交作业':0,'倒计时':10,'剩余秒':10,'逾期':0,'累计逾期':0,'T1':0,'T2':0,'AI':1,'玩家X':0,'玩家Y':-40,'攻击':0,'攻击序号':0,'攻击冷却':0,'攻击范围':70,'无敌':0,'冲刺冷却':0,'异变':0,'静音':0,'选择':0,'提示':'','提示帧':0,'在场':0,'漩涡强度':0,'鱼眼强度':0,'帧':0,'过去等级':1}
s.proc('等待翻页',[s.wait(.25),s.waituntil(s.neg(s.advance())),s.waituntil(s.advance()),s.waituntil(s.neg(s.advance()))])
s.proc('等待选择',[s.wait(.25),s.waituntil(s.both(s.neg(s.key('1')),s.neg(s.key('2')))),s.waituntil(s.either(s.key('1'),s.key('2'))),s.iff(s.key('1'),[S('选择',1)],[S('选择',2)]),s.waituntil(s.both(s.neg(s.key('1')),s.neg(s.key('2'))))])
s.proc('进行一节课',[
    S('面板',0),S('模式','战斗'),S('倒计时',v('剩余秒')),s.send('进入关卡'),
    s.until(s.either(s.lt(v('剩余秒'),.01),s.lt(v('精神'),1)),[
        s.wait(.1),s.iff(s.eq(v('模式'),'战斗'),[
            ADD('剩余秒',-.1),S('倒计时',s.math('ceiling',v('剩余秒'))),
            s.iff(s.gt(v('逾期'),2),[
                ADD('逾期',-3),ADD('T2',1),ADD('精神',-12),S('异变',65),s.play('禁令'),
                s.iff(s.gt(v('精神'),0),showcard('T2')+[S('面板',0),S('模式','战斗'),S('无敌',30)])
            ])
        ])
    ]),S('模式','剧情'),s.send('清场'),s.iff(s.lt(v('精神'),1),end('耗尽'))
])
seq=[S(k,val) for k,val in defaults.items()]+[s.send('清场'),s.b('looks_cleargraphiceffects'),s.call('等待翻页')]+showcard('入学')+[s.play('校铃'),S('剩余秒',10),s.call('进行一节课')]
seq+=showcard('禁用')+[s.play('禁令'),S('AI',0),S('经验',0),S('已交作业',0),S('Agency',1),S('章节',1),S('剩余秒',25),s.call('进行一节课')]
seq+=[S('面板',PANEL['休息']),s.call('等待选择'),s.iff(s.eq(v('选择'),1),[
    S('精神',s.op('add',v('精神'),18)),s.iff(s.gt(v('精神'),100),[S('精神',100)]),ADD('精神',-10),ADD('T1',1),S('异变',60),s.play('禁令')]+showcard('T1')+showcard('夜晚T1'),[
    ADD('精神',-4),ADD('经验',4)]+showcard('夜晚'))]
seq += [S('章节',2),S('剩余秒',27),S('提示','留白迟到：请解释你的态度。'),S('提示帧',150),s.call('进行一节课')]
seq += [ADD('精神',-8),S('异变',50)]+showcard('荣誉')+[S('章节',3),S('剩余秒',28),s.call('进行一节课')]
seq += showcard('退回')+[S('章节',4),S('剩余秒',28),s.call('进行一节课')]
seq += showcard('围墙')+[S('章节',5),S('剩余秒',30),s.call('进行一节课')]
seq += [S('面板',PANEL['选择']),s.call('等待选择'),s.iff(s.eq(v('选择'),2),end('T3'),[
    s.iff(s.both(s.gt(v('已交作业'),21),s.gt(v('Agency'),4)),end('奖学金'),end('失格'))])]
s.flag([s.send('新游戏')]);s.receive('新游戏',seq)
s.keyhat('r',[s.iff(s.eq(v('模式'),'结局'),[s.send('新游戏')])])
s.keyhat('p',[s.iff(s.eq(v('模式'),'战斗'),[S('模式','暂停'),S('面板',PANEL['暂停'])],[s.iff(s.eq(v('模式'),'暂停'),[S('面板',0),S('模式','战斗')])])])
s.keyhat('m',[S('静音',s.op('subtract',1,v('静音')))])
# Native Scratch effects: the environment continuously distorts with stress.
s.flag([s.forever([
    s.b('looks_switchbackdropto',{'BACKDROP':s.op('add',v('章节'),1)}),
    S('漩涡强度',s.op('add',s.op('multiply',v('章节'),7),s.op('add',s.op('multiply',s.op('subtract',100,v('精神')),.65),v('异变')))),
    S('鱼眼强度',s.op('add',s.op('multiply',v('章节'),6),s.op('multiply',s.op('subtract',100,v('精神')),.55))),
    s.effect('WHIRL',s.op('add',v('漩涡强度'),s.op('multiply',s.math('sin',s.op('multiply',v('帧'),1.5)),s.op('multiply',v('章节'),2)))),
    s.effect('FISHEYE',s.op('add',v('鱼眼强度'),s.op('multiply',s.math('sin',v('帧')),v('章节')))),
    s.effect('COLOR',s.op('multiply',v('章节'),2)),s.effect('BRIGHTNESS',s.op('multiply',v('章节'),-2)),
    s.effect('PIXELATE',s.op('divide',v('异变'),9)),
    s.iff(s.eq(v('模式'),'战斗'),[ADD('帧',1),s.iff(s.gt(v('异变'),0),[ADD('异变',-1)])]),
    s.b('sound_setvolumeto',{'VOLUME':s.op('multiply',s.op('subtract',1,v('静音')),45)}),s.wait(.05)
])])
s.flag([s.forever([s.wait(3.4),s.iff(s.both(s.eq(v('模式'),'战斗'),s.gt(v('章节'),1)),[s.play('低鸣')])])])

# Player movement, attacks, protection frames, and Agency scaling.
pb.flag([pb.hide(),pb.forever([
    pb.iff(pb.eq(v('模式'),'战斗'),[
        pb.show(),pb.front(),
        pb.iff(pb.either(pb.key('w'),pb.key('up arrow')),[pb.b('motion_changeyby',{'DY':3.1})]),
        pb.iff(pb.either(pb.key('s'),pb.key('down arrow')),[pb.b('motion_changeyby',{'DY':-3.1})]),
        pb.iff(pb.either(pb.key('a'),pb.key('left arrow')),[pb.b('motion_changexby',{'DX':-3.1})]),
        pb.iff(pb.either(pb.key('d'),pb.key('right arrow')),[pb.b('motion_changexby',{'DX':3.1})]),
        pb.iff(pb.gt(pb.xy('x'),202),[pb.b('motion_setx',{'X':202})]),pb.iff(pb.lt(pb.xy('x'),-202),[pb.b('motion_setx',{'X':-202})]),
        pb.iff(pb.gt(pb.xy('y'),49),[pb.b('motion_sety',{'Y':49})]),pb.iff(pb.lt(pb.xy('y'),-125),[pb.b('motion_sety',{'Y':-125})]),
        pb.set('玩家X',pb.xy('x')),pb.set('玩家Y',pb.xy('y')),
        pb.set('Agency',pb.op('add',pb.math('floor',pb.op('divide',v('经验'),6)),1)),
        pb.iff(pb.gt(v('Agency'),8),[pb.set('Agency',8)]),
        pb.iff(pb.gt(v('Agency'),v('过去等级')),[pb.set('过去等级',v('Agency')),pb.play('升级'),pb.set('提示','Agency 提升。笔更有力，规则也在收紧。'),pb.set('提示帧',90)]),
        pb.iff(pb.gt(v('攻击冷却'),0),[pb.add('攻击冷却',-1)]),
        pb.iff(pb.gt(v('攻击'),0),[pb.add('攻击',-1)]),
        pb.iff(pb.gt(v('无敌'),0),[pb.add('无敌',-1),pb.costume('受伤'),pb.effect('GHOST',35)],[pb.costume('学生'),pb.effect('GHOST',0)]),
        pb.iff(pb.gt(v('冲刺冷却'),0),[pb.add('冲刺冷却',-1)]),
        pb.iff(pb.both(pb.key('q'),pb.both(pb.gt(v('Agency'),2),pb.lt(v('冲刺冷却'),1))),[
            pb.set('冲刺冷却',100),pb.set('无敌',18),
            pb.iff(pb.either(pb.key('a'),pb.key('left arrow')),[pb.b('motion_changexby',{'DX':-40})]),pb.iff(pb.either(pb.key('d'),pb.key('right arrow')),[pb.b('motion_changexby',{'DX':40})]),
            pb.iff(pb.either(pb.key('w'),pb.key('up arrow')),[pb.b('motion_changeyby',{'DY':40})]),pb.iff(pb.either(pb.key('s'),pb.key('down arrow')),[pb.b('motion_changeyby',{'DY':-40})])
        ]),
        pb.iff(pb.both(pb.key('space'),pb.lt(v('攻击冷却'),1)),[
            pb.add('攻击序号',1),pb.set('攻击',5),pb.set('攻击冷却',pb.op('subtract',17,v('Agency'))),
            pb.iff(pb.eq(v('AI'),1),[pb.set('攻击范围',300)],[pb.set('攻击范围',pb.op('add',46,pb.op('multiply',v('Agency'),5)))]),pb.play('挥笔')
        ])
    ],[pb.iff(pb.eq(v('模式'),'暂停'),[],[pb.hide()])]),
    pb.b('sound_setvolumeto',{'VOLUME':pb.op('multiply',pb.op('subtract',1,v('静音')),45)})
])])
pb.receive('进入关卡',[pb.goto(0,-50),pb.set('玩家X',0),pb.set('玩家Y',-50),pb.set('无敌',35),pb.set('攻击',0),pb.set('攻击冷却',0),pb.set('冲刺冷却',0)])
pb.receive('受伤',[pb.play('受伤')])

pulsebody=circle(100,100,90,'none','#b1cba9',opacity=.5)+f'<path d="M28 146 A87 87 0 0 1 161 38" fill="none" stroke="#d3d4ab" stroke-width="9" stroke-linecap="round"/>'+line(155,32,172,18,'#e6d5a4',4)
pulse,ab=target('笔迹',[costume('铅笔',pulsebody,200,200),costume('AI',circle(100,100,94,'#79dcb7',opacity=.1)+circle(100,100,95,'none','#7cc2ad')+line(0,100,200,100,'#7cc2ad')+line(100,0,100,200,'#7cc2ad'),200,200)])
ab.flag([ab.hide(),ab.forever([ab.iff(ab.both(ab.eq(v('模式'),'战斗'),ab.gt(v('攻击'),0)),[
    ab.goto(v('玩家X'),v('玩家Y')),ab.size(ab.op('divide',v('攻击范围'),.95)),ab.costume(ab.op('add',v('AI'),1)),ab.effect('GHOST',ab.op('multiply',ab.op('subtract',5,v('攻击')),17)),ab.show()
],[ab.hide()])])])

paperbody=rect(8,3,25,34,'#d4cfb6','#8c9c91',2)+rect(12,8,9,3,'#737a6b')+line(12,17,28,17,'#929884')+line(12,22,28,22,'#929884')+line(12,27,23,27,'#929884')
redpaper=paperbody+text(19,24,'退',16,'#a7474a','middle')+line(4,29,33,12,'#b04c4f',2)
enemyart=rect(4,10,35,24,'#582d3b','#b57377',r=10)+eye(22,22,.9,'#dea59a')+line(10,34,5,40,'#b57377')+line(32,34,38,40,'#b57377')
et,e=target('作业与监视者',[costume('作业',paperbody,42,42),costume('退回作业',redpaper,42,42),costume('监视者',enemyart,44,44)]+original['targets'][2]['costumes'],local={'种类':1,'耐久':1,'寿命':0,'上次攻击':0,'边':0,'速度':1,'在场标记':0})
e.flag([e.hide(),e.forever([e.wait(e.op('subtract',1.2,e.op('multiply',v('章节'),.075))),e.iff(e.both(e.eq(v('模式'),'战斗'),e.lt(v('在场'),35)),[e.clone()])])])
spawn=[e.set('在场标记',1),e.add('在场',1),e.set('种类',1),e.set('耐久',1),e.set('寿命',0),e.set('上次攻击',v('攻击序号')),e.set('边',e.rnd(1,4)),
    e.iff(e.gt(v('章节'),1),[e.iff(e.lt(e.rnd(1,100),22),[e.set('种类',3)])]),
    e.iff(e.both(e.gt(v('章节'),2),e.eq(v('种类'),1)),[e.iff(e.lt(e.rnd(1,100),42),[e.set('种类',2),e.set('耐久',2)])]),
    e.costume(v('种类')),e.set('速度',e.op('add',.65,e.op('multiply',v('章节'),.09))),
    e.iff(e.eq(v('种类'),3),[e.set('速度',e.op('add',1,e.op('multiply',v('章节'),.08)))]),
    e.iff(e.eq(v('边'),1),[e.goto(-218,e.rnd(-125,60))]),e.iff(e.eq(v('边'),2),[e.goto(218,e.rnd(-125,60))]),
    e.iff(e.eq(v('边'),3),[e.goto(e.rnd(-200,200),65)]),e.iff(e.eq(v('边'),4),[e.goto(e.rnd(-200,200),-135)]),e.show(),
    e.forever([e.iff(e.eq(v('模式'),'战斗'),[
        e.add('寿命',1),e.towards('学生'),e.move(v('速度')),
        e.iff(e.both(e.lt(v('种类'),3),e.both(e.gt(v('攻击'),0),e.both(e.neg(e.eq(v('上次攻击'),v('攻击序号'))),e.lt(e.distance('学生'),v('攻击范围'))))),[
            e.set('上次攻击',v('攻击序号')),e.add('耐久',-1),e.effect('BRIGHTNESS',25),e.move(-12),
            e.iff(e.lt(v('耐久'),1),[e.add('已交作业',1),e.add('经验',e.op('add',v('种类'),1)),e.add('在场',-1),e.delete()])
        ]),
        e.iff(e.both(e.lt(e.distance('学生'),24),e.lt(v('无敌'),1)),[
            e.add('精神',-7),e.set('无敌',40),e.set('异变',40),e.send('受伤'),e.move(-40),e.set('提示','你受伤了。老师的目光没有移开。'),e.set('提示帧',70)
        ]),
        e.iff(e.both(e.lt(v('种类'),3),e.gt(v('寿命'),e.op('subtract',420,e.op('multiply',v('章节'),18)))),[
            e.add('逾期',1),e.add('累计逾期',1),e.set('提示','你的作业逾期了。记录已自动生成。'),e.set('提示帧',100),e.add('在场',-1),e.delete()
        ]),
        e.iff(e.both(e.eq(v('种类'),3),e.gt(v('寿命'),290)),[e.add('在场',-1),e.delete()])
    ])])]
e.hat('control_start_as_clone',spawn)
e.receive('清场',[e.delete(),e.hide(),e.set('在场',0)])
e.receive('进入关卡',[e.delete(),e.hide(),e.set('在场',0)])

# Unwarped HUD stays readable while native effects bend the backdrop.
def hud(k):
    c=['#93b7a7','#babaae','#819aaa','#b8909c','#c38c89','#c98d81'][k]
    labels=['序章  /  入学','01  /  禁用之后','02  /  无尽晚自习','03  /  荣誉除名','04  /  红笔回廊','05  /  围墙之内']
    body=rect(0,0,480,54,'#0d151a')+rect(0,325,480,35,'#0b1116')+line(16,53,464,53,'#435152')
    body+=text(16,16,labels[k],8,c)+text(462,16,'AI · ONLINE' if k==0 else 'AI · PROHIBITED',7,'#8cb8a7' if k==0 else '#bc7770','end')
    for x,label in [(16,'精神'),(115,'AGENCY'),(221,'已交作业'),(341,'倒计时')]:body+=text(x,40,label,8,'#b4b9b7')
    body+=text(16,340,'WASD / 方向键  移动     按住空格  挥笔     Q  冲刺（Lv.3）',7.6,'#a6b1ad')+text(16,352,'P  暂停        M  静音        纸张靠近后挥笔；躲开红色监视者',7,'#718581')
    return body
ht,h=target('清晰信息层',[costume('信息'+str(k),hud(k)) for k in range(6)])
h.flag([h.hide(),h.forever([h.iff(h.eq(v('模式'),'战斗'),[h.costume(h.op('add',v('章节'),1)),h.front(),h.show()],[h.hide()])])])

# Numbers are native costumes rather than variable monitors floating over endings.
numbercostumes=[costume(str(i),text(24,20,str(i),15,'#e2ded0','middle'),48,27) for i in range(101)]
for name,var,x in [('精神值','精神',-165),('Agency值','Agency',-59),('作业值','已交作业',60),('时间值','倒计时',171)]:
    nt,n=target(name,numbercostumes)
    n.flag([n.hide(),n.goto(x,144),n.forever([n.iff(n.eq(v('模式'),'战斗'),[n.costume(n.op('add',n.math('floor',v(var)),1)),n.front(),n.show()],[n.hide()])])])

# Small notices give collisions and overdue work readable consequences.
notices=['你的作业逾期了。记录已自动生成。','你受伤了。老师的目光没有移开。','Agency 提升。笔更有力，规则也在收紧。','留白迟到：请解释你的态度。']
note,nb=target('通知',[costume(t,rect(50,288,380,29,'#0c1116',r=3,opacity=.93)+text(240,307,t,9,'#c8a296','middle')) for t in notices])
nb.flag([nb.hide(),nb.forever([nb.iff(nb.both(nb.eq(v('模式'),'战斗'),nb.gt(v('提示帧'),0)),[nb.costume(v('提示')),nb.add('提示帧',-1),nb.front(),nb.show()],[nb.hide()])])])

# A quiet progress line makes attack reach, cooldown and remaining health legible.
heartbody=rect(0,0,100,3,'#9aa98c')
health,he=target('精神条',[costume('精神条',heartbody,100,3,cx=0,cy=1.5)])
he.flag([he.hide(),he.goto(-224,126),he.forever([he.iff(he.eq(v('模式'),'战斗'),[he.size(v('精神')),he.show(),he.front()],[he.hide()])])])

stage['variables']={vid(n):[n,val] for n,val in defaults.items()}
stage['broadcasts']={i:n for n,i in BCAST.items()}
stage['currentCostume']=5
panelt.update(visible=True,currentCostume=0,layerOrder=100)
# Local variables use separate IDs; omit them from the stage map.
for t in targets:
    for b in t['blocks'].values():
        if b['opcode']=='event_broadcast_menu':
            name=b['fields']['BROADCAST_OPTION'][0]; b['fields']['BROADCAST_OPTION'][1]=bc(name)
stage['broadcasts']={i:n for n,i in BCAST.items()}
stage['comments']['about']={'blockId':None,'x':20,'y':-220,'width':440,'height':180,'minimized':False,'text':'《Agency：围墙之内》\n基于用户 Scratch_Project.sb3 的移动、追击、受伤原型扩展。\n所有玩法均为 Scratch 3 原生积木。Stage 的独立循环直接使用 WHIRL / FISHEYE / COLOR / BRIGHTNESS / PIXELATE；精神下降与处罚会增强背景扭曲。HUD 独立保持可读。\n剧本基调：压抑、制度异化、反抗的悲剧。按 R 在结局重新开始。'}
project={'targets':targets,'monitors':monitors,'extensions':[],'meta':{'semver':'3.0.0','vm':'0.2.0','agent':'Agency native Scratch game builder'}}

def validate():
    errors=[]
    for t in targets:
        blocks=t['blocks']
        for key,b in blocks.items():
            for field in ['next','parent']:
                ref=b.get(field)
                if ref and ref not in blocks:errors.append((t['name'],key,field,ref))
            for k,inp in b['inputs'].items():
                if isinstance(inp[1],str) and inp[1] not in blocks:errors.append((t['name'],key,k,inp))
        for c in t['costumes']:
            if c['md5ext'] not in assets:errors.append(('asset',c['md5ext']))
    if errors:raise RuntimeError(errors)

validate()
(ROOT/'assets'/'title.svg').write_text(svg(titlebody))
(ROOT/'project.json').write_text(json.dumps(project,ensure_ascii=False,indent=2))
with zipfile.ZipFile(OUT/'Agency_围墙之内.sb3','w',zipfile.ZIP_DEFLATED) as dest:
    dest.writestr('project.json',json.dumps(project,ensure_ascii=False,separators=(',',':')))
    for name,data in assets.items():dest.writestr(name,data)
print(json.dumps({'output':str(OUT/'Agency_围墙之内.sb3'),'sprites':len(targets)-1,'blocks':sum(len(t['blocks']) for t in targets),'assets':len(assets),'panels':PANEL},ensure_ascii=False,indent=2))
