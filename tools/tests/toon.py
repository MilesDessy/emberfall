import math
OL='#1b0f14'
# light comes from the upper left
LX,LY=-0.6,-0.8
def shade(nx,ny,pal):
    d=nx*LX+ny*LY
    return pal['l'] if d>0.45 else pal['b'] if d>-0.15 else pal['d'] if d>-0.6 else pal['x']
def poly(pts):return ' '.join(f'{x:.1f},{y:.1f}' for x,y in pts)
def gem(outer,inner,pal,cx=50,cy=50):
    s=[f'<ellipse cx="{cx+4}" cy="{cy+44}" rx="30" ry="5" fill="#000" opacity=".28"/>']
    s.append(f'<polygon points="{poly(outer)}" fill="{pal["b"]}"/>')
    n=len(outer)
    for i in range(n):
        a,b=outer[i],outer[(i+1)%n];c,d=inner[(i+1)%n],inner[i]
        mx,my=(a[0]+b[0])/2-cx,(a[1]+b[1])/2-cy;L=math.hypot(mx,my) or 1
        s.append(f'<polygon points="{poly([a,b,c,d])}" fill="{shade(mx/L,my/L,pal)}" stroke="{pal["x"]}" stroke-width=".8" stroke-linejoin="round"/>')
    s.append(f'<polygon points="{poly(inner)}" fill="{pal["b"]}" stroke="{pal["x"]}" stroke-width=".8" stroke-linejoin="round"/>')
    # cel highlight band on the table + specular
    ix=[p[0] for p in inner];iy=[p[1] for p in inner]
    x0,x1,y0,y1=min(ix),max(ix),min(iy),max(iy)
    s.append(f'<path d="M{x0+2:.1f} {y0+(y1-y0)*.55:.1f} L{x0+(x1-x0)*.55:.1f} {y0+2:.1f} L{x0+(x1-x0)*.75:.1f} {y0+2:.1f} L{x0+2:.1f} {y0+(y1-y0)*.78:.1f}Z" fill="{pal["l"]}" opacity=".9"/>')
    s.append(f'<polygon points="{poly(outer)}" fill="none" stroke="{OL}" stroke-width="3.2" stroke-linejoin="round"/>')
    hx,hy=outer[0][0],outer[0][1]
    s.append(f'<path d="M{cx-22} {cy-20} q3 -7 10 -10 q-3 7 -10 10Z" fill="#fff"/><circle cx="{cx-25}" cy="{cy-12}" r="2.2" fill="#fff"/>')
    s.append(f'<path d="M{cx+24} {cy-30} l1.6 4.4 l4.4 1.6 l-4.4 1.6 l-1.6 4.4 l-1.6 -4.4 l-4.4 -1.6 l4.4 -1.6Z" fill="#fff"/>')
    return ''.join(s)
def ring(n,r,cx=50,cy=50,rot=0,sx=1,sy=1):
    return [(cx+r*sx*math.cos(rot+i*2*math.pi/n),cy+r*sy*math.sin(rot+i*2*math.pi/n)) for i in range(n)]
PAL={0:dict(l='#ff8a78',b='#e8323a',d='#a8162a',x='#5e0a18'),
     1:dict(l='#86bcff',b='#2f6fe0',d='#1a3f9a',x='#0c2260'),
     2:dict(l='#8ee87a',b='#2fb04a',d='#1a7a34',x='#0c4420'),
     3:dict(l='#fff0a0',b='#ffc21a',d='#d88a0a',x='#8a4e04'),
     4:dict(l='#d2a0ff',b='#8a3fd0',d='#5a1f9a',x='#300c5c')}
def tear(n,r,cx=50,cy=54,s=1):
    pts=[]
    for i in range(n):
        t=-math.pi/2+i*2*math.pi/n
        rr=r*(1-0.42*max(0,-math.sin(t))**3) if True else r
        x=cx+rr*s*math.cos(t)*(0.55+0.45*(1+math.sin(t))/2)
        y=cy+r*s*math.sin(t)*(1.12 if math.sin(t)<0 else .9)
        pts.append((x,y))
    return pts
def emerald(w,h,c,cx=50,cy=50):
    return [(cx-w+c,cy-h),(cx+w-c,cy-h),(cx+w,cy-h+c),(cx+w,cy+h-c),(cx+w-c,cy+h),(cx-w+c,cy+h),(cx-w,cy+h-c),(cx-w,cy-h+c)]
def trillion(r,cx=50,cy=54,b=.18):
    pts=[]
    for i in range(3):
        a=-math.pi/2+i*2*math.pi/3;a2=a+math.pi/3
        pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
        pts.append((cx+r*(0.5+b)*math.cos(a2),cy+r*(0.5+b)*math.sin(a2)))
    return pts
GEMS=[
 gem(ring(8,42,rot=math.pi/8),ring(8,21,rot=math.pi/8),PAL[0]),
 gem(tear(10,40),tear(10,20),PAL[1],cy=54),
 gem(emerald(34,42,12),emerald(16,23,6),PAL[2]),
 gem(ring(12,43,rot=0),ring(12,22,rot=0),PAL[3]),
 gem(trillion(48),trillion(23),PAL[4],cy=54),
]
def svg(inner,vb='0 0 100 100'):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{inner}</svg>'
# ---------- Brann, toon ----------
S='stroke="#1b0f14" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"'
s2='stroke="#1b0f14" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"'
BRANN=f'''<circle cx="50" cy="50" r="50" fill="#c83a2a"/><path d="M0 50 A50 50 0 0 0 100 50 A50 50 0 0 1 0 50Z" fill="#a52a1e"/><circle cx="50" cy="50" r="48.5" fill="none" stroke="#7a1a12" stroke-width="3"/>
<path d="M8 104 Q10 74 34 68 L66 68 Q90 74 92 104Z" fill="#c8ced8" {S}/>
<path d="M66 68 Q90 74 92 104 L70 104 Q72 84 62 70Z" fill="#8a94a4"/>
<path d="M14 88 Q18 76 32 72" stroke="#eef2f8" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M38 70 L62 70 L60 104 L40 104Z" fill="#d8303a" {S}/><path d="M50 70 L60 70 L58 104 L50 104Z" fill="#9a1a24"/>
<path d="M36 68 Q50 76 64 68 L62 74 Q50 80 38 74Z" fill="#f2c040" {s2}/><path d="M50 76 Q58 75 62 72 L62 74 Q56 78 50 78Z" fill="#b07e18"/>
<path d="M43 58 L57 58 L57 70 Q50 74 43 70Z" fill="#e8b48e" {s2}/><path d="M50 60 L57 58 L57 70 Q54 72 50 72Z" fill="#c08462"/>
<path d="M34 40 Q34 22 50 22 Q66 22 66 40 Q66 56 58 62 Q54 65 50 65 Q46 65 42 62 Q34 56 34 40Z" fill="#e8b48e" {S}/>
<path d="M54 24 Q66 26 66 40 Q66 56 58 62 Q55 64 52 64 Q60 52 58 38 Q57 30 54 24Z" fill="#c08462"/>
<path d="M39 41 Q43 38 47 41" fill="none" stroke="#4a2e1a" stroke-width="2"/><path d="M53 41 Q57 38 61 41" fill="none" stroke="#4a2e1a" stroke-width="2"/>
<path d="M40 45 Q43.5 42.5 47 45 Q43.5 47 40 45Z" fill="#fff" {s2}/><circle cx="43.6" cy="44.8" r="1.6" fill="#7a4a1a"/><circle cx="43.9" cy="44.5" r=".5" fill="#fff"/>
<path d="M53 45 Q56.5 42.5 60 45 Q56.5 47 53 45Z" fill="#fff" {s2}/><circle cx="56.6" cy="44.8" r="1.6" fill="#7a4a1a"/><circle cx="56.9" cy="44.5" r=".5" fill="#fff"/>
<path d="M50 46 L48.5 52 L51.5 52.6" fill="none" stroke="#8a5234" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M46 57 Q50 59 54 57" fill="none" stroke="#7a3a2a" stroke-width="1.5" stroke-linecap="round"/>
<path d="M30 46 Q28 14 50 12 Q72 14 70 46 L66 46 Q66 30 50 30 Q34 30 34 46Z" fill="#c8ced8" {S}/>
<path d="M50 12 Q72 14 70 46 L66 46 Q66 32 56 30 Q62 20 50 12Z" fill="#8a94a4"/>
<path d="M36 22 Q42 15 50 14" stroke="#eef2f8" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M33 31 Q50 24 67 31 L67 35 Q50 28 33 35Z" fill="#f2c040" {s2}/>
<path d="M47.6 30 L52.4 30 L52 48 L48 48Z" fill="#c8ced8" {s2}/><path d="M50 30 L52.4 30 L52 48 L50 48Z" fill="#8a94a4"/>
<path d="M52 13 Q60 2 76 4 Q86 6 90 14 Q80 10 74 12 Q84 14 86 22 Q76 16 68 18 Q62 14 56 18Z" fill="#e8323a" {S}/>
<path d="M70 10 Q80 9 88 15 M66 15 Q74 14 82 19" stroke="#a8162a" stroke-width="1.6" fill="none" stroke-linecap="round"/>'''
# ---------- Ashen Wyrm, toon ----------
WYRM=f'''<ellipse cx="52" cy="97" rx="30" ry="4" fill="#000" opacity=".3"/>
<path d="M34 100 Q32 76 38 62 L62 62 Q68 76 66 100Z" fill="#8a2a1a" {S}/><path d="M50 62 L62 62 Q68 76 66 100 L54 100 Q58 80 50 62Z" fill="#5a160e"/>
<path d="M42 100 Q42 84 46 72 L54 72 Q58 84 58 100Z" fill="#d8884a" {s2}/><path d="M43 92 H57 M44 84 H56 M45.5 77 H54.5" stroke="#a05a2a" stroke-width="1.3"/>
<path d="M36 30 Q26 16 30 3 Q38 14 44 24Z" fill="#efe4c8" {S}/><path d="M34 22 Q30 10 31 2 Q36 14 40 24Z" fill="#c8b890"/>
<path d="M64 30 Q74 16 70 3 Q62 14 56 24Z" fill="#efe4c8" {S}/><path d="M66 22 Q70 10 69 2 Q64 14 60 24Z" fill="#c8b890"/>
<path d="M30 44 Q14 40 8 32 Q20 34 30 38Z M70 44 Q86 40 92 32 Q80 34 70 38Z" fill="#efe4c8" {S}/>
<path d="M32 40 Q30 24 50 22 Q70 24 68 40 L66 56 Q62 70 50 74 Q38 70 34 56Z" fill="#a8341e" {S}/>
<path d="M50 22 Q70 24 68 40 L66 56 Q62 70 50 74 Q58 60 58 44 Q58 30 50 22Z" fill="#6e1c10"/>
<path d="M38 30 Q44 25 50 24" stroke="#e0603a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M44 24 L47 18 L50 24 L53 18 L56 24" fill="#efe4c8" {s2}/>
<path d="M34 38 Q42 34 47 40 Q40 44 34 38Z" fill="#ffd23f" {s2}/><path d="M66 38 Q58 34 53 40 Q60 44 66 38Z" fill="#ffd23f" {s2}/>
<ellipse cx="41" cy="39" rx="1.2" ry="2.6" fill="#1b0f14"/><ellipse cx="59" cy="39" rx="1.2" ry="2.6" fill="#1b0f14"/><circle cx="38.5" cy="37.6" r=".9" fill="#fff"/><circle cx="61.5" cy="37.6" r=".9" fill="#fff"/>
<path d="M33 35 Q41 30 48 36 M67 35 Q59 30 52 36" stroke="#1b0f14" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M40 52 Q50 48 60 52 L58 62 Q50 68 42 62Z" fill="#2a0a06" {s2}/>
<path d="M42 53 l2 5 l2 -4.4Z M48 52 l2 5 l2 -5Z M54 53 l2 4.4 l2 -5Z M44 62 l2 -4 l2 4.4Z M52 62.6 l2 -4.4 l2 4Z" fill="#fff4e0"/>
<ellipse cx="46" cy="47" rx="1.4" ry="1" fill="#1b0f14"/><ellipse cx="54" cy="47" rx="1.4" ry="1" fill="#1b0f14"/>
<path d="M30 52 l-6 2 l6 3Z M70 52 l6 2 l-6 3Z M32 60 l-5 4 l6 1Z M68 60 l5 4 l-6 1Z" fill="#efe4c8" {s2}/>'''
# ---------- Ashen Wyrm, toon, profile (facing left) ----------
WYRM2=f'''<ellipse cx="62" cy="97" rx="30" ry="4" fill="#000" opacity=".3"/>
<path d="M74 60 Q84 34 98 16 L98 34 Q92 40 99 50 Q91 52 93 63 Q84 60 82 70 Q78 64 74 60Z" fill="#8a2a1a" {S}/>
<path d="M98 16 L82 62 M98 34 L84 64 M99 50 L86 66" stroke="#c8583a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M98 16 Q90 26 84 40 L80 50 Q84 34 98 16Z" fill="#b04a2a"/>
<path d="M54 100 Q52 80 60 66 Q68 52 62 42 L78 36 Q90 52 84 72 Q78 88 82 100Z" fill="#a8341e" {S}/>
<path d="M78 36 Q90 52 84 72 Q78 88 82 100 L72 100 Q70 84 76 68 Q80 52 72 40Z" fill="#6e1c10"/>
<path d="M56 98 Q55 82 62 70 Q66 62 66 54" stroke="#d8884a" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M57 92 l6 1 M58 84 l6 2 M61 76 l6 2 M64 68 l5 2 M66 60 l5 2" stroke="#a05a2a" stroke-width="1.2"/>
<path d="M80 40 l7 -3 l-3 6Z M85 52 l8 -1 l-5 6Z M86 64 l8 1 l-6 5Z M84 76 l8 2 l-7 4Z M83 88 l8 3 l-7 3Z" fill="#efe4c8" {s2}/>
<path d="M62 27 Q76 12 95 8 Q82 16 70 30Z" fill="#efe4c8" {S}/><path d="M70 30 Q80 18 94 10 Q82 20 74 32Z" fill="#c8b890"/>
<path d="M66 33 Q82 24 98 24 Q84 30 70 37Z" fill="#efe4c8" {S}/>
<path d="M22 54 Q34 61 50 59 Q60 57 66 50 L48 49 Q34 50 22 54Z" fill="#a8341e" {S}/>
<path d="M50 59 Q60 57 66 50 L56 50 Q52 56 46 58Z" fill="#6e1c10"/>
<path d="M24 47.5 L46 45.5 Q56 47 63 49.5 L48 52 Q36 52.5 24 53.5Z" fill="#2a0a06"/>
<path d="M70 34 Q68 22 52 21 Q38 22 25 30 Q14 35 10 43 Q15 48 26 47 L46 45.5 Q58 47 66 49 Q74 44 70 34Z" fill="#a8341e" {S}/>
<path d="M70 34 Q68 22 52 21 Q62 30 62 40 Q62 46 66 49 Q74 44 70 34Z" fill="#6e1c10"/>
<path d="M28 31 Q40 24 52 24" stroke="#e0603a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M27 47 l1.6 4 l1.8 -3.8Z M33 46.6 l1.6 4.2 l1.8 -4Z M39 46.2 l1.6 4.2 l1.8 -4Z M45 45.8 l1.6 4 l1.8 -3.8Z M30 53.4 l1.8 -3.6 l1.6 3.4Z M37 53 l1.8 -3.8 l1.6 3.6Z M44 52.6 l1.8 -3.8 l1.6 3.6Z" fill="#fff4e0"/>
<path d="M41 31 Q48 26 56 31 Q49 36 41 31Z" fill="#ffd23f" {s2}/><ellipse cx="49" cy="31" rx="1.1" ry="3" fill="#1b0f14"/><circle cx="46" cy="29.8" r=".9" fill="#fff"/>
<path d="M38 28 Q48 21 58 27" stroke="#1b0f14" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<ellipse cx="15.5" cy="40.5" rx="1.8" ry="1.1" fill="#1b0f14" transform="rotate(-20 15.5 40.5)"/>
<path d="M68 40 Q78 40 84 46 Q76 46 70 46Z" fill="#efe4c8" {s2}/>
<path d="M31 28.5 l-3 -6 l6 3Z M41 24 l-2 -6.5 l5 5Z M51 22 l0 -6.5 l4 5.5Z" fill="#efe4c8" {s2}/>
<circle cx="8" cy="36" r="2.2" fill="#ff8a3a"/><circle cx="4" cy="31" r="1.5" fill="#ffc040"/><circle cx="9" cy="28" r="1" fill="#ffb070"/>'''
# ---------- "dark fantasy semi-painted" versions ----------
T='stroke="#1b0f14" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"'
DEFS_P='''<defs>
<filter id="nz" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="bl1"><feGaussianBlur stdDeviation="1"/></filter><filter id="bl3"><feGaussianBlur stdDeviation="3"/></filter>
<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f8fc"/><stop offset=".45" stop-color="#9aa3b4"/><stop offset="1" stop-color="#2e3442"/></linearGradient>
<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".5" stop-color="#e0a830"/><stop offset="1" stop-color="#6a4208"/></linearGradient>
<radialGradient id="sk" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f6cfae"/><stop offset=".6" stop-color="#d4946c"/><stop offset="1" stop-color="#8a5034"/></radialGradient>
<linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e83a44"/><stop offset="1" stop-color="#5a0810"/></linearGradient>
<radialGradient id="bgB" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#ff8a3a" stop-opacity=".55"/><stop offset=".35" stop-color="#7a1e14"/><stop offset="1" stop-color="#120405"/></radialGradient>
<linearGradient id="pl" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#ff6a5a"/><stop offset=".5" stop-color="#c8202c"/><stop offset="1" stop-color="#4a0610"/></linearGradient>
<linearGradient id="sc" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#e0603a"/><stop offset=".45" stop-color="#8a2414"/><stop offset="1" stop-color="#2a0604"/></linearGradient>
<linearGradient id="bel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4b070"/><stop offset="1" stop-color="#8a4a20"/></linearGradient>
<linearGradient id="hn" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5a4a2a"/><stop offset=".5" stop-color="#c8b488"/><stop offset="1" stop-color="#fff6e0"/></linearGradient>
<linearGradient id="wg" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8482a"/><stop offset=".6" stop-color="#5a120a"/><stop offset="1" stop-color="#200402"/></linearGradient>
<radialGradient id="ey" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#e07a10"/></radialGradient>
<pattern id="scl" width="4" height="3.4" patternUnits="userSpaceOnUse"><path d="M0 3.4 Q2 .6 4 3.4" fill="none" stroke="#1b0604" stroke-opacity=".45" stroke-width=".55"/></pattern>
</defs>'''
BRANN2=DEFS_P+f'''<circle cx="50" cy="50" r="50" fill="url(#bgB)"/>
<g opacity=".5"><circle cx="20" cy="30" r=".9" fill="#ffb070"/><circle cx="82" cy="24" r="1.1" fill="#ffb070"/><circle cx="76" cy="62" r=".8" fill="#ffd27a"/><circle cx="14" cy="60" r=".7" fill="#ffd27a"/></g>
<clipPath id="cA"><path d="M8 104 Q10 74 34 68 L66 68 Q90 74 92 104Z"/></clipPath>
<path d="M8 104 Q10 74 34 68 L66 68 Q90 74 92 104Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cA)"><rect x="0" y="60" width="100" height="44" filter="url(#nz)" opacity=".5"/><path d="M14 90 Q18 76 34 72" stroke="#fff" stroke-width="2.4" fill="none" opacity=".8" filter="url(#bl1)"/><path d="M66 70 Q88 76 91 100" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".85"/></g>
<path d="M38 70 L62 70 L60 104 L40 104Z" fill="url(#tb)" {T}/><path d="M40 72 L44 104" stroke="#ff8a8a" stroke-width="1" opacity=".5"/>
<path d="M36 68 Q50 76 64 68 L62 74 Q50 80 38 74Z" fill="url(#gd)" {T}/>
<path d="M43 58 L57 58 L57 70 Q50 74 43 70Z" fill="url(#sk)" {T}/><path d="M43 60 Q50 64 57 60 L57 64 Q50 67 43 64Z" fill="#5a2a1a" opacity=".35"/>
<path d="M34 40 Q34 22 50 22 Q66 22 66 40 Q66 56 58 62 Q54 65 50 65 Q46 65 42 62 Q34 56 34 40Z" fill="url(#sk)" {T}/>
<path d="M56 26 Q66 30 65 42 Q64 54 57 61 Q61 50 60 40 Q59 32 56 26Z" fill="#6a3420" opacity=".35" filter="url(#bl1)"/>
<path d="M40 53 Q44 56 46 54" stroke="#b8705a" stroke-width="1" fill="none" opacity=".6"/><ellipse cx="41" cy="52" rx="3" ry="1.6" fill="#e0806a" opacity=".3" filter="url(#bl1)"/>
<path d="M39 40.5 Q43 38 47 40.6" fill="none" stroke="#3a2212" stroke-width="1.7" stroke-linecap="round"/><path d="M53 40.6 Q57 38 61 40.5" fill="none" stroke="#3a2212" stroke-width="1.7" stroke-linecap="round"/>
<path d="M40 45 Q43.5 42.6 47 45 Q43.5 46.8 40 45Z" fill="#f4eee6" stroke="#3a2212" stroke-width=".6"/><circle cx="43.6" cy="44.8" r="1.5" fill="#6a3a14"/><circle cx="43.6" cy="44.8" r=".7" fill="#120a06"/><circle cx="44" cy="44.3" r=".45" fill="#fff"/>
<path d="M53 45 Q56.5 42.6 60 45 Q56.5 46.8 53 45Z" fill="#f4eee6" stroke="#3a2212" stroke-width=".6"/><circle cx="56.6" cy="44.8" r="1.5" fill="#6a3a14"/><circle cx="56.6" cy="44.8" r=".7" fill="#120a06"/><circle cx="57" cy="44.3" r=".45" fill="#fff"/>
<path d="M50 46 Q49 50 48.4 52 Q50 53 52 52.4" fill="none" stroke="#8a5234" stroke-width="1" stroke-linecap="round"/><path d="M51.5 47 Q52.5 50 52 52" stroke="#fff" stroke-width=".6" opacity=".35"/>
<path d="M46 57.4 Q50 58.6 54 57.4" fill="none" stroke="#7a3a2a" stroke-width="1.2" stroke-linecap="round"/><path d="M47 59.2 Q50 60 53 59.2" stroke="#c88a70" stroke-width=".8" fill="none"/>
<path d="M43 49 L40.6 54.6" stroke="#a05040" stroke-width=".6" opacity=".7"/>
<clipPath id="cH"><path d="M30 46 Q28 14 50 12 Q72 14 70 46 L66 46 Q66 30 50 30 Q34 30 34 46Z"/></clipPath>
<path d="M30 46 Q28 14 50 12 Q72 14 70 46 L66 46 Q66 30 50 30 Q34 30 34 46Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cH)"><rect x="20" y="8" width="60" height="40" filter="url(#nz)" opacity=".45"/><path d="M36 22 Q42 15 50 14" stroke="#fff" stroke-width="2.4" fill="none" opacity=".9" filter="url(#bl1)"/><path d="M60 14 Q71 20 69.6 44" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".9"/></g>
<path d="M33 31 Q50 24 67 31 L67 35 Q50 28 33 35Z" fill="url(#gd)" {T}/><circle cx="38" cy="32" r=".8" fill="#fff8d0"/><circle cx="62" cy="32" r=".8" fill="#fff8d0"/>
<path d="M47.6 30 L52.4 30 L52 48 L48 48Z" fill="url(#mt)" {T}/>
<path d="M52 13 Q60 2 76 4 Q86 6 90 14 Q80 10 74 12 Q84 14 86 22 Q76 16 68 18 Q62 14 56 18Z" fill="url(#pl)" {T}/>
<path d="M58 12 Q68 5 82 8 M62 15 Q72 10 84 15 M66 17 Q76 14 85 20" stroke="#ffa090" stroke-width=".7" fill="none" opacity=".7"/>'''
WYRM3=DEFS_P+f'''<ellipse cx="62" cy="97" rx="30" ry="4" fill="#000" opacity=".35" filter="url(#bl1)"/>
<path d="M74 60 Q84 34 98 16 L98 34 Q92 40 99 50 Q91 52 93 63 Q84 60 82 70 Q78 64 74 60Z" fill="url(#wg)" {T}/>
<path d="M98 16 L82 62 M98 34 L84 64 M99 50 L86 66" stroke="#e07a4a" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>
<clipPath id="cN"><path d="M54 100 Q52 80 60 66 Q68 52 62 42 L78 36 Q90 52 84 72 Q78 88 82 100Z"/></clipPath>
<path d="M54 100 Q52 80 60 66 Q68 52 62 42 L78 36 Q90 52 84 72 Q78 88 82 100Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cN)"><rect x="50" y="30" width="50" height="72" fill="url(#scl)"/><path d="M80 40 Q90 54 84 74 Q79 88 82 100" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".8"/></g>
<path d="M56 98 Q55 82 62 70 Q66 62 66 54" stroke="url(#bel)" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M57 92 l6 1 M58 84 l6 2 M61 76 l6 2 M64 68 l5 2 M66 60 l5 2" stroke="#7a3a14" stroke-width=".9"/>
<path d="M80 40 l7 -3 l-3 6Z M85 52 l8 -1 l-5 6Z M86 64 l8 1 l-6 5Z M84 76 l8 2 l-7 4Z M83 88 l8 3 l-7 3Z" fill="url(#hn)" {T}/>
<path d="M62 27 Q76 12 95 8 Q82 16 70 30Z" fill="url(#hn)" {T}/><path d="M66 33 Q82 24 98 24 Q84 30 70 37Z" fill="url(#hn)" {T}/>
<path d="M66 24 Q78 14 92 10" stroke="#fff" stroke-width=".8" opacity=".6" fill="none"/>
<path d="M22 54 Q34 61 50 59 Q60 57 66 50 L48 49 Q34 50 22 54Z" fill="url(#sc)" {T}/>
<path d="M24 47.5 L46 45.5 Q56 47 63 49.5 L48 52 Q36 52.5 24 53.5Z" fill="#1a0402"/><path d="M28 50 Q40 48 56 50" stroke="#ff6a2a" stroke-width="2" opacity=".55" filter="url(#bl1)"/>
<clipPath id="cD"><path d="M70 34 Q68 22 52 21 Q38 22 25 30 Q14 35 10 43 Q15 48 26 47 L46 45.5 Q58 47 66 49 Q74 44 70 34Z"/></clipPath>
<path d="M70 34 Q68 22 52 21 Q38 22 25 30 Q14 35 10 43 Q15 48 26 47 L46 45.5 Q58 47 66 49 Q74 44 70 34Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cD)"><rect x="8" y="18" width="70" height="34" fill="url(#scl)" opacity=".8"/><path d="M26 31 Q40 23 54 23" stroke="#ffb070" stroke-width="2" fill="none" opacity=".7" filter="url(#bl1)"/><path d="M66 26 Q72 32 70 40" stroke="#ff9a4a" stroke-width="1.4" fill="none" opacity=".8"/></g>
<path d="M27 47 l1.6 4 l1.8 -3.8Z M33 46.6 l1.6 4.2 l1.8 -4Z M39 46.2 l1.6 4.2 l1.8 -4Z M45 45.8 l1.6 4 l1.8 -3.8Z M30 53.4 l1.8 -3.6 l1.6 3.4Z M37 53 l1.8 -3.8 l1.6 3.6Z M44 52.6 l1.8 -3.8 l1.6 3.6Z" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/>
<ellipse cx="48.5" cy="31" rx="9" ry="5" fill="#ffb030" opacity=".45" filter="url(#bl3)"/>
<path d="M41 31 Q48 26.4 56 31 Q49 35.6 41 31Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".8"/><ellipse cx="49" cy="31" rx="1" ry="3" fill="#1b0604"/><circle cx="46" cy="29.8" r=".8" fill="#fff"/>
<path d="M38 28 Q48 21 58 27" stroke="#1b0604" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="15.5" cy="40.5" rx="1.6" ry="1" fill="#1b0604" transform="rotate(-20 15.5 40.5)"/>
<path d="M68 40 Q78 40 84 46 Q76 46 70 46Z" fill="url(#hn)" {T}/>
<path d="M31 28.5 l-3 -6 l6 3Z M41 24 l-2 -6.5 l5 5Z M51 22 l0 -6.5 l4 5.5Z" fill="url(#hn)" {T}/>
<g filter="url(#bl1)" opacity=".5"><circle cx="6" cy="34" r="4" fill="#6a5a5a"/><circle cx="2" cy="28" r="3" fill="#5a4a4a"/></g>
<circle cx="8" cy="36" r="2" fill="#ffb040"/><circle cx="8" cy="36" r="3.6" fill="#ff7a2a" opacity=".45" filter="url(#bl1)"/><circle cx="4" cy="30" r="1.3" fill="#ffd070"/><circle cx="10" cy="28" r=".9" fill="#ffb070"/>'''
# ---------- semi-painted Wyrm, three-quarter view ----------
def _teeth(pts,h,up=False):
  s=''
  for x,y,w in pts:
    s+=f'M{x} {y} l{w/2} {(-h if up else h)*w} l{w/2} {(h if up else -h)*w}Z '
  return s
UT=_teeth([(24,56.6,3.6),(30.5,55.9,3.2),(37,55.2,2.9),(43.5,54.5,2.6),(50,53.8,2.3),(56,53.2,2)],1.15)+'M25 56.8 l1.6 7 l2 -7.2Z '
LT=_teeth([(28,61.2,3),(35,59.8,2.7),(42,58.2,2.4),(49,56.6,2.1),(56,55,1.9)],1.0,up=True)+'M31 61 l1.6 -6.4 l1.8 6Z '
WYRM4=DEFS_P+f'''<ellipse cx="60" cy="97" rx="30" ry="4" fill="#000" opacity=".35" filter="url(#bl1)"/>
<path d="M76 58 Q86 32 99 14 L99 32 Q93 38 99 48 Q92 50 94 61 Q86 58 84 68 Q80 62 76 58Z" fill="url(#wg)" {T}/>
<path d="M99 14 L84 60 M99 32 L86 62 M99 48 L88 64" stroke="#e07a4a" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>
<clipPath id="cN4"><path d="M54 100 Q52 80 58 68 Q64 58 62 48 L80 38 Q92 54 86 74 Q80 88 84 100Z"/></clipPath>
<path d="M54 100 Q52 80 58 68 Q64 58 62 48 L80 38 Q92 54 86 74 Q80 88 84 100Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cN4)"><rect x="50" y="30" width="50" height="72" fill="url(#scl)"/><path d="M82 42 Q92 56 86 74 Q81 88 84 100" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".8"/></g>
<path d="M57 98 Q56 82 61 71 Q65 63 64 56" stroke="url(#bel)" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M58 92 l6 1 M59 84 l6 2 M61 76 l6 2 M63 68 l5 2" stroke="#7a3a14" stroke-width=".9"/>
<path d="M81 44 l7 -3 l-3 6Z M86 55 l8 -1 l-5 6Z M87 67 l8 1 l-6 5Z M85 79 l8 2 l-7 4Z M84 90 l8 3 l-7 3Z" fill="url(#hn)" {T}/>
<path d="M60 28 Q72 11 91 4 Q80 15 69 32Z" fill="url(#hn)" {T} opacity=".9"/>
<path d="M21 57 Q40 57 67 51 Q62 62 47 65.5 Q32 67 23 63Z" fill="#1a0402"/>
<path d="M27 60 Q44 59 62 54" stroke="#ff6a2a" stroke-width="2.2" opacity=".55" filter="url(#bl1)"/>
<clipPath id="cJ4"><path d="M23 62 Q32 66.5 47 65.5 Q60 63 68 52 Q73 61 65 69 Q53 77 37 75 Q26 73 22 67Z"/></clipPath>
<path d="M23 62 Q32 66.5 47 65.5 Q60 63 68 52 Q73 61 65 69 Q53 77 37 75 Q26 73 22 67Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cJ4)"><rect x="18" y="50" width="60" height="30" fill="url(#scl)" opacity=".7"/><path d="M22 66 Q36 73 62 66" stroke="#1b0604" stroke-width="3" fill="none" opacity=".35" filter="url(#bl1)"/></g>
<path d="{LT}" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/>
<clipPath id="cD4"><path d="M18 50 Q20 45 28 42 Q36 38 40 32 Q48 24 60 24 Q72 25 76 34 Q79 44 70 51 Q56 55.5 40 56.6 Q28 57.6 20 57 Q16 54 18 50Z"/></clipPath>
<path d="M18 50 Q20 45 28 42 Q36 38 40 32 Q48 24 60 24 Q72 25 76 34 Q79 44 70 51 Q56 55.5 40 56.6 Q28 57.6 20 57 Q16 54 18 50Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cD4)"><rect x="14" y="20" width="70" height="40" fill="url(#scl)" opacity=".8"/>
<path d="M20 49 Q30 41 40 35 Q48 30 58 29 Q52 38 42 44 Q32 50 22 53Z" fill="#ffb070" opacity=".35" filter="url(#bl3)"/>
<path d="M20 48 Q30 42 38 36" stroke="#ffc890" stroke-width="1.6" fill="none" opacity=".7" filter="url(#bl1)"/>
<path d="M66 27 Q77 32 76 42" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".85"/>
<path d="M20 56 Q40 56 70 50 L72 46 Q50 52 20 53Z" fill="#1b0604" opacity=".35" filter="url(#bl1)"/></g>
<path d="{UT}" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/>
<ellipse cx="21.5" cy="50.5" rx="2" ry="1.2" fill="#1b0604" transform="rotate(-25 21.5 50.5)"/><ellipse cx="28" cy="46.6" rx="1.3" ry=".8" fill="#1b0604" transform="rotate(-30 28 46.6)"/>
<path d="M29 45 Q33 46 36 44" stroke="#1b0604" stroke-width=".7" fill="none" opacity=".6"/>

<ellipse cx="55.4" cy="25.8" rx="3.4" ry="1.6" fill="#ffb030" opacity=".45" filter="url(#bl1)"/><path d="M52 26.4 Q55.2 24.6 58.8 25.2 Q56 27.2 52 26.4Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".5"/><ellipse cx="55.8" cy="25.8" rx=".45" ry="1" fill="#1b0604"/>
<path d="M50 25.8 Q54.6 19.8 62 22.4 Q57.6 23 53.4 25.6Z" fill="url(#sc)" stroke="#1b0f14" stroke-width=".8" stroke-linejoin="round"/><path d="M52 23.4 Q56 21 60.4 22" stroke="#ffb070" stroke-width=".6" fill="none" opacity=".8"/>
<ellipse cx="44" cy="38" rx="9" ry="5.5" fill="#ffb030" opacity=".45" filter="url(#bl3)"/>
<path d="M37.8 39.6 Q44 35.6 51 35.4 Q46 42 37.8 39.6Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".8"/><ellipse cx="45" cy="38" rx="1" ry="2.6" fill="#1b0604"/><circle cx="43" cy="37.6" r=".7" fill="#fff"/>
<path d="M37 39.2 Q44 35.2 52.6 34" stroke="#1b0604" stroke-width="2.4" fill="none" opacity=".45" filter="url(#bl1)"/><path d="M34.4 38.6 Q42 30.6 54.4 29.4 Q53.4 33 50.6 33.8 Q43 34.8 36.4 39.8Z" fill="url(#sc)" stroke="#1b0f14" stroke-width=".9" stroke-linejoin="round"/><path d="M36 37 Q43 31.6 53 30.4" stroke="#ffb070" stroke-width=".8" fill="none" opacity=".8"/>
<path d="M42.6 31 l-2.4 -5.4 l5.6 2.6Z M63 23.6 l1.4 -6.2 l3.2 5.6Z" fill="url(#hn)" {T}/>
<path d="M69 31 Q83 21 99 18 Q87 27 74 40Z" fill="url(#hn)" {T}/><path d="M72 30 Q84 23 96 19.5" stroke="#fff" stroke-width=".8" opacity=".6" fill="none"/>
<path d="M74 43 Q82 43 88 48 Q80 49 73 48Z" fill="url(#hn)" {T}/>
<g filter="url(#bl1)" opacity=".5"><circle cx="12" cy="46" r="4" fill="#6a5a5a"/><circle cx="7" cy="40" r="3" fill="#5a4a4a"/></g>
<circle cx="14" cy="49" r="2" fill="#ffb040"/><circle cx="14" cy="49" r="3.6" fill="#ff7a2a" opacity=".45" filter="url(#bl1)"/><circle cx="9" cy="42" r="1.2" fill="#ffd070"/><circle cx="16" cy="40" r=".9" fill="#ffb070"/>'''
# ---------- semi-painted Wyrm, TRUE three-quarter (head turned toward viewer) ----------
def _tt(pts,up=False):
  return ''.join(f'M{x-w/2} {y} L{x} {y+(-h if up else h)} L{x+w/2} {y}Z ' for x,y,w,h in pts)
UT5=_tt([(21.6,60.5,3.4,7),(27,61.2,2.8,3.4),(32.6,61.4,3.2,6.2),(38.4,61.2,2.6,3.2),(44.4,60.6,2.5,3),(50.4,59.6,2.3,2.8),(56.4,58.2,2.1,2.5),(62.2,56.6,1.9,2.2),(67.4,54.6,1.7,2)])
LT5=_tt([(23.4,65.8,2.8,3),(28.4,67.6,3,5.8),(34,68.8,2.6,3),(40,69,2.5,2.8),(46,68.9,2.4,2.7),(52,68.4,2.2,2.5),(58,67,2.1,2.3),(63.6,64.6,1.9,2.1),(68,61.2,1.7,1.9)],up=True)
WYRM5=DEFS_P+f'''<ellipse cx="58" cy="97" rx="30" ry="4" fill="#000" opacity=".35" filter="url(#bl1)"/>
<path d="M74 56 Q86 32 99 20 L99 36 Q93 42 99 52 Q92 54 94 64 Q86 60 82 70Z" fill="url(#wg)" {T}/>
<path d="M99 20 L83 62 M99 36 L85 64 M99 52 L87 66" stroke="#e07a4a" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>
<clipPath id="cN5"><path d="M40 100 Q42 80 50 66 L70 52 Q84 62 80 80 Q78 92 80 100Z"/></clipPath>
<path d="M40 100 Q42 80 50 66 L70 52 Q84 62 80 80 Q78 92 80 100Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cN5)"><rect x="36" y="48" width="50" height="54" fill="url(#scl)"/><path d="M76 58 Q84 66 80 82 Q78 92 80 100" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".8"/></g>
<path d="M45 99 Q46 84 53 72" stroke="url(#bel)" stroke-width="8" fill="none" stroke-linecap="round"/>
<path d="M43 92 l7 1 M45 84 l7 1.6 M48 77 l6 2" stroke="#7a3a14" stroke-width=".9"/>
<path d="M78 58 l7 -2 l-3 6Z M82 70 l8 0 l-6 5Z M81 82 l8 2 l-7 4Z M80 93 l8 3 l-7 3Z" fill="url(#hn)" {T}/>
<path d="M40 25 Q47 9 64 2 Q55 11 49 27Z" fill="url(#hn)" {T} opacity=".92"/>
<path d="M18 60.4 Q40 62.6 71 53 Q68 64 52 68.8 Q34 71.2 21 66Z" fill="#1a0402"/>
<path d="M22 63.4 Q42 65.6 64 57.6" stroke="#ff6a2a" stroke-width="2.4" opacity=".55" filter="url(#bl1)"/>
<clipPath id="cJ5"><path d="M20 64 Q32 70 52 68.4 Q66 64.4 72 54 Q76 62 68 71 Q56 79 38 79 Q24 77.4 19 69.4Z"/></clipPath>
<path d="M20 64 Q32 70 52 68.4 Q66 64.4 72 54 Q76 62 68 71 Q56 79 38 79 Q24 77.4 19 69.4Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cJ5)"><rect x="14" y="52" width="64" height="30" fill="url(#scl)" opacity=".7"/><path d="M20 72 Q40 81 68 68" stroke="#1b0604" stroke-width="3" fill="none" opacity=".35" filter="url(#bl1)"/></g>
<path d="{LT5}" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/>
<clipPath id="cD5"><path d="M15 55 Q14 48 20 45 Q26 40 28.6 33 Q31 27 37 24 Q46 18 58 19 Q72 21 77 32 Q80 44 72 53 Q60 58.4 46 60.4 Q30 61.8 20 61.2 Q15 59 15 55Z"/></clipPath>
<path d="M15 55 Q14 48 20 45 Q26 40 28.6 33 Q31 27 37 24 Q46 18 58 19 Q72 21 77 32 Q80 44 72 53 Q60 58.4 46 60.4 Q30 61.8 20 61.2 Q15 59 15 55Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cD5)"><rect x="10" y="14" width="74" height="50" fill="url(#scl)" opacity=".8"/>
<path d="M58 30 Q74 34 76 48 Q70 56 60 58 Q66 48 58 30Z" fill="#1b0604" opacity=".3" filter="url(#bl3)"/>
<path d="M40 32 Q45 31 49 34 Q40 44 33 51 Q26 52.4 18 50.6 Q28 42 40 32Z" fill="#ffb070" opacity=".38" filter="url(#bl3)"/>
<path d="M36 26 Q46 20 58 20.4" stroke="#ffc890" stroke-width="1.6" fill="none" opacity=".7" filter="url(#bl1)"/>
<path d="M68 23 Q78 30 77 44" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".85"/></g>
<path d="M48.6 37.6 Q41 44 33.4 51" stroke="#1b0604" stroke-width="1" fill="none" opacity=".45"/>
<path d="M62 45 Q67 48 72 50" stroke="#1b0604" stroke-width=".9" fill="none" opacity=".5"/>
<path d="M15.6 52.4 Q24 47 33.6 50.6 Q33.6 57 25 58.8 Q16.6 59 15.6 52.4Z" fill="url(#sc)" stroke="#1b0f14" stroke-width=".7"/>
<path d="M18 51 Q24 48.2 31 49.4" stroke="#ffc890" stroke-width=".9" fill="none" opacity=".75"/>
<ellipse cx="19.6" cy="54" rx="1.3" ry=".9" fill="#1b0604" transform="rotate(25 19.6 54)"/><ellipse cx="28" cy="54.2" rx="2" ry="1.2" fill="#1b0604" transform="rotate(-15 28 54.2)"/>
<path d="{UT5}" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/>
<ellipse cx="35" cy="36.6" rx="4.6" ry="2.6" fill="#ffb030" opacity=".45" filter="url(#bl1)"/>
<path d="M31.2 36 Q35.6 34.4 39.6 37.2 Q35 39.2 31.2 36Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".6"/><ellipse cx="35.6" cy="36.8" rx=".55" ry="1.4" fill="#1b0604"/>
<ellipse cx="53.6" cy="37" rx="8.6" ry="5" fill="#ffb030" opacity=".45" filter="url(#bl3)"/>
<path d="M45.8 38.4 Q52.6 36.2 61 34.4 Q56.6 41.2 45.8 38.4Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".8"/><ellipse cx="53.8" cy="37.6" rx="1" ry="2.5" fill="#1b0604"/><circle cx="52" cy="37" r=".7" fill="#fff"/>
<path d="M30 36.6 Q35 35 40.6 37.6" stroke="#1b0604" stroke-width="2" fill="none" opacity=".4" filter="url(#bl1)"/>
<path d="M27.6 34 Q33.6 29.2 41.6 35.4 Q36 34 29.4 36.2Z" fill="url(#sc)" stroke="#1b0f14" stroke-width=".8" stroke-linejoin="round"/><path d="M29 33.4 Q34 30.6 39.6 33.6" stroke="#ffb070" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M47 39 Q53 36.4 60 35.2" stroke="#1b0604" stroke-width="2.4" fill="none" opacity=".45" filter="url(#bl1)"/>
<path d="M44.4 37 Q52 31.4 63.4 30 Q62.6 33.4 60 34.2 Q52.6 35.2 46 38.6Z" fill="url(#sc)" stroke="#1b0f14" stroke-width=".9" stroke-linejoin="round"/><path d="M46 35.6 Q53 31.6 62 30.8" stroke="#ffb070" stroke-width=".8" fill="none" opacity=".8"/>
<path d="M45 24.6 l-1 -5.6 l4.4 3.8Z M53.6 21.6 l.8 -6 l3.6 5Z" fill="url(#hn)" {T}/>
<path d="M63 24 Q79 11 99 11 Q86 20 73 33Z" fill="url(#hn)" {T}/><path d="M66 22 Q80 13.6 95 12" stroke="#fff" stroke-width=".8" opacity=".6" fill="none"/>
<path d="M75 38 l10 1 l-8 6Z M76 46 l9 3 l-8 4Z" fill="url(#hn)" {T}/>
<g filter="url(#bl1)" opacity=".5"><circle cx="10" cy="47" r="4" fill="#6a5a5a"/><circle cx="6" cy="41" r="3" fill="#5a4a4a"/></g>
<circle cx="12" cy="51" r="2" fill="#ffb040"/><circle cx="12" cy="51" r="3.6" fill="#ff7a2a" opacity=".45" filter="url(#bl1)"/><circle cx="8" cy="44" r="1.2" fill="#ffd070"/><circle cx="14" cy="42" r=".9" fill="#ffb070"/>'''
# ---------- semi-painted Wyrm, 3/4 from planes: bridge / near side / far sliver ----------
def _dt(pts,dx,dy):
  import math
  n=math.hypot(dx,dy);dx/=n;dy/=n;s=''
  for x,y,w,h in pts:
    px,py=dy*w/2,-dx*w/2
    s+=f'M{x-px:.1f} {y-py:.1f} L{x+dx*h:.1f} {y+dy*h:.1f} L{x+px:.1f} {y+py:.1f}Z '
  return s
UT6=_dt([(30.5,68,3,6.5),(34.6,64.4,2.3,3.4),(38.6,61.8,2.6,5),(43,59.9,2.1,3.2),(47.4,58.4,2,2.8),(51.6,56.7,1.8,2.4),(55.4,54.4,1.6,2)],.35,.95)
LT6=_dt([(36.4,72.6,2.5,5.4),(40.4,69.4,2,3),(44.4,66.8,2,3),(48.4,64.4,1.8,2.6),(52.2,61.8,1.6,2.2),(55.6,58.6,1.5,1.8)],-.45,-.9)
HD6='M40 25 L31 29.5 L33 36 Q31.4 40 30.4 45 Q27 52 21.6 57.4 Q17.4 61 18.6 66 Q20.4 71.6 26 72.4 Q31 71 33 66.4 Q39 61.4 46 59.4 Q54 57.4 60 51 L69 46 Q73 37 68 29 Q60 20 50 20 Q44 21 40 25Z'
WYRM6=DEFS_P.replace('<filter id="bl1">','<filter id="bl1" x="-60%" y="-60%" width="220%" height="220%">').replace('<filter id="bl3">','<filter id="bl3" x="-80%" y="-80%" width="260%" height="260%">')+f'''
<ellipse cx="62" cy="98" rx="28" ry="3" fill="#000" opacity=".35" filter="url(#bl1)"/>
<path d="M78 62 Q84 38 99 24 L99 42 Q94 48 99 58 Q94 62 96 72 Q88 68 84 78Z" fill="url(#wg)" {T}/>
<path d="M99 24 L84 70 M99 42 L86 72 M99 58 L87 75" stroke="#e07a4a" stroke-width="1" fill="none" opacity=".8"/>
<path d="M72 27 l9 -6 l-1 10Z M80 33 l10 -3 l-4 9Z M85 43 l10 0 l-6 8Z M86 55 l9 3 l-8 6Z M83 67 l9 5 l-10 4Z M78 79 l9 6 l-10 3Z M76 90 l8 6 l-9 2Z" fill="url(#hn)" {T}/>
<clipPath id="cN6"><path d="M60 24 Q82 23 87 46 Q90 65 80 80 Q75 90 77 101 L46 101 Q46 88 55 77 Q66 65 64 50Z"/></clipPath>
<path d="M60 24 Q82 23 87 46 Q90 65 80 80 Q75 90 77 101 L46 101 Q46 88 55 77 Q66 65 64 50Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cN6)"><rect x="40" y="20" width="52" height="82" fill="url(#scl)"/>
<path d="M62 46 Q74 62 60 79 Q50 90 51 103 L40 103 L40 60Z" fill="url(#bel)" stroke="#1b0f14" stroke-width=".7"/>
<path d="M66 58 L60 57 M67 65 L59 62 M64.6 72 L56 69 M60 79 L51 76 M55.6 86 L46 83 M52.4 93 L44 91" stroke="#6a3010" stroke-width=".9"/>
<path d="M58 44 Q78 50 72 70 Q62 74 56 74Z" fill="#120304" opacity=".6" filter="url(#bl3)"/>
<path d="M76 27 Q88 36 87 50 Q87 66 79 80 Q74 90 76 101" stroke="#ff9a4a" stroke-width="1.5" fill="none" opacity=".85"/></g>
<path d="M39 27 Q38 12 52 2 Q49 13 49 24Z" fill="url(#hn)" {T}/><path d="M39.4 21 Q44 22 48.8 19 M41 14.6 Q45 15.6 49.4 12.6" stroke="#5a4a2a" stroke-width=".7" fill="none"/>
<path d="M27 71 Q36 62 60 50 L65 54 Q56 66 36 76Z" fill="#1a0402"/><path d="M36 69 Q48 62 59 54" stroke="#ff6a2a" stroke-width="2.4" opacity=".6" filter="url(#bl1)"/>
<path d="{LT6}" fill="#e4d6b4" stroke="#5a4a2a" stroke-width=".3"/>
<clipPath id="cJ6"><path d="M60 52 Q56 60 50 64.4 Q42 69 35.4 73 Q31.4 75.6 33.4 78 Q38 79.4 44 75.6 Q56 68.6 67 57 L69 45Z"/></clipPath>
<path d="M60 52 Q56 60 50 64.4 Q42 69 35.4 73 Q31.4 75.6 33.4 78 Q38 79.4 44 75.6 Q56 68.6 67 57 L69 45Z" fill="url(#sc)" {T}/>
<g clip-path="url(#cJ6)"><path d="M34 80 Q50 78 70 54" stroke="#120304" stroke-width="5" fill="none" opacity=".5" filter="url(#bl1)"/><path d="M36 74 Q50 67.4 60 55" stroke="#ffb070" stroke-width=".9" fill="none" opacity=".7"/></g>
<path d="M44 77 L50.6 83.6 L50.4 73Z M53 71 L60.6 76 L58.6 65Z" fill="url(#hn)" {T}/>
<path d="M67 31 l11 0 l-8 7Z M69 39 l11 4 l-11 4Z M67 47 l9 8 l-11 0Z" fill="url(#hn)" {T}/>
<clipPath id="cD6"><path d="{HD6}"/></clipPath><path d="{HD6}" fill="url(#sc)" {T}/>
<g clip-path="url(#cD6)"><path d="M58 28 L74 24 L74 52 L58 54 Q62 44 58 28Z" fill="url(#scl)"/>
<path d="M44 46 Q40 56 32 64 L34 68 Q50 60 62 50 L62 42Z" fill="#2a0604" opacity=".45" filter="url(#bl1)"/>
<path d="M40 25 L28 28 L16 62 L22 66 Q24 58 30 48 Q36 36 42 25Z" fill="#180304" opacity=".7"/>
<path d="M45 22 L57 25 Q49 35 44.4 43 Q39 54 32.6 61.6 Q28 66 23.6 64.4 Q21.6 62 24 57.4 Q31 47 36 37 Q40 29 45 22Z" fill="#d8582e"/>
<path d="M45 22 Q40 29 36 37 Q31 47 24 57.4" stroke="#ffc08a" stroke-width="1.5" fill="none" opacity=".85" filter="url(#bl1)"/>
<path d="M56 26 Q49 35 44.4 43 Q39 54 32.6 61.6" stroke="#1b0604" stroke-width="1" fill="none" opacity=".7"/>
<path d="M41.6 28 Q46 33 51.4 32 M38 34 Q42 39 47 38.6 M35 40 Q39 45 43.6 44.6 M32 45.6 Q36 50 40.8 50 M28.8 51 Q32 55 37 55.6" stroke="#4a0e08" stroke-width=".9" fill="none"/>
<path d="M34 67 Q40 62 47 60.2 Q55 58 61 51" stroke="#ff9a5a" stroke-width="1" fill="none" opacity=".7"/>
<path d="M47 50 Q53 50 59 45 M43 55 Q50 55 56 51" stroke="#1b0604" stroke-width=".8" fill="none" opacity=".6"/></g>
<path d="M27.4 66.6 Q27 60.6 32.6 57.6 Q36.6 58.6 35.4 62.6 Q32.4 66.8 27.4 66.6Z" fill="#a83420" stroke="#1b0f14" stroke-width=".7"/><path d="M29.4 64.8 Q30.4 61 33.8 60.2 Q33.4 63.8 29.4 64.8Z" fill="#120304"/>
<path d="M20 63.4 Q19.8 60.4 22.6 58.8 Q22.8 62 20 63.4Z" fill="#120304"/>
<path d="{UT6}" fill="#f4ead0" stroke="#5a4a2a" stroke-width=".3"/><path d="M22.4 71 L22.8 76.4 L25.6 72.2Z" fill="#d8caa4" stroke="#5a4a2a" stroke-width=".3"/>
<path d="M31.4 38.2 L36.6 36.4 Q36 41.4 31 43Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".7"/><ellipse cx="32.9" cy="40" rx=".55" ry="1.7" fill="#1b0604"/>
<path d="M29.4 27.6 Q35.4 30 38 34.4 L36.2 37.4 L31.4 38.4 Q29 33 29.4 27.6Z" fill="#8a2816" {T}/>
<ellipse cx="52" cy="42" rx="8" ry="4" fill="#ffb030" opacity=".4" filter="url(#bl3)"/>
<path d="M45.4 45.6 Q49 40.4 59.4 37.6 Q57.6 44.6 51.6 46.6 Q48 47.4 45.4 45.6Z" fill="url(#ey)" stroke="#1b0f14" stroke-width=".9"/><path d="M52.6 40.6 Q54.4 43.4 52.4 46 Q50.8 43.4 52.6 40.6Z" fill="#1b0604"/><circle cx="50.4" cy="43" r=".7" fill="#fff"/>
<path d="M43 46.4 Q45 38.6 52 34.4 Q59 30.6 67 27.6 Q66 34 60.4 37.4 Q50 39.6 43 46.4Z" fill="url(#sc)" {T}/><path d="M45.6 41.6 Q51 35.4 64.6 29.8" stroke="#ffb070" stroke-width="1" fill="none" opacity=".9"/>
<path d="M44 24 l1.4 -8 l4 7Z M43 30 l-1 -6 l4.4 4Z" fill="url(#hn)" {T}/>
<path d="M52 24.6 Q60 9 88 4 Q74 13 67 30 Q59 30 52 24.6Z" fill="url(#hn)" {T}/><path d="M56 19 Q62 21.4 69.6 24 M62 13.6 Q67 15.6 73.6 17.4 M69 9.6 Q73 11 78 11.6" stroke="#5a4a2a" stroke-width=".7" fill="none"/><path d="M55 21 Q63 10.4 82 5.8" stroke="#fff" stroke-width=".8" opacity=".6" fill="none"/>
<circle cx="17" cy="74" r="1.8" fill="#ffb040"/><circle cx="17" cy="74" r="3.6" fill="#ff7a2a" opacity=".45" filter="url(#bl1)"/><circle cx="12" cy="68" r="1.2" fill="#ffd070"/><circle cx="20" cy="81" r=".9" fill="#ffb070"/>'''
# ---------- semi-painted Brann, three-quarter (turned toward viewer's left) ----------
BRANN3=DEFS_P+f'''<circle cx="50" cy="50" r="50" fill="url(#bgB)"/>
<g opacity=".5"><circle cx="18" cy="28" r=".9" fill="#ffb070"/><circle cx="86" cy="50" r="1.1" fill="#ffb070"/><circle cx="14" cy="60" r=".7" fill="#ffd27a"/></g>
<clipPath id="cB3"><path d="M6 104 Q8 82 24 75 L40 70 L62 70 Q86 72 94 104Z"/></clipPath>
<path d="M6 104 Q8 82 24 75 L40 70 L62 70 Q86 72 94 104Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cB3)"><rect x="0" y="60" width="100" height="44" filter="url(#nz)" opacity=".5"/><path d="M84 80 Q92 90 93 104" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".85"/></g>
<path d="M33 72 L55 72 L53 104 L33 104Z" fill="url(#tb)" {T}/><path d="M35 74 L38 104" stroke="#ff8a8a" stroke-width="1" opacity=".5"/><path d="M50 74 L49 104" stroke="#2a0206" stroke-width="3" opacity=".35"/>
<clipPath id="cP3"><path d="M55 74 Q76 64 90 78 Q97 88 95 104 L70 104 Q68 88 55 80Z"/></clipPath>
<path d="M55 74 Q76 64 90 78 Q97 88 95 104 L70 104 Q68 88 55 80Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cP3)"><rect x="50" y="60" width="50" height="44" filter="url(#nz)" opacity=".45"/><path d="M60 74 Q74 68 84 74" stroke="#fff" stroke-width="2" fill="none" opacity=".75" filter="url(#bl1)"/><path d="M88 76 Q96 88 95 104" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".9"/></g>
<path d="M58 80 Q72 74 84 80" stroke="#1b0f14" stroke-width=".8" fill="none" opacity=".6"/><circle cx="64" cy="76" r=".9" fill="#dde2ea" stroke="#1b0f14" stroke-width=".4"/><circle cx="80" cy="75" r=".9" fill="#dde2ea" stroke="#1b0f14" stroke-width=".4"/>
<path d="M8 104 Q8 86 20 78 Q28 74 34 75 Q28 88 27 104Z" fill="url(#mt)" {T}/><path d="M12 92 Q16 82 26 77" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7" filter="url(#bl1)"/>
<clipPath id="cK3"><path d="M47 60 Q46 67 39 72 Q50 77 61 71 Q66 67 69 62 L69.4 50 L58 52Z"/></clipPath><path d="M47 60 Q46 67 39 72 Q50 77 61 71 Q66 67 69 62 L69.4 50 L58 52Z" fill="url(#sk)" {T}/><g clip-path="url(#cK3)"><path d="M44 61 Q51 67 59 61 Q62.6 57 64 53 L70 51 L70 57 Q66 60 62 64 Q54 70 46 67Z" fill="#4a1e12" opacity=".6" filter="url(#bl1)"/><path d="M60 56 Q58 64 50 72" stroke="#5a2a1a" stroke-width="1" fill="none" opacity=".5"/><path d="M68 56 Q70 62 68 68" stroke="#ff9a4a" stroke-width="1.2" fill="none" opacity=".7"/></g>
<path d="M33 70 Q46 78 62 69.6 Q68 66 71.6 61 L72.4 66.6 Q68 72 62 75 Q46 83 35 76Z" fill="url(#gd)" {T}/><path d="M36 72.4 Q46 78 60 72 Q66 69 70 64.6" stroke="#fff6c0" stroke-width=".7" fill="none" opacity=".8"/>
<clipPath id="cF3"><path d="M35 34 Q34.2 38 34.6 41 Q36.6 44 37.2 47.6 Q37.6 53 38.8 57.4 Q40 62 44 64.6 Q47.4 65.6 51 64 Q56.6 61 61 55 Q63.4 50 63 44 L62 34 Q50 29 35 34Z"/></clipPath>
<path d="M35 34 Q34.2 38 34.6 41 Q36.6 44 37.2 47.6 Q37.6 53 38.8 57.4 Q40 62 44 64.6 Q47.4 65.6 51 64 Q56.6 61 61 55 Q63.4 50 63 44 L62 34 Q50 29 35 34Z" fill="url(#sk)" {T}/>
<g clip-path="url(#cF3)">
<path d="M54 38 Q64 42 63 50 Q60 59 52 64 Q57 53 56 46 Q55.6 41 54 38Z" fill="#6a3420" opacity=".4" filter="url(#bl1)"/>
<path d="M44 41 Q45.6 48 46.6 52.4 Q44 54.6 41.4 53.4 Q44.6 48 44 41Z" fill="#6a3420" opacity=".35" filter="url(#bl1)"/>
<path d="M42 61.6 Q49 63.6 57 59 Q52 66 44 64.6Z" fill="#6a3420" opacity=".3" filter="url(#bl1)"/>
<path d="M36 40 Q38 46 37.6 52" stroke="#ffe0c4" stroke-width="1.2" fill="none" opacity=".5" filter="url(#bl1)"/></g>

<ellipse cx="40.4" cy="55.4" rx="2" ry="1.3" fill="#e0806a" opacity=".3" filter="url(#bl1)"/>
<path d="M56.6 46.6 L54.4 52.6" stroke="#a05040" stroke-width=".6" opacity=".75"/>
<path d="M36.2 41.2 Q38.6 39.6 41.2 41" fill="none" stroke="#3a2212" stroke-width="1.5" stroke-linecap="round"/>
<path d="M46.6 41 Q50.6 38.4 55.4 40.2" fill="none" stroke="#3a2212" stroke-width="1.8" stroke-linecap="round"/>
<ellipse cx="50.4" cy="44.6" rx="4.4" ry="2.4" fill="#6a3420" opacity=".3" filter="url(#bl1)"/>
<path d="M36.9 44.9 Q38.8 43.5 40.9 44.7 Q39 45.9 36.9 44.9Z" fill="#f4eee6" stroke="#3a2212" stroke-width=".55"/><circle cx="39" cy="44.75" r="1.05" fill="#6a3a14"/><circle cx="39" cy="44.75" r=".5" fill="#120a06"/>
<path d="M47 44.8 Q50.4 42.6 53.9 44.6 Q50.6 46.7 47 44.8Z" fill="#f4eee6" stroke="#3a2212" stroke-width=".6"/><circle cx="49.9" cy="44.7" r="1.5" fill="#6a3a14"/><circle cx="49.9" cy="44.7" r=".7" fill="#120a06"/><circle cx="50.3" cy="44.2" r=".45" fill="#fff"/>
<path d="M42.8 45.6 Q40.6 49.2 36.8 50.8 Q35.4 52.8 38.4 53.4 Q41.6 54.2 44.8 52.6 L44.2 46Z" fill="url(#sk)"/><path d="M42.8 45.6 Q40.6 49.2 36.8 50.8 Q35.4 52.8 38.4 53.4 Q41.6 54.2 44.8 52.6" fill="none" stroke="#1b0f14" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/><path d="M43.4 47.6 Q44.6 50.4 44.6 52.4" stroke="#6a3420" stroke-width="1.4" opacity=".35" fill="none"/>
<ellipse cx="41.6" cy="52.7" rx="1.1" ry=".55" fill="#5a2a1a"/><path d="M41.2 48 L38.2 50.6" stroke="#fff" stroke-width=".7" opacity=".5"/>
<path d="M40.6 57.6 Q44.8 58.6 49.6 57.2" fill="none" stroke="#7a3a2a" stroke-width="1.2" stroke-linecap="round"/><path d="M42 59.4 Q45 60.2 48.2 59.2" stroke="#c88a70" stroke-width=".8" fill="none"/>
<path d="M42 34 L46 34 L45 47.6 L42.4 47.6Z" fill="url(#mt)" {T}/><path d="M46 34 L47.6 34.6 L46.2 47.6 L45 47.6Z" fill="#4a5060" {T}/>
<clipPath id="cH3"><path d="M31 46 Q28 26 38 16 Q48 8 60 10 Q72 14 73.6 32 Q74.4 44 69.6 53 L63 53 Q64.4 42 61.4 37.4 Q54 35.2 44 36 Q36.4 37 34.6 46Z"/></clipPath>
<path d="M31 46 Q28 26 38 16 Q48 8 60 10 Q72 14 73.6 32 Q74.4 44 69.6 53 L63 53 Q64.4 42 61.4 37.4 Q54 35.2 44 36 Q36.4 37 34.6 46Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cH3)"><rect x="20" y="4" width="62" height="52" filter="url(#nz)" opacity=".45"/>
<path d="M45 32 Q45 17 55 9" fill="none" stroke="#fff" stroke-width="3" opacity=".25"/>
<path d="M46 20 Q55 14 70 18 Q77 30 74 50 L63 53 Q64 40 60 34 Q54 26 46 20Z" fill="#2e3442" opacity=".35" filter="url(#bl3)"/>
<path d="M34 30 Q38 18 48 13" stroke="#fff" stroke-width="2.4" fill="none" opacity=".9" filter="url(#bl1)"/>
<path d="M65 13 Q74.6 22 73.4 42" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".9"/></g>
<path d="M44 31.6 Q43.6 18 53.6 9.6" stroke="#1b0f14" stroke-width=".8" fill="none" opacity=".7"/><path d="M42.6 31.4 Q42.2 18 51.6 10.2" stroke="#fff" stroke-width=".7" fill="none" opacity=".6"/>
<path d="M63 53 L69.6 53 Q72 46 72.4 40" stroke="#1b0f14" stroke-width=".7" fill="none" opacity=".6"/>
<path d="M31.6 40 Q38 32.6 44 31.6 Q52 30.6 61 31.4 Q68 32.4 73.8 36 L73.8 40.6 Q67 36.4 61.4 36.8 Q52 35.4 44 35.8 Q37 36.6 33 44Z" fill="url(#gd)" {T}/>
<path d="M33 38.6 Q39 33.4 46 32.6" stroke="#fff6c0" stroke-width=".7" fill="none" opacity=".8"/>
<circle cx="37.4" cy="36.4" r=".75" fill="#fff8d0"/><circle cx="53" cy="33.4" r=".75" fill="#fff8d0"/><circle cx="67.6" cy="35.4" r=".75" fill="#fff8d0"/>
<path d="M57 12 Q63 1 79 2 Q89 4 93 12 Q83 8 77 10 Q87 13 89 21 Q79 15 71 17 Q65 13 59 16Z" fill="url(#pl)" {T}/>
<path d="M62 10 Q71 4 85 7 M66 13.6 Q75 9.6 87 14 M69 16 Q78 13.6 88 19" stroke="#ffa090" stroke-width=".7" fill="none" opacity=".7"/>'''
# ---------- Brann 3/4, rebuilt with head proportions ----------
BRANN4=DEFS_P+f'''<circle cx="50" cy="50" r="50" fill="url(#bgB)"/>
<g opacity=".5"><circle cx="14" cy="26" r=".9" fill="#ffb070"/><circle cx="90" cy="46" r="1.1" fill="#ffb070"/><circle cx="12" cy="58" r=".7" fill="#ffd27a"/></g>
<clipPath id="cB4"><path d="M4 104 Q6 88 20 82 L36 78 L74 76 Q92 80 97 104Z"/></clipPath>
<path d="M4 104 Q6 88 20 82 L36 78 L74 76 Q92 80 97 104Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cB4)"><rect x="0" y="70" width="100" height="34" filter="url(#nz)" opacity=".5"/></g>
<path d="M30 83 L53 85 L51 104 L30 104Z" fill="url(#tb)" {T}/><path d="M32 86 L34 104" stroke="#ff8a8a" stroke-width="1" opacity=".5"/><path d="M48 86 L47 104" stroke="#2a0206" stroke-width="3" opacity=".35"/>
<path d="M6 104 Q6 91 15 84 Q24 79 31 81 Q25 92 24 104Z" fill="url(#mt)" {T}/><path d="M9 96 Q12 87 22 82" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7" filter="url(#bl1)"/>
<clipPath id="cN4b"><path d="M44 68 Q42 75 37 81 L76 80 Q78 68 77 52 L66 56 Q60 63 52 67Z"/></clipPath>
<path d="M44 68 Q42 75 37 81 L76 80 Q78 68 77 52 L66 56 Q60 63 52 67Z" fill="url(#sk)" {T}/>
<g clip-path="url(#cN4b)"><path d="M42 68 Q52 72 62 64 L70 56 L78 54 L78 64 Q70 68 62 72 Q52 76 44 74Z" fill="#4a1e12" opacity=".6" filter="url(#bl1)"/><path d="M66 60 Q58 70 50 79" stroke="#5a2a1a" stroke-width="1" fill="none" opacity=".45"/><path d="M75 56 Q77 66 75 78" stroke="#ff9a4a" stroke-width="1.2" fill="none" opacity=".7"/></g>
<path d="M33 79 Q50 87 70 78.6 Q76 75.6 80 70.6 L81 76.6 Q76 82 70 84.6 Q50 93 35 85Z" fill="url(#gd)" {T}/><path d="M36 82 Q50 88.4 68 81.6 Q75 78.6 79 74.4" stroke="#fff6c0" stroke-width=".7" fill="none" opacity=".8"/>
<clipPath id="cP4"><path d="M60 84 Q80 72 93 85 Q98 94 96 104 L72 104 Q70 92 60 88Z"/></clipPath>
<path d="M60 84 Q80 72 93 85 Q98 94 96 104 L72 104 Q70 92 60 88Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cP4)"><rect x="56" y="70" width="44" height="34" filter="url(#nz)" opacity=".45"/><path d="M64 82 Q76 76 86 80" stroke="#fff" stroke-width="2" fill="none" opacity=".75" filter="url(#bl1)"/><path d="M90 80 Q97 90 96 104" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".9"/></g>
<circle cx="68" cy="82" r=".9" fill="#dde2ea" stroke="#1b0f14" stroke-width=".4"/><circle cx="82" cy="80" r=".9" fill="#dde2ea" stroke="#1b0f14" stroke-width=".4"/>
<clipPath id="cF4"><path d="M30.6 34 Q29.8 38 30.4 40 Q31.4 42.4 32.6 44 Q33.4 45.6 33 47 Q32.6 51 33.6 55 Q34.4 60 36 64 Q37 69 40 70.6 Q44 71.6 48 70 Q56 67 63 61 L66 52 L64 32 Q48 28 30.6 34Z"/></clipPath>
<path d="M30.6 34 Q29.8 38 30.4 40 Q31.4 42.4 32.6 44 Q33.4 45.6 33 47 Q32.6 51 33.6 55 Q34.4 60 36 64 Q37 69 40 70.6 Q44 71.6 48 70 Q56 67 63 61 L66 52 L64 32 Q48 28 30.6 34Z" fill="url(#sk)" {T}/>
<g clip-path="url(#cF4)">
<path d="M50 44 Q58 46 62 52 L64 62 Q56 67 48 70 Q55 58 50 44Z" fill="#6a3420" opacity=".45" filter="url(#bl1)"/>
<path d="M42 44 Q43.6 50 44.2 54 Q41 56 38 55 Q42.6 50 42 44Z" fill="#6a3420" opacity=".35" filter="url(#bl1)"/>
<path d="M36 62.4 Q42 64.4 48 62.4 Q46 66 41 66Z" fill="#6a3420" opacity=".3" filter="url(#bl1)"/>
<ellipse cx="48.6" cy="41.4" rx="5.6" ry="3" fill="#6a3420" opacity=".35" filter="url(#bl1)"/>
<path d="M32 43 Q34.4 49 34 56" stroke="#ffe0c4" stroke-width="1.2" fill="none" opacity=".5" filter="url(#bl1)"/>
<path d="M38.6 66.8 Q42 67.8 45 66.6" stroke="#ffe0c4" stroke-width="1" fill="none" opacity=".5"/></g>
<path d="M52.6 45 L50.8 50.6" stroke="#a05040" stroke-width=".6" opacity=".75"/>
<path d="M44.6 54 Q47.4 56.6 47.6 60.4" stroke="#8a5234" stroke-width=".7" fill="none" opacity=".6"/>
<path d="M30.6 38.8 Q33.8 36.4 37.4 37.8" fill="none" stroke="#3a2212" stroke-width="1.8" stroke-linecap="round"/>
<path d="M43.4 38.2 Q48.6 35 54.6 37.2" fill="none" stroke="#3a2212" stroke-width="2.2" stroke-linecap="round"/>
<clipPath id="cE4"><path d="M31.6 40.6 Q34 39.8 36.6 41.2 Q34.4 42.8 31.8 42.4Z"/></clipPath><path d="M31.6 40.6 Q34 39.8 36.6 41.2 Q34.4 42.8 31.8 42.4Z" fill="#f4eee6"/><g clip-path="url(#cE4)"><circle cx="33.3" cy="41.4" r="1.1" fill="#6a3a14"/><circle cx="33.3" cy="41.4" r=".5" fill="#120a06"/><path d="M31 40.4 Q34 39.4 37 40.8" stroke="#6a3420" stroke-width="1.2" fill="none" opacity=".5"/></g><path d="M31.6 40.6 Q34 39.8 36.6 41.2 Q34.4 42.8 31.8 42.4" fill="none" stroke="#3a2212" stroke-width=".6"/>
<path d="M44.4 41.6 Q48.6 39 52.8 41.2 Q49 43.6 44.4 41.6Z" fill="#f4eee6" stroke="#3a2212" stroke-width=".65"/><circle cx="48.2" cy="41.4" r="1.6" fill="#6a3a14"/><circle cx="48.2" cy="41.4" r=".75" fill="#120a06"/><circle cx="48.7" cy="40.8" r=".45" fill="#fff"/>
<path d="M41.4 41 Q38 47 32 51.2 Q30.4 53.6 33.8 54.4 Q38 55.4 42.6 53.6 L42 44Z" fill="url(#sk)"/>
<path d="M41.4 41 Q38 47 32 51.2 Q30.4 53.6 33.8 54.4 Q38 55.4 42.6 53.6" fill="none" stroke="#1b0f14" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M42.2 45 Q43.4 50 43.2 53" stroke="#6a3420" stroke-width="1.4" opacity=".35" fill="none"/>
<ellipse cx="38.2" cy="53.9" rx="1.2" ry=".6" fill="#5a2a1a"/><path d="M39.2 45.6 L34.6 50.4" stroke="#fff" stroke-width=".7" opacity=".5"/>
<path d="M35.4 59.2 Q40 60.2 46 58.6" fill="none" stroke="#7a3a2a" stroke-width="1.3" stroke-linecap="round"/><path d="M37 61.2 Q40.4 62 44 61" stroke="#c88a70" stroke-width=".8" fill="none"/>
<clipPath id="cG4"><path d="M54.6 34.4 L66 34 Q70.4 40 70.4 48 Q69.4 58 63.6 64.4 Q58.6 66.6 55.6 63 Q57.8 55 56.6 48 Q55.6 41 54.6 34.4Z"/></clipPath>
<path d="M54.6 34.4 L66 34 Q70.4 40 70.4 48 Q69.4 58 63.6 64.4 Q58.6 66.6 55.6 63 Q57.8 55 56.6 48 Q55.6 41 54.6 34.4Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cG4)"><rect x="50" y="30" width="24" height="40" filter="url(#nz)" opacity=".45"/><path d="M58 40 Q62 52 58 63" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55" filter="url(#bl1)"/><path d="M60 34 L72 34 L72 66 L62 66 Q68 50 60 34Z" fill="#2e3442" opacity=".45" filter="url(#bl1)"/></g>
<circle cx="63" cy="40" r="2.2" fill="url(#mt)" stroke="#1b0f14" stroke-width=".7"/><circle cx="62.4" cy="39.4" r=".6" fill="#fff" opacity=".8"/><circle cx="62.6" cy="58.6" r=".8" fill="#dde2ea" stroke="#1b0f14" stroke-width=".4"/>
<clipPath id="cH4"><path d="M27.6 38 Q26 20 38 11 Q48 5 60 7 Q76 11 79 28 Q80.6 42 76 53 Q71 54 69 50 L66 34 Q54 31.6 42 32.4 Q32 33.4 29.4 40Z"/></clipPath>
<path d="M27.6 38 Q26 20 38 11 Q48 5 60 7 Q76 11 79 28 Q80.6 42 76 53 Q71 54 69 50 L66 34 Q54 31.6 42 32.4 Q32 33.4 29.4 40Z" fill="url(#mt)" {T}/>
<g clip-path="url(#cH4)"><rect x="20" y="2" width="64" height="54" filter="url(#nz)" opacity=".45"/>
<path d="M48 16 Q58 10 72 14 Q80 26 78 50 L68 50 Q68 36 62 30 Q56 22 48 16Z" fill="#2e3442" opacity=".35" filter="url(#bl3)"/>
<path d="M30 28 Q34 16 45 10" stroke="#fff" stroke-width="2.4" fill="none" opacity=".9" filter="url(#bl1)"/>
<path d="M66 10 Q78 18 78.6 40" stroke="#ff9a4a" stroke-width="1.6" fill="none" opacity=".9"/></g>
<path d="M42 29 Q41.6 15 52.6 6.2" stroke="#1b0f14" stroke-width=".8" fill="none" opacity=".7"/><path d="M40.6 28.8 Q40.2 15 50.6 6.8" stroke="#fff" stroke-width=".7" fill="none" opacity=".6"/>
<path d="M27.4 36.6 Q33 29.6 44 28.6 Q60 27.6 72 30 Q77.6 31.4 79.6 34 L79.6 38.6 Q75 35.6 70 34.6 Q58 32.4 44 33 Q34 33.6 29.2 41Z" fill="url(#gd)" {T}/>
<path d="M29 35 Q35 30.4 44 29.6" stroke="#fff6c0" stroke-width=".7" fill="none" opacity=".8"/>
<circle cx="33" cy="33.4" r=".75" fill="#fff8d0"/><circle cx="52" cy="30.2" r=".75" fill="#fff8d0"/><circle cx="71" cy="32.4" r=".75" fill="#fff8d0"/>
<path d="M38.4 31.4 L42.4 31.4 L41.2 46 L38.2 46Z" fill="url(#mt)" {T}/><path d="M42.4 31.4 L43.8 32 L42.4 46 L41.2 46Z" fill="#4a5060" {T}/>
<path d="M52 8 Q58 -2 76 0 Q88 2 94 10 Q84 6 78 8 Q88 11 90 19 Q80 13 72 15 Q64 10 56 13Z" fill="url(#pl)" {T}/>
<path d="M57 6 Q68 1 84 4 M61 10 Q72 6 88 11 M66 13 Q76 11 89 17" stroke="#ffa090" stroke-width=".7" fill="none" opacity=".7"/>'''
