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
        for n,val in (inputs or {}).items():
            if val != []: b['inputs'][n]=self.inp(val,k,n)
        if mutation:b['mutation']=mutation
        return Ref(k)
    def inp(self,val,parent,key):
        if isinstance(val,Ref):self.d[val.n]['parent']=parent;return [1 if self.d[val.n]['shadow'] else 2,val.n]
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
