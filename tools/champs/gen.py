import math, json
W_,H_=45,33
class G:
    def __init__(s): s.g=[['.']*W_ for _ in range(H_)]
    def set(s,x,y,c):
        x,y=int(round(x)),int(round(y))
        if 0<=x<W_ and 0<=y<H_: s.g[y][x]=c
    def get(s,x,y): return s.g[y][x] if 0<=x<W_ and 0<=y<H_ else '.'
    def ell(s,cx,cy,rx,ry,c,ang=0,shade=None,only=None):
        ca,sa=math.cos(math.radians(ang)),math.sin(math.radians(ang))
        R=int(max(rx,ry))+2
        for y in range(int(cy)-R,int(cy)+R+1):
            for x in range(int(cx)-R,int(cx)+R+1):
                dx,dy=x-cx,y-cy; u=dx*ca+dy*sa; v=-dx*sa+dy*ca
                d=(u/rx)**2+(v/ry)**2
                if d<=1.0:
                    if only and s.get(x,y) not in only: continue
                    ch=c
                    if shade:
                        lt,dk=shade
                        if v< -ry*0.35 and d>0.15: ch=lt
                        elif v> ry*0.45: ch=dk
                    s.set(x,y,ch)
    def disc(s,cx,cy,r,c,only=None): s.ell(cx,cy,r+.01,r+.01,c,only=only)
    def poly(s,pts,c,only=None):
        xs=[p[0] for p in pts]; ys=[p[1] for p in pts]
        for y in range(int(min(ys)),int(max(ys))+1):
            for x in range(int(min(xs)),int(max(xs))+1):
                ins=False; j=len(pts)-1
                for i in range(len(pts)):
                    xi,yi=pts[i]; xj,yj=pts[j]
                    if (yi>y)!=(yj>y) and x < (xj-xi)*(y-yi)/(yj-yi+1e-9)+xi: ins=not ins
                    j=i
                if ins and (not only or s.get(x,y) in only): s.set(x,y,c)
    def line(s,x0,y0,x1,y1,c,only=None):
        n=int(max(abs(x1-x0),abs(y1-y0)))or 1
        for i in range(n+1):
            x=x0+(x1-x0)*i/n; y=y0+(y1-y0)*i/n
            if not only or s.get(int(round(x)),int(round(y))) in only: s.set(x,y,c)
    def path(s,pts,c):
        for a,b in zip(pts,pts[1:]): s.line(*a,*b,c)
    def outline(s,body,c='k'):
        add=[]
        for y in range(H_):
            for x in range(W_):
                if s.g[y][x]=='.' and any(s.get(x+dx,y+dy) in body for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): add.append((x,y))
        for x,y in add: s.g[y][x]=c
    def rows(s): return [''.join(r) for r in s.g]
M=lambda y:32-y
def sym(f):
    """applique f(mirror) pour le haut puis le bas"""
    f(lambda y:y); f(lambda y:32-y)
def wing(g,bx,by,tx,ty,wd,fill='w',edge='W',vein='v',both=True):
    def one(m):
        cx,cy=(bx+tx)/2,(m(by)+m(ty))/2; L=math.hypot(tx-bx,m(ty)-m(by))/2
        ang=math.degrees(math.atan2(m(ty)-m(by),tx-bx))
        g.ell(cx,cy,L,wd,edge,ang); g.ell(cx,cy,L-1,wd-1,fill,ang)
        g.line(bx,m(by),cx+(tx-cx)*.8,cy+(m(ty)-cy)*.8,vein)
    if both: sym(one)
    else: one(lambda y:y)
WA={'a':((22,13),(4,3)),'b':((22,13),(3,11))}
def legs(g,c='l',k=1.0,skip=()):
    L=[((25,12),(27,6),(33,1)),((23,12),(22,5),(20,0)),((21,13),(15,8),(9,4))]
    for i,pts in enumerate(L):
        for side in (0,1):
            if (i,side) in skip: continue
            m=(lambda y:y) if side==0 else (lambda y:32-y)
            p=[(x if j==0 else pts[0][0]+(x-pts[0][0])*k, m(y if j==0 else pts[0][1]+(y-pts[0][1])*k)) for j,(x,y) in enumerate(pts)]
            g.path(p,c)
def proboscis(g,c='p',x0=34,x1=44): g.line(x0,16,x1,16,c)
def blood(g,x0,x1,ry=1.2,cy=16,only=None):
    for x in range(x0,x1+1):
        for y in range(int(cy-ry),int(cy+ry)+1): g.set(x,y,'R') if not only or g.get(x,y) in only else None

OUT={}; PAL={}
def champ(id,pal):
    def deco(fn):
        OUT[id]={f:fn(f) for f in 'ab'}; PAL[id]=pal; return fn
    return deco

# ---------- 2 Aedes (tigre) : compact noir rayé blanc, longues pattes baguées
@champ('tigre',{'w':'#eef4ff','W':'#a9bcd6','v':'#cdd9ea','k':'#05050a','b':'#161616','B':'#202020','S':'#3a3a3a','s':'#2c2c2c','o':'#f4f4f4','h':'#141414','E':'#e0102a','e':'#ffffff','p':'#101010','l':'#1b1b1b','L':'#f4f4f4'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.6)
    legs(g,'l',1.25)
    for y in range(H_):
        for x in range(W_):
            if g.get(x,y)=='l' and (x+y)%4==0: g.set(x,y,'L')
    g.ell(11,16,8.5,3.6,'b',shade=('s','B')); g.ell(24,16,5,4.4,'B',shade=('S','b')); g.ell(31,16,2.8,2.7,'h')
    for x in (6,9,12,15,18): g.line(x,13,x,19,'o',only='bsB')
    g.path([(22,13),(24,15),(24,17),(22,19)],'o'); g.path([(26,13),(25,15),(25,17),(26,19)],'o')
    blood(g,6,16,1,only='bsBo')
    g.outline('bsBShRo')
    g.set(32,14,'E');g.set(33,14,'E');g.set(32,18,'E');g.set(33,18,'E'); proboscis(g)
    return g.rows()

# ---------- 3 Lumen (fluo) : translucide, lanterne au bout
@champ('fluo',{'w':'#d6fffd','W':'#5fe9e2','v':'#a8f7f2','k':'#06433f','b':'#2fbfb6','s':'#66e3d9','B':'#1c8f96','S':'#43b9bd','h':'#1c8f96','E':'#eaffb0','e':'#ffffff','p':'#5fe9e2','l':'#3df0e0','g':'#d8ff7a','G':'#ffffff','q':'#7dffa8'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.4)
    legs(g,'l',1.1)
    for r,c in ((6.5,'q'),):
        for y in range(H_):
            for x in range(W_):
                d=math.hypot(x-4,y-16)
                if 4.2<d<=r and (x+y)%2==0: g.set(x,y,c)
    g.ell(13,16,8,2.4,'b',shade=('s','b')); g.disc(4,16,3.8,'g'); g.disc(4,16,1.8,'G')
    g.ell(24,16,4.6,4,'B',shade=('S','B')); g.ell(31,16,2.7,2.6,'h')
    blood(g,9,19,0.6,only='bs')
    g.outline('bsBShgGR')
    g.set(32,14,'E');g.set(32,18,'E'); proboscis(g)
    return g.rows()

# ---------- 4 Morgan (pirate) : trapu, trompe-sabre, aile déchirée, jambe de bois, bandana
@champ('pirate',{'w':'#e6edf5','W':'#8c9db0','v':'#c3cfdc','k':'#1a0f08','b':'#5a3a24','s':'#7a5236','B':'#6b4529','S':'#8a6040','h':'#5a3a24','E':'#111111','e':'#ffffff','p':'#c9ced6','P':'#7d838c','l':'#2b1d14','j':'#8a5a2b','r':'#c0242e','o':'#f2d0a0'})
def _(f):
    g=G(); (b,t)=WA[f]
    wing(g,*b,*t,2.8,both=False)
    m=lambda y:32-y; cx,cy=(b[0]+t[0])/2,(m(b[1])+m(t[1]))/2; L=math.hypot(t[0]-b[0],m(t[1])-m(b[1]))/2; ang=math.degrees(math.atan2(m(t[1])-m(b[1]),t[0]-b[0]))
    g.ell(cx,cy,L,2.8,'W',ang); g.ell(cx,cy,L-1,1.8,'w',ang)
    for i in range(6):
        px=t[0]+(b[0]-t[0])*i/14; py=m(t[1])+(m(b[1])-m(t[1]))*i/14
        if i%2==0: g.disc(px,py+(1 if i%4==0 else -1),1.2,'.')
    legs(g,'l',0.9,skip=((0,1),))
    g.line(25,20,27,25,'j'); g.line(26,20,28,25,'j'); g.line(27,25,29,29,'j'); g.line(28,25,30,29,'j')
    g.ell(11,16,9,4.6,'b',shade=('s','b')); g.ell(24,16,6,5.4,'B',shade=('S','b')); g.ell(31,16,3.2,3,'h')
    blood(g,5,16,1.4,only='bs')
    g.ell(30.5,14.6,2.8,1.6,'r',only='hk.')
    g.outline('bsBShRr')
    g.set(32,18,'E'); g.line(31,14,33,15,'E')
    g.path([(34,16),(38,16),(41,17),(43,19)],'p'); g.path([(34,17),(38,17),(41,18)],'P')
    return g.rows()

# ---------- 5 Nox (pyjama) : papillon de nuit, grandes ailes rondes duveteuses
@champ('pyjama',{'w':'#4a3c86','W':'#6d5cc4','v':'#3b2f6b','k':'#140e2a','b':'#7a68b8','s':'#9b8ad6','B':'#8a78c8','S':'#b9a7ef','h':'#9b8ad6','E':'#1b1430','e':'#ffffff','p':'#4b3d85','l':'#b9a7ef','o':'#d8ccff','n':'#c9bdf5'})
def _(f):
    g=G()
    if f=='a':
        sym(lambda m:(g.ell(13,m(7),10.5,7,'W',-20),g.ell(13,m(7),9.5,6,'w',-20),g.disc(11,m(6),2,'o'),g.disc(17,m(9),1.2,'o')))
    else:
        sym(lambda m:(g.ell(12,m(10),11,5.5,'W',-6),g.ell(12,m(10),10,4.5,'w',-6),g.disc(10,m(9),1.6,'o')))
    legs(g,'l',0.7)
    for i,x in enumerate((4,8,12,16)): g.disc(x,16,3.4-i*0.1,'b'); g.disc(x-0.6,15,1.4,'s')
    g.ell(23,16,4.8,4.6,'B',shade=('S','b')); g.ell(30,16,3,3,'h')
    blood(g,3,17,0.6,only='bs')
    g.outline('bsBSh')
    for y in (13,19): g.line(31,y,33,y,'E')
    for side in (1,-1):
        for i in range(5): g.set(33+i,16-side*(3+i),'n'); g.set(33+i,16-side*(2+i),'n') if i%2==0 else None
    g.line(33,16,38,16,'p')
    return g.rows()

# ---------- 6 Volt (robot) : rotor, modules
@champ('robot',{'w':'#bfe9ff','W':'#7fa6c2','k':'#1c2430','b':'#8796ab','s':'#b6c2d2','B':'#a8b6c8','S':'#d0dae6','h':'#8796ab','E':'#ff3b3b','e':'#ffd0d0','p':'#cfd8e3','l':'#5f6d80','y':'#7cf5ff','m':'#3a4556'})
def _(f):
    g=G()
    legs(g,'l',1.0)
    for x0 in (2,8,14):
        g.poly([(x0,13),(x0+5,13),(x0+5,19),(x0,19)],'b'); g.line(x0,13,x0+5,13,'s')
    g.poly([(19,11),(29,11),(29,21),(19,21)],'B'); g.line(19,11,29,11,'S'); g.line(19,12,19,20,'S')
    g.poly([(29,13),(33,12),(35,14),(35,18),(33,20),(29,19)],'h')
    blood(g,3,18,1,only='b')
    g.outline('bsBShR')
    g.disc(33,16,1.3,'E')
    proboscis(g,'p',36,44)
    # rotor
    if f=='a': g.line(10,6,38,26,'W'); g.line(10,26,38,6,'W'); g.line(11,6,39,26,'w'); g.line(11,26,39,6,'w')
    else: g.line(24,0,24,32,'W'); g.line(25,0,25,32,'w'); g.line(9,16,40,16,'w',only='.k')
    g.disc(24,16,1.6,'m')
    return g.rows()

# ---------- 7 Vlad (vampire) : ailes chauve-souris, col à pointes, double crochet
@champ('vampire',{'w':'#4a0f1c','W':'#8a1a2c','v':'#2a060e','k':'#000000','b':'#2a0a12','s':'#3d0f1a','B':'#20080e','S':'#3a0d18','h':'#d8d0dc','E':'#ff2040','e':'#ffffff','p':'#e8e0ea','l':'#20080e','c':'#6e0f20'})
def _(f):
    g=G()
    def bat(m,spread):
        tips=[(2,m(1 if spread else 7)),(8,m(2 if spread else 9)),(14,m(3 if spread else 10))]
        pts=[(22,m(14)),(20,m(6 if spread else 10)),tips[0],(5,m(8 if spread else 12)),tips[1],(11,m(9 if spread else 13)),tips[2],(17,m(11 if spread else 14))]
        g.poly(pts,'w'); g.path([(22,m(14)),tips[0]],'v'); g.path([(22,m(14)),tips[1]],'v'); g.path([(22,m(14)),tips[2]],'v'); g.path(pts+[pts[0]],'W')
    sym(lambda m:bat(m,f=='a'))
    legs(g,'l',1.0)
    g.ell(11,16,10,2.4,'b',shade=('s','b')); g.ell(24,16,4.8,4.2,'B',shade=('S','b')); g.ell(31,16,2.8,2.7,'h')
    blood(g,4,18,0.8,only='bs')
    g.outline('bsBShR')
    for y in (11,21): 
        for x in (21,23,25): g.set(x,y,'c'); g.set(x,y+(-1 if y==11 else 1),'c')
    g.set(32,14,'E'); g.set(32,18,'E')
    g.path([(34,15),(38,14),(43,12)],'p'); g.path([(34,17),(38,18),(43,20)],'p')
    return g.rows()

# ---------- 8 Midas (doré) : coquille de scarabée en or
@champ('dore',{'w':'#fff4cc','W':'#e9c46a','v':'#f7dc8a','k':'#4a3006','b':'#e9b91f','s':'#fff3a8','B':'#c79412','S':'#f5d34a','h':'#d8a516','E':'#2ec4b6','e':'#ffffff','p':'#8a6410','l':'#7a5a10','m':'#8a6410'})
def _(f):
    g=G()
    if f=='a': wing(g,20,14,6,6,2.2)
    else: wing(g,20,14,4,12,2)
    legs(g,'l',0.75)
    g.ell(15,16,13,7,'b',shade=('s','B'))
    g.line(4,16,27,16,'m')
    blood(g,6,24,0.0,only='m')
    g.ell(29,16,2.6,3,'B'); g.ell(33,16,2.4,2.4,'h')
    g.outline('bsBShRm')
    g.set(34,14,'E'); g.set(34,18,'E'); g.disc(10,12,1,'e'); g.set(17,11,'e')
    g.line(36,16,40,16,'p'); g.line(36,15,39,15,'p')
    return g.rows()

# ---------- 9 Draco (dragon) : queue à piques, cornes, 4 ailes
@champ('dragon',{'w':'#f97316','W':'#7c2d12','v':'#c2410c','k':'#2a0606','b':'#b91c1c','s':'#dc2626','B':'#991b1b','S':'#c53030','h':'#b91c1c','E':'#fde047','e':'#ffffff','p':'#450a0a','l':'#5a1d0a','o':'#fbbf24','n':'#fde68a'})
def _(f):
    g=G()
    if f=='a': wing(g,23,13,6,2,2.6); wing(g,20,14,9,8,2)
    else: wing(g,23,13,6,8,2.4); wing(g,20,14,8,12,1.8)
    legs(g,'l',0.85)
    g.poly([(0,16),(8,14),(18,13),(18,19),(8,18)],'b'); g.ell(13,16,6,3.2,'b',shade=('s','B'))
    for x in (2,6,10,14): g.set(x,13 if x<8 else 12,'o'); g.set(x,19 if x<8 else 20,'o')
    g.ell(24,16,5.2,4.6,'B',shade=('S','b')); g.ell(31,16,3.2,3,'h')
    blood(g,5,17,0.8,only='bs')
    g.outline('bsBShRo')
    g.line(30,13,33,10,'n'); g.line(30,19,33,22,'n'); g.set(33,14,'E'); g.set(33,18,'E')
    g.line(35,16,41,16,'p'); g.line(35,15,39,15,'p'); g.line(35,17,39,17,'p')
    return g.rows()

# ---------- 10 Apis (abeille) : corps de moustique rayé, collerette, dard, pollen
@champ('abeille',{'w':'#fff7d6','W':'#e8c25a','v':'#f3e1a0','k':'#1a1400','b':'#f5b700','s':'#ffd84d','B':'#2b2108','S':'#4a3a12','h':'#2b2108','E':'#d0142f','e':'#ffffff','p':'#2b2108','l':'#2b2108','f':'#f7c948','F':'#b48300','o':'#f59e0b'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.6)
    legs(g,'l',1.05)
    sym(lambda m:g.disc(14,m(7),1.6,'o'))
    g.ell(11,16,9.5,3.6,'b',shade=('s','b'))
    for x in (5,9,13,17): g.line(x,13,x,19,'B',only='bs'); g.line(x+1,13,x+1,19,'B',only='bs')
    g.poly([(0,16),(2,15),(2,17)],'B')
    g.ell(24,16,4.8,4.4,'B',shade=('S','B'))
    for a in range(-80,81,20):
        r=math.radians(a); g.disc(26+4.6*math.cos(r),16+4.6*math.sin(r),1.2,'f')
    g.ell(31.5,16,2.8,2.7,'h')
    blood(g,4,18,0.6,only='bsB')
    g.outline('bsBShRf')
    g.set(32,14,'E');g.set(33,14,'E');g.set(32,18,'E');g.set(33,18,'E'); proboscis(g)
    return g.rows()

# ---------- 11 Ruby (coccinelle) : élytres rouges relevées
@champ('coccinelle',{'w':'#ffe4e6','W':'#fca5a5','v':'#fecdd3','k':'#140404','b':'#2a1414','s':'#4a2020','B':'#1a1a1a','S':'#333333','h':'#1a1a1a','E':'#e0102a','e':'#ffffff','p':'#1a1a1a','l':'#1a1a1a','r':'#dc2626','o':'#f87171','d':'#111111'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.4)
    legs(g,'l',1.05)
    g.ell(11,16,10,3.4,'b',shade=('s','b'))
    def ely(m):
        if f=='a': g.ell(18,m(9),7.5,3.6,'r',-35,shade=('o','r'))
        else: g.ell(16,m(11),8,3.2,'r',-12,shade=('o','r'))
    sym(ely)
    for x,y in ((15,8),(19,10),(13,11),(21,7)) if f=='a' else ((12,11),(16,10),(20,11),(10,10)):
        g.set(x,y,'d'); g.set(x,32-y,'d'); g.set(x+1,y,'d'); g.set(x+1,32-y,'d')
    g.ell(25,16,4.6,4.2,'B',shade=('S','B')); g.set(24,14,'e'); g.set(24,18,'e')
    g.ell(31,16,2.8,2.7,'h')
    blood(g,3,17,0.8,only='bs')
    g.outline('bsBShRrod')
    g.set(32,14,'E');g.set(33,14,'E');g.set(32,18,'E');g.set(33,18,'E'); proboscis(g)
    return g.rows()

# ---------- 12 Mortis (zombie) : de travers, aile trouée, patte en moins
@champ('zombie',{'w':'#c9d6b8','W':'#6b7f55','v':'#a3b38e','k':'#141c0a','b':'#5f7a3c','s':'#7d9a52','B':'#6f8a48','S':'#8aa65e','h':'#7d9a52','E':'#f4e04d','e':'#c0102a','p':'#2f3d1e','l':'#3f4a2e','x':'#c9d6b8'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.6)
    g.disc(10,6 if f=='a' else 10,1.2,'.'); g.disc(14,9 if f=='a' else 11,0.8,'.')
    m=lambda y:32-y
    tt=(t[0]+6,t[1]+3)
    cx,cy=(b[0]+tt[0])/2,(m(b[1])+m(tt[1]))/2; L=math.hypot(tt[0]-b[0],m(tt[1])-m(b[1]))/2; ang=math.degrees(math.atan2(m(tt[1])-m(b[1]),tt[0]-b[0]))
    for y in range(H_):
        for x in range(W_):
            if g.get(x,y) in 'wWv' and y>16: g.set(x,y,'.')
    g.ell(cx,cy,L,2.4,'W',ang); g.ell(cx,cy,L-1,1.4,'w',ang)
    legs(g,'l',1.0,skip=((1,1),))
    for x in range(1,21):
        cy2=16+1.8*math.sin((x-1)/20*math.pi)
        for y in range(-3,4):
            if abs(y)<=3.3*math.sin(min(1,(x)/6)*math.pi/2): g.set(x,cy2+y,'b' if y<1 else 's')
    for x in (6,9,12,15): g.set(x,17,'x'); g.set(x+1,18,'x')
    g.ell(24,16.5,5,4.4,'B',shade=('S','b'),ang=8); g.ell(31,17,2.9,2.8,'h')
    blood(g,5,15,0.5,cy=17,only='bs')
    g.outline('bsBShRx')
    g.set(32,15,'E'); g.set(33,15,'E'); g.set(32,19,'e')
    g.path([(34,17),(38,18),(42,21)],'p')
    return g.rows()

# ---------- 13 Kage (ninja) : aiguille, ailes-lames, écharpe
@champ('ninja',{'w':'#cfd4de','W':'#6b7280','v':'#9aa3b5','k':'#000000','b':'#18181b','s':'#2a2a30','B':'#18181b','S':'#2e2e36','h':'#18181b','E':'#ffffff','e':'#dc2626','p':'#d4d4d8','l':'#111111','r':'#dc2626','o':'#991b1b'})
def _(f):
    g=G()
    def blade(m):
        if f=='a': g.poly([(23,m(14)),(6,m(4)),(12,m(9)),(20,m(13))],'w'); g.path([(23,m(14)),(6,m(4))],'W')
        else: g.poly([(23,m(14)),(2,m(12)),(20,m(15))],'w'); g.path([(23,m(14)),(2,m(12))],'W')
    sym(blade)
    legs(g,'l',0.6)
    g.ell(11,16,10.5,1.7,'b',shade=('s','b')); g.ell(24,16,3.6,3,'B'); g.poly([(28,14),(34,16),(28,18)],'h')
    wave=[(27,14),(22,12),(17,11),(12,12),(7,11),(2,12)] if f=='a' else [(27,14),(22,13),(17,13),(12,14),(7,13),(2,14)]
    for (x0,y0),(x1,y1) in zip(wave,wave[1:]): g.line(x0,y0,x1,y1,'r'); g.line(x0,y0-1,x1,y1-1,'o')
    blood(g,3,18,0.0,only='bs')
    g.outline('bsBShRro')
    g.line(28,15,31,16,'e'); g.set(30,15,'E')
    g.line(35,16,44,16,'p')
    return g.rows()

# ---------- 14 Calavera (squelette) : colonne, cage thoracique, crâne, ailes en nervures
@champ('squelette',{'w':'#e7e2d4','W':'#e7e2d4','v':'#cfc8b4','k':'#2a2620','b':'#efeadb','s':'#ffffff','B':'#efeadb','S':'#ffffff','h':'#efeadb','E':'#120f24','e':'#7cf5ff','p':'#efeadb','l':'#e7e2d4','R':'#d0142f'})
def _(f):
    g=G(); (b,t)=WA[f]
    def vein(m):
        g.path([b and (b[0],m(b[1])),(t[0],m(t[1]))],'W')
        mx,my=(b[0]+t[0])/2,(m(b[1])+m(t[1]))/2
        g.path([(b[0],m(b[1])),(mx-2,my+(2 if m(0)==0 else -2)),(t[0]+2,m(t[1])+(3 if m(0)==0 else -3))],'v')
    sym(vein)
    legs(g,'l',1.0)
    for i in range(7): g.disc(18-i*2.6,16,1.3-i*0.08,'b')
    for x in (20,22,24,26):
        g.line(x,16,x-1,12,'B'); g.line(x,16,x-1,20,'B')
    g.line(19,16,27,16,'B')
    blood(g,20,26,1,only='.')
    g.ell(31,16,3.4,3.4,'h')
    g.outline('bsBSh')
    g.disc(31.5,14.5,0.8,'E'); g.disc(31.5,17.5,0.8,'E'); g.set(31,14,'e')
    g.line(35,16,43,16,'p')
    return g.rows()

# ---------- 15 Blizzard (glace) : facettes, éclats
@champ('glace',{'w':'#e0f2fe','W':'#38bdf8','v':'#bae6fd','k':'#0c2a5a','b':'#93c5fd','s':'#dbeafe','B':'#bfdbfe','S':'#eff6ff','h':'#dbeafe','E':'#0ea5e9','e':'#ffffff','p':'#e0f2fe','l':'#7dd3fc','i':'#ffffff'})
def _(f):
    g=G()
    def shard(m):
        if f=='a': g.poly([(22,m(14)),(14,m(1)),(16,m(8)),(6,m(4)),(18,m(13))],'w'); g.path([(22,m(14)),(14,m(1))],'W'); g.path([(18,m(13)),(6,m(4))],'W')
        else: g.poly([(22,m(14)),(4,m(9)),(10,m(12)),(2,m(13)),(18,m(15))],'w'); g.path([(22,m(14)),(4,m(9))],'W')
    sym(shard)
    legs(g,'l',1.0)
    g.poly([(1,16),(8,12),(16,12),(20,14),(20,18),(16,20),(8,20)],'b')
    g.line(8,12,12,16,'s'); g.line(12,16,8,20,'s'); g.line(16,12,14,16,'s'); g.line(14,16,16,20,'s')
    g.poly([(20,12),(26,11),(29,14),(29,18),(26,21),(20,20)],'B'); g.line(20,12,26,11,'S')
    g.poly([(29,13),(32,12),(34,16),(32,20),(29,19)],'h')
    blood(g,5,17,1,only='bs')
    g.outline('bsBShRi')
    g.set(31,14,'E'); g.set(31,18,'E')
    g.poly([(34,15),(44,16),(34,17)],'p')
    return g.rows()

# ---------- 16 Orion (cosmos) : nébuleuse étoilée, ailes-comètes, lunes
@champ('cosmos',{'w':'#c4b5fd','W':'#8b5cf6','v':'#a78bfa','x':'#5b4bb0','k':'#0c0a26','b':'#312e81','s':'#4338ca','B':'#3730a3','S':'#4f46e5','h':'#4338ca','E':'#fde68a','e':'#ffffff','p':'#c4b5fd','l':'#a78bfa','*':'#ffffff','o':'#fbbf24','m':'#93c5fd'})
def _(f):
    g=G()
    def comet(m):
        pts=[(22,m(13)),(2,m(2 if f=='a' else 9))]
        n=20
        for i in range(n+1):
            x=pts[0][0]+(pts[1][0]-pts[0][0])*i/n; y=pts[0][1]+(pts[1][1]-pts[0][1])*i/n
            wdt=2.6*(1-i/n)+0.4
            for d in range(-int(wdt),int(wdt)+1):
                g.set(x,y+d,'w' if i<7 else ('v' if i<13 else 'x'))
    sym(comet)
    legs(g,'l',1.0)
    g.ell(11,16,9.5,3.4,'b',shade=('s','b')); g.ell(24,16,5,4.4,'B',shade=('S','b')); g.ell(31,16,2.8,2.7,'h')
    blood(g,5,16,0.6,only='bs')
    for x,y in ((4,15),(8,17),(13,14),(17,17),(22,14),(25,18),(11,18)): g.set(x,y,'*')
    g.outline('bsBShR*')
    g.set(32,14,'E'); g.set(32,18,'E'); proboscis(g)
    if f=='a': g.disc(16,24,1.2,'o'); g.disc(31,8,1,'m')
    else: g.disc(20,25,1.2,'o'); g.disc(27,7,1,'m')
    return g.rows()

# ---------- 17 Iris (licorne) : grandes ailes de papillon irisées, trompe spirale
@champ('licorne',{'1':'#f0abfc','2':'#c4b5fd','3':'#93c5fd','4':'#86efac','W':'#7e22ce','v':'#7e22ce','k':'#2a0640','b':'#581c87','s':'#7e22ce','B':'#6b21a8','S':'#9333ea','h':'#7e22ce','E':'#ffffff','e':'#fde68a','p':'#fbbf24','l':'#6b21a8','o':'#fde68a'})
def _(f):
    g=G()
    def bw(m):
        fw=(16,m(6),9,6.5,-30) if f=='a' else (14,m(9),10,5,-10)
        hw=(10,m(11),6,4,15) if f=='a' else (9,m(13),7,3,5)
        for cx,cy,rx,ry,a in (hw,fw):
            g.ell(cx,cy,rx,ry,'W',a)
            for k,c in ((0.85,'1'),(0.62,'2'),(0.42,'3'),(0.22,'4')): g.ell(cx,cy,rx*k,ry*k,c,a)
        g.disc(fw[0]-2,fw[1],1.2,'W'); g.set(fw[0]-2,fw[1],'o')
    sym(bw)
    legs(g,'l',0.9)
    g.ell(13,16,9,2,'b',shade=('s','b')); g.ell(24,16,4,3.6,'B',shade=('S','b')); g.ell(30,16,2.6,2.5,'h')
    blood(g,7,18,0.0,only='bs')
    g.outline('bsBShR')
    g.set(31,14,'E'); g.set(31,18,'E')
    g.path([(33,16),(38,16),(41,15),(42,17),(40,18),(39,17)],'p')
    return g.rows()

# ---------- 18 Klaus (noël) : gros ventre rond, barbe-nuage, bonnet
@champ('noel',{'w':'#e6f0ff','W':'#a9c8e8','v':'#c9def2','k':'#2a0505','b':'#b91c1c','s':'#dc2626','B':'#991b1b','S':'#b91c1c','h':'#3b0d0d','E':'#ff3b3b','e':'#ffffff','p':'#7a4b2a','l':'#3b0d0d','f':'#ffffff','F':'#cbd5e1'})
def _(f):
    g=G()
    if f=='a': wing(g,22,13,10,4,2)
    else: wing(g,22,13,9,10,1.8)
    legs(g,'l',0.6)
    g.disc(12,16,8,'b'); g.ell(12,16,8,8,'b',shade=('s','B'))
    g.line(4,16,20,16,'f'); g.line(4,15,20,15,'F',only='bsB'); g.line(4,17,20,17,'F',only='bsB')
    g.ell(23,16,4,4,'B')
    for a in range(-70,71,28):
        r=math.radians(a); g.disc(31+3*math.cos(r),16+3.4*math.sin(r),1.5,'f')
    g.ell(30,16,2.4,2.4,'h')
    blood(g,6,18,2.5,only='bsB')
    g.poly([(30,11.5),(30,20.5),(21,16)],'s'); g.line(30,12,30,20,'f'); g.line(29,12,29,20,'F')
    g.disc(21,16,1.5,'f')
    g.outline('bsBShRfF')
    g.set(32,15,'E'); g.set(32,17,'E')
    g.line(33,16,38,16,'p')
    return g.rows()

# ---------- 19 Blitz (renne) : bois, nez rouge, sabots, queue pompon
@champ('renne',{'w':'#e6f0ff','W':'#a9c8e8','v':'#c9def2','k':'#1f1208','b':'#9a5b2c','s':'#b87a48','B':'#8a4f24','S':'#a8693a','h':'#a8693a','E':'#111111','e':'#ffffff','p':'#4a2a10','l':'#7c4a1e','n':'#c8955a','r':'#ef4444','q':'#fca5a5','f':'#fff7ed','z':'#1f1208'})
def _(f):
    g=G(); (b,t)=WA[f]; wing(g,*b,*t,2.4)
    L=[((25,12),(29,5),(34,0)),((23,12),(23,4),(22,0)),((21,13),(14,6),(8,1))]
    for pts in L:
        for m in (lambda y:y,lambda y:32-y):
            g.path([(x,m(y)) for x,y in pts],'l'); g.set(pts[-1][0],m(pts[-1][1]),'z')
    g.disc(3,16,2,'f')
    g.ell(12,16,8.5,3.4,'b',shade=('s','b')); g.ell(24,16,4.6,4.2,'B',shade=('S','b')); g.ell(31,16,3,2.8,'h')
    blood(g,6,17,0.6,only='bs')
    def antler(m):
        g.path([(30,m(13)),(33,m(9)),(38,m(5))],'n'); g.path([(33,m(9)),(32,m(5))],'n'); g.path([(36,m(7)),(37,m(3))],'n'); g.path([(35,m(8)),(40,m(7))],'n')
    sym(antler)
    g.outline('bsBShRf')
    g.set(31,14,'E'); g.set(31,18,'E')
    g.disc(35,16,1.6,'r'); g.set(34,15,'q')
    g.line(37,16,42,16,'p')
    return g.rows()

json.dump({'art':OUT,'pal':PAL},open('/tmp/px/champs.json','w'))
print(len(OUT))
