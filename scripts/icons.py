# Ikon & splash Tapak Dokumen (web + Android). Butuh: pip install pillow
from PIL import Image, ImageDraw
import os
BG=(24,66,50,255); OR=(232,93,16,255); PAPER=(255,247,236,255); LINE=(24,66,50,255); FOLD=(226,210,190,255)
def art(S, shape):
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    if shape=='round': d.rounded_rectangle([0,0,S-1,S-1],radius=S*0.22,fill=BG)
    elif shape=='full': d.rectangle([0,0,S,S],fill=BG)
    # lembar dokumen dengan sudut terlipat
    x0,y0,x1,y1=S*0.27,S*0.16,S*0.73,S*0.84; f=S*0.13
    d.polygon([(x0,y0),(x1-f,y0),(x1,y0+f),(x1,y1),(x0,y1)],fill=PAPER)
    d.polygon([(x1-f,y0),(x1-f,y0+f),(x1,y0+f)],fill=FOLD)
    lw=max(2,int(S*0.028))
    for k,w in enumerate([0.62,0.80,0.80,0.55]):
        y=y0+S*0.22+k*S*0.085; d.rounded_rectangle([x0+S*0.06,y,x0+S*0.06+(x1-x0-S*0.12)*w,y+lw],radius=lw/2,fill=LINE)
    # kaca pembesar oranye (cari)
    cx,cy,r=S*0.62,S*0.66,S*0.13; t=max(3,int(S*0.045))
    d.ellipse([cx-r-t/2,cy-r-t/2,cx+r+t/2,cy+r+t/2],fill=PAPER)
    d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=OR,width=t)
    import math
    a=math.radians(45); sx,sy=cx+r*math.cos(a),cy+r*math.sin(a); ex,ey=cx+(r+S*0.12)*math.cos(a),cy+(r+S*0.12)*math.sin(a)
    d.line([(sx,sy),(ex,ey)],fill=OR,width=int(t*1.5))
    d.ellipse([ex-t*0.75,ey-t*0.75,ex+t*0.75,ey+t*0.75],fill=OR)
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
        S=size*4; a=art(S,'none'); inner=a.resize((int(S*0.66),)*2,Image.LANCZOS)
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
            sp=Image.new('RGB',(w,h),BG[:3]); ic=art(min(w,h)*2,'none').resize((int(min(w,h)*0.42),)*2,Image.LANCZOS)
            sp.paste(ic,((w-ic.width)//2,(h-ic.height)//2),ic); sp.quantize(64).save(os.path.join(p,'splash.png'),optimize=True)
    w,h=480,320; sp=Image.new('RGB',(w,h),BG[:3]); ic=art(640,'none').resize((134,134),Image.LANCZOS); sp.paste(ic,((w-134)//2,(h-134)//2),ic)
    os.makedirs(os.path.join(R,'drawable'),exist_ok=True); sp.quantize(64).save(os.path.join(R,'drawable','splash.png'),optimize=True)
art(1024,'round').save('/tmp/td_icon_preview.png') if os.path.isdir('/tmp') else None
print('ikon dibuat')
