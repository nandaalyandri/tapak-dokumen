# Ikon & splash BacaPDF (web + Android). Butuh: pip install pillow
from PIL import Image, ImageDraw
import os, math
BG=(24,66,50,255); BG_TOP=(30,90,64); BG_BOT=(14,46,34)
PAPER=(255,255,255,255); FOLD=(215,220,217,255); RED=(232,62,30,255); GREY=(190,200,195,255); YEL=(255,190,40,255); GLASS=(255,248,225,255)
def bg_grad(S):
    g=Image.new('RGBA',(S,S)); d=ImageDraw.Draw(g)
    for y in range(S):
        t=y/S; d.line([(0,y),(S,y)],fill=tuple(int(BG_TOP[i]+(BG_BOT[i]-BG_TOP[i])*t) for i in range(3))+(255,))
    return g
def art(S, shape):
    """Ikon BacaPDF (pilihan A): halaman putih, label PDF merah, kaca pembesar kuning."""
    im=Image.new('RGBA',(S,S),(0,0,0,0))
    if shape in ('round','full'):
        g=bg_grad(S)
        if shape=='round':
            m=Image.new('L',(S,S),0); ImageDraw.Draw(m).rounded_rectangle([0,0,S-1,S-1],radius=int(S*0.22),fill=255); im.paste(g,(0,0),m)
        else: im=g
    k=S/1024
    x0,y0,x1,y1,f=250*k,170*k,770*k,860*k,150*k
    from PIL import ImageFilter
    sh=Image.new('RGBA',(S,S),(0,0,0,0)); ImageDraw.Draw(sh).polygon([(x0,y0+20*k),(x1-f,y0+20*k),(x1,y0+f+20*k),(x1,y1+20*k),(x0,y1+20*k)],fill=(0,0,0,90)); sh=sh.filter(ImageFilter.GaussianBlur(25*k)); im.alpha_composite(sh)
    d=ImageDraw.Draw(im)
    d.polygon([(x0,y0),(x1-f,y0),(x1,y0+f),(x1,y1),(x0,y1)],fill=PAPER); d.polygon([(x1-f,y0),(x1-f,y0+f),(x1,y0+f)],fill=FOLD)
    d.rounded_rectangle([200*k,430*k,640*k,590*k],radius=40*k,fill=RED)
    try:
        from PIL import ImageFont
        fnt=None
        for fp in ['/usr/share/fonts/opentype/inter/Inter-Bold.otf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']:
            if os.path.exists(fp): fnt=ImageFont.truetype(fp,int(130*k)); break
        if fnt: d.text((420*k,512*k),'PDF',font=fnt,fill='white',anchor='mm')
    except Exception: pass
    for i,w in enumerate([300,380,260]): d.rounded_rectangle([320*k,(650+i*58)*k,(320+w)*k,(676+i*58)*k],radius=13*k,fill=GREY)
    cx,cy,r=690*k,700*k,120*k
    d.ellipse([cx-r-22*k,cy-r-22*k,cx+r+22*k,cy+r+22*k],fill=YEL); d.ellipse([cx-r+18*k,cy-r+18*k,cx+r-18*k,cy+r-18*k],fill=GLASS)
    a=math.radians(45); d.line([(cx+r*0.9*math.cos(a),cy+r*0.9*math.sin(a)),(cx+(r+110*k)*math.cos(a),cy+(r+110*k)*math.sin(a))],fill=YEL,width=int(70*k))
    return im
def render(size, shape, scale=1.0):
    S=size*4; a=art(S,shape)
    if scale!=1.0:
        inner=a.resize((int(S*scale),)*2,Image.LANCZOS); a=Image.new('RGBA',(S,S),BG if shape=='full' else (0,0,0,0)); a.paste(inner,((S-inner.width)//2,)*2,inner)
    return a.resize((size,size),Image.LANCZOS)
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W=os.path.join(ROOT,'www','icons'); R=os.path.join(ROOT,'android','app','src','main','res')
os.makedirs(W,exist_ok=True)
render(192,'round').save(os.path.join(W,'icon-192.png')); render(512,'round').save(os.path.join(W,'icon-512.png'))
render(512,'full',0.80).save(os.path.join(W,'maskable-512.png'))
if os.path.isdir(R):
    def fg(size):
        S=size*4; a=art(S,'none'); inner=a.resize((int(S*0.95),)*2,Image.LANCZOS)
        c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(inner,((S-inner.width)//2,)*2,inner); return c.resize((size,size),Image.LANCZOS)
    def roundicon(size):
        S=size*4; a=art(S,'full'); m=Image.new('L',(S,S),0); ImageDraw.Draw(m).ellipse([0,0,S-1,S-1],fill=255)
        o=Image.new('RGBA',(S,S),(0,0,0,0)); o.paste(a,(0,0),m); return o.resize((size,size),Image.LANCZOS)
    for dn,k in {'mdpi':1,'hdpi':1.5,'xhdpi':2,'xxhdpi':3,'xxxhdpi':4}.items():
        os.makedirs(os.path.join(R,'mipmap-'+dn),exist_ok=True)
        render(int(48*k),'round').save(os.path.join(R,'mipmap-%s/ic_launcher.png'%dn))
        roundicon(int(48*k)).save(os.path.join(R,'mipmap-%s/ic_launcher_round.png'%dn))
        fg(int(108*k)).save(os.path.join(R,'mipmap-%s/ic_launcher_foreground.png'%dn))
    for o,sizes in {'port':{'mdpi':(320,480),'hdpi':(480,800),'xhdpi':(720,1280),'xxhdpi':(960,1600),'xxxhdpi':(1280,1920)}}.items():
        sizes2={**{('port',k):v for k,v in sizes.items()},**{('land',k):(v[1],v[0]) for k,v in sizes.items()}}
        for (oo,dn),(w,h) in sizes2.items():
            p=os.path.join(R,'drawable-%s-%s'%(oo,dn)); os.makedirs(p,exist_ok=True)
            sp=Image.new('RGB',(w,h),BG[:3]); ic=art(min(w,h)*2,'none').resize((int(min(w,h)*0.62),)*2,Image.LANCZOS)
            sp.paste(ic,((w-ic.width)//2,(h-ic.height)//2),ic); sp.quantize(64).save(os.path.join(p,'splash.png'),optimize=True)
    w,h=480,320; sp=Image.new('RGB',(w,h),BG[:3]); ic=art(640,'none').resize((200,200),Image.LANCZOS); sp.paste(ic,((w-200)//2,(h-200)//2),ic)
    os.makedirs(os.path.join(R,'drawable'),exist_ok=True); sp.quantize(64).save(os.path.join(R,'drawable','splash.png'),optimize=True)
art(1024,'round').save('/tmp/td_icon_preview.png') if os.path.isdir('/tmp') else None
print('ikon dibuat')
