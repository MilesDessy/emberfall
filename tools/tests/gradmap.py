from PIL import Image, ImageDraw, ImageFont
def hx(h):h=h.lstrip('#');return tuple(int(h[i:i+2],16) for i in (0,2,4))
def gmap(path,stops):
    im=Image.open(path).convert('RGBA');px=im.load();W,H=im.size
    ys=sorted(0.299*px[x,y][0]+0.587*px[x,y][1]+0.114*px[x,y][2] for y in range(H) for x in range(W) if px[x,y][3]>100)
    lo,hi=ys[int(len(ys)*.02)],ys[int(len(ys)*.98)]
    st=[(p,hx(c)) for p,c in stops]
    for y in range(H):
        for x in range(W):
            r,g,b,a=px[x,y]
            if a<8: continue
            t=(0.299*r+0.587*g+0.114*b-lo)/(hi-lo);t=max(0,min(1,t))
            for k in range(len(st)-1):
                if t<=st[k+1][0]:
                    p0,c0=st[k];p1,c1=st[k+1];f=(t-p0)/(p1-p0) if p1>p0 else 0
                    c=tuple(int(c0[j]+(c1[j]-c0[j])*f) for j in range(3));break
            # keep the soft outer shadow dark (low alpha pixels)
            mx,mn=max(r,g,b),min(r,g,b);sat=(mx-mn)/mx if mx else 0
            w=max(0,min(1,(sat-.12)*4))*(1 if a>=100 else 0)
            c=tuple(int(c[j]*w+(r,g,b)[j]*(1-w)) for j in range(3))
            px[x,y]=(*c,a)
    return im
OPT={
 'A  Sapphire + Amethyst':({1:[(0,'#000a24'),(.3,'#0a3a9e'),(.55,'#2f7bff'),(.8,'#a8d6ff'),(1,'#ffffff')],4:[(0,'#0a0010'),(.35,'#2e0650'),(.6,'#6a1fa8'),(.85,'#c98cff'),(1,'#fff2ff')]}),
 'B  Aquamarine + Amethyst':({1:[(0,'#00141c'),(.3,'#006478'),(.55,'#12b8d4'),(.8,'#96f2ff'),(1,'#ffffff')],4:[(0,'#0a0010'),(.35,'#2e0650'),(.6,'#6a1fa8'),(.85,'#c98cff'),(1,'#fff2ff')]}),
 'C  Sapphire + Black opal':({1:[(0,'#000a24'),(.3,'#0a3a9e'),(.55,'#2f7bff'),(.8,'#a8d6ff'),(1,'#ffffff')],4:[(0,'#030106'),(.45,'#24123a'),(.7,'#6e48b0'),(.9,'#d8c6ff'),(1,'#ffffff')]}),
}
S=150;bg=(28,14,26)
rows=[('Current (in game now)',None)]+list(OPT.items())
sheet=Image.new('RGB',(S*5+210,S*len(rows)+10),bg);d=ImageDraw.Draw(sheet)
try:f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17)
except: f=None
import colorsys
def cur(i):
    # reproduce the in-game hue shift for the "current" row
    im=Image.open(f'emberfall/art/gem{i}.webp').convert('RGBA');px=im.load();W,H=im.size
    AJ={1:(-27,.08,.05),4:(20,-.03,.08)}.get(i)
    if AJ:
        for y in range(H):
            for x in range(W):
                r,g,b,a=px[x,y]
                if a<100:continue
                h,l,s_=colorsys.rgb_to_hls(r/255,g/255,b/255);h=(h+AJ[0]/360)%1;l=min(1,max(0,l+AJ[1]*s_));s_=min(1,s_*(1+AJ[2]))
                R,G,B=colorsys.hls_to_rgb(h,l,s_);px[x,y]=(int(R*255),int(G*255),int(B*255),a)
    return im
for r,(name,opt) in enumerate(rows):
    d.text((10,r*S+S//2-10),name.split('  ')[0] if opt else 'Now',fill=(255,226,154),font=f)
    if opt: d.text((10,r*S+S//2+12),name.split('  ')[1],fill=(200,180,200),font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13) if f else None)
    for i in range(5):
        if opt is None: im=cur(i)
        elif i in opt: im=gmap(f'emberfall/art/gem{i}.webp',opt[i])
        else: im=Image.open(f'emberfall/art/gem{i}.webp').convert('RGBA')
        im=im.resize((S,S),Image.LANCZOS);sheet.paste(im,(210+i*S,r*S+5),im)
sheet.save('shots/gem_options.png')
print('ok')
