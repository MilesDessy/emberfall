const COLS=7,ROWS=6,TURN_MS=10000,KEY='emberfall-save-v1',EVO_GOLD=500,EVO_SHARDS=5;
const COL=['#ff5a3c','#3d8bff','#3cc46a','#ffd23f','#a45cf0'];
const NAME=['Fire','Water','Nature','Light','Dark'];
const ART=new Map();let DEFS=null;
function art(key,inner){let u=ART.get(key);if(u)return u;if(DEFS===null)DEFS=document.querySelector('svg defs').outerHTML;u=URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${DEFS}${inner}</svg>`],{type:'image/svg+xml'}));ART.set(key,u);return u;}
const GEMURL=[0,1,2,3,4].map(t=>`art/gem${t}.webp`);
const gemSVG=t=>`<img src="${GEMURL[t]}" alt="" draggable="false">`;
/* Each gem picture carries a faint square shadow out to its edges. Fade it out once at load
   (on a canvas, cached as a blob) so no square edge shows when gems cross diagonally. */
function prepGems(){
  GEMURL.forEach((u,t)=>{
    const im=new Image();
    im.onload=()=>{try{
      const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement('canvas');c.width=W;c.height=H;
      const x=c.getContext('2d');x.drawImage(im,0,0);
      const d=x.getImageData(0,0,W,H),p=d.data,R0=.43*W,R1=.5*W,cx=W/2-.5,cy=H/2-.5;
      for(let y=0;y<H;y++)for(let k=0;k<W;k++){const r=Math.hypot(k-cx,y-cy);if(r>R0){const i=(y*W+k)*4+3;p[i]=r>=R1?0:Math.round(p[i]*(R1-r)/(R1-R0));}}
      const GM={1:[[0,'000a24'],[.3,'0a3a9e'],[.55,'2f7bff'],[.8,'a8d6ff'],[1,'ffffff']],4:[[0,'0a0010'],[.35,'2e0650'],[.6,'6a1fa8'],[.85,'c98cff'],[1,'fff2ff']]}[t];
      if(GM){
        /* gradient map: keep each pixel's brightness (facets, sparkle, shadow), give the stone a new color */
        const st=GM.map(([q,h])=>[q,parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4),16)]),ys=[];
        for(let i=0;i<p.length;i+=4)if(p[i+3]>100)ys.push(.299*p[i]+.587*p[i+1]+.114*p[i+2]);
        ys.sort((a,b)=>a-b);const lo=ys[ys.length*.02|0],hi=ys[ys.length*.98|0]||255;
        for(let i=0;i<p.length;i+=4){
          const a=p[i+3];if(a<100)continue;
          const r=p[i],g=p[i+1],b=p[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0,w=Math.max(0,Math.min(1,(sat-.12)*4));
          if(!w)continue;
          const y=Math.max(0,Math.min(1,(.299*r+.587*g+.114*b-lo)/(hi-lo)));
          let k=0;while(k<st.length-2&&y>st[k+1][0])k++;
          const A=st[k],B=st[k+1],f=(y-A[0])/(B[0]-A[0]);
          for(let j=1;j<4;j++){const c=A[j]+(B[j]-A[j])*f;p[i+j-1]=Math.round(c*w+p[i+j-1]*(1-w));}
        }
      }
      x.putImageData(d,0,0);
      c.toBlob(b=>{if(!b)return;const nu=URL.createObjectURL(b);const pre=new Image();pre.src=nu;keepArt.push(pre);
        const done=()=>{GEMURL[t]=nu;document.querySelectorAll(`#board img[src$="gem${t}.webp"]`).forEach(g=>g.src=nu);};
        pre.decode?pre.decode().then(done,done):done();},'image/png');
    }catch(_){}};
    im.src=u;
  });
}
const MIR=s=>`<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;
const SOFT='filter="url(#soft)"',SOFT1='filter="url(#soft1)"';
const strands=(d,c,o,w)=>`<path d="${d}" stroke="${c}" stroke-opacity="${o}" stroke-width="${w||.5}" fill="none" stroke-linecap="round"/>`;
const HEROES=[
{n:'Brann',t:'Ember Knight',e:0,atk:130,hp:950,k:'strike',sp:'Blazing Strike',px:[5,7],d:p=>`${p}× damage to the target`},
{n:'Mira',t:'Tide Mage',e:1,atk:110,hp:700,k:'wave',sp:'Tidal Wave',px:[2.5,3.5],d:p=>`${p}× damage to every enemy`},
{n:'Thorn',t:'Grove Warden',e:2,atk:100,hp:1050,k:'heal',sp:'Regrowth',px:[.35,.5],d:p=>`Heals the team for ${Math.round(p*100)}%`},
{n:'Solene',t:'Dawn Cleric',e:3,atk:95,hp:800,k:'seal',sp:'Sun Seal',px:[2,3],d:p=>`Delays every enemy attack by ${p} turns`},
{n:'Vex',t:'Shade Rogue',e:4,atk:125,hp:750,k:'night',sp:'Night Harvest',px:[8,12],d:p=>`Turns ${p} random gems into Dark gems`},
{n:'Kael',t:'Pyre Herald',e:0,atk:135,hp:850,k:'rally',sp:'Warcry',px:[1.5,1.8],cost:10,d:p=>`Team damage ×${p} for your next 2 moves`},
{n:'Isolde',t:'Frost Oracle',e:1,atk:105,hp:750,k:'shatter',sp:'Glacier Shatter',px:[1,2],cost:15,d:p=>p>1?'Shatters every gem of the 2 most common colors':'Shatters every gem of the most common color'},
{n:'Aurelia',t:'Sun Paladin',e:3,atk:90,hp:1150,k:'aegis',sp:'Aegis',px:[.5,.7],cost:20,d:p=>`Blocks ${Math.round(p*100)}% of enemy damage for 2 turns`},
{n:'Morrow',t:'Grave Reaper',e:4,atk:140,hp:700,k:'reap',sp:'Reap',px:[4,6],cost:25,d:p=>`${p}× damage to the weakest enemy, doubled below 30% health`}
];
const HERO_ART=[
{brow:'#4a2e1a',bw:1.3,
 body:'<path d="M8 100 Q10 74 33 67 L44 62 Q50 66 56 62 L67 67 Q90 74 92 100Z" fill="url(#metal)"/><path d="M50 66 V100" stroke="#fff" stroke-opacity=".4" stroke-width="1.4" '+SOFT1+'/><path d="M41 72 L59 72 L57 100 L43 100Z" fill="url(#clR)"/><path d="M41 72 L43 100 M59 72 L57 100" stroke="url(#gold)" stroke-width="1.3"/><path d="M44 80 Q50 84 56 80" stroke="#000" stroke-opacity=".3" stroke-width="2" fill="none" '+SOFT1+'/>'
 +['<path d="M30 76 Q26 86 18 96" stroke="#000" stroke-opacity=".35" stroke-width="5" fill="none" '+SOFT+'/><path d="M9 86 Q13 64 36 62 Q42 72 35 81 Q23 82 9 93Z" fill="url(#metal)" stroke="#2a313c" stroke-width=".7"/><path d="M11 92 Q16 76 34 74" stroke="#2a313c" stroke-width=".7" fill="none"/><path d="M14 74 Q22 65 33 64" stroke="#fff" stroke-opacity=".75" stroke-width="2" fill="none" stroke-linecap="round" '+SOFT1+'/><circle cx="31" cy="70" r=".9" fill="#d8dde6" stroke="#2a313c" stroke-width=".4"/><circle cx="20" cy="77" r=".9" fill="#d8dde6" stroke="#2a313c" stroke-width=".4"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M37 63 Q50 70 63 63 L63.5 67.5 Q50 74.5 36.5 67.5Z" fill="url(#gold)"/><path d="M38 65.5 Q50 72 62 65.5" stroke="#6a3e0a" stroke-width=".4" fill="none"/>',
 face:'<g clip-path="url(#cM)"><path d="M38.5 42 Q41 54.5 50 58 Q59 54.5 61.5 42 Q57 50.5 50 51.5 Q43 50.5 38.5 42Z" fill="#2e1a10" opacity=".3" '+SOFT1+'/></g><path d="M56.5 40.5 L58.8 45.8" stroke="#9a4a40" stroke-width=".55" opacity=".75"/>',
 front:'<path d="M37.5 28 Q50 21.5 62.5 28 L62.5 32 Q50 26 37.5 32Z" fill="#000" opacity=".4" '+SOFT+'/>'
 +'<path d="M50 9.5 Q60 -2 81 5 Q71 7.5 69.5 17 Q62 9.5 52 11.5Z" fill="url(#clR)"/>'+strands('M53 10.5 Q62 3 78 5.5 M55 11.5 Q63 6 74 7.5 M57 12.5 Q63 9 70.5 11','#ffb0a0',.5,.5)
 +'<path d="M33 40.5 Q30.5 11 50 9 Q69.5 11 67 40.5 L62.6 40.5 Q62.8 23.5 50 22.5 Q37.2 23.5 37.4 40.5Z" fill="url(#metal)" stroke="#2a313c" stroke-width=".7"/>'
 +'<path d="M37.4 40 Q37.2 23.5 50 22.5 Q62.8 23.5 62.6 40" stroke="#000" stroke-opacity=".4" stroke-width="1.6" fill="none" '+SOFT1+'/><path d="M37 19 Q42.5 11.5 50 10.6" stroke="#fff" stroke-width="2.6" stroke-opacity=".8" fill="none" stroke-linecap="round" '+SOFT1+'/>'
 +['<path d="M33 40.5 L37.4 40.5 L39.6 50.5 L34.6 47.5Z" fill="url(#metal)" stroke="#2a313c" stroke-width=".6"/><circle cx="35.2" cy="33" r=".85" fill="#d8dde6" stroke="#2a313c" stroke-width=".4"/><circle cx="40" cy="16.5" r=".85" fill="#d8dde6" stroke="#2a313c" stroke-width=".4"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M37 27.5 Q50 21.5 63 27.5 L63 30.6 Q50 24.6 37 30.6Z" fill="url(#gold)"/><path d="M40 28 Q50 23.6 60 28" stroke="#6a3e0a" stroke-width=".35" stroke-dasharray="1 1" fill="none"/><path d="M49 24 L51 24 L51.3 41 L50 43 L48.7 41Z" fill="url(#metal)" stroke="#2a313c" stroke-width=".5"/><path d="M49.6 25 V40" stroke="#fff" stroke-opacity=".6" stroke-width=".5"/>'},
{f:1,brow:'#8e94a8',
 back:'<path d="M22 66 Q18 13 50 8 Q82 13 78 66 Q69 42 50 40 Q31 42 22 66Z" fill="url(#clB)"/><path d="M27 60 Q26 28 40 18" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none" '+SOFT+'/>'
 +'<path d="M33.5 34 Q30 13 50 12.5 Q70 13 66.5 34 L69.5 75 Q62 79 58 67 L59.5 42 L40.5 42 L42 67 Q38 79 30.5 75Z" fill="url(#hS)"/>'
 +strands('M34 36 Q33 56 32 72 M36 38 Q35.5 56 34.5 74 M38.5 40 Q38.5 56 38 70 M66 36 Q67 56 68 72 M64 38 Q64.5 56 65.5 74 M61.5 40 Q61.5 56 62 70','#ffffff',.55,.5)+strands('M35 40 Q34.5 58 33.5 73 M65 40 Q65.5 58 66.5 73','#5e6684',.5,.6),
 body:'<path d="M14 100 Q16 74 36 67 L44 62 Q50 66 56 62 L64 67 Q84 74 86 100Z" fill="url(#clB)"/><path d="M26 82 Q30 92 28 100 M74 82 Q70 92 72 100" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none" '+SOFT+'/><path d="M30 78 Q34 74 38 76" stroke="#8ab8ff" stroke-opacity=".5" stroke-width="1.5" fill="none" '+SOFT1+'/>'
 +'<path d="M39.5 65.5 L50 87 L60.5 65.5 L57.3 64.6 L50 80 L42.7 64.6Z" fill="url(#gold)"/><path d="M42.7 65.5 L50 80.5 L57.3 65.5" stroke="#6a3e0a" stroke-width=".35" stroke-dasharray=".8 .8" fill="none"/><path d="M50 86 L53 89.5 L50 93.5 L47 89.5Z" fill="url(#g1)" stroke="#fff" stroke-width=".4"/><circle cx="49" cy="88.6" r=".6" fill="#fff"/>',
 front:'<path d="M38 30 Q44 24 52 26" stroke="#1a1a30" stroke-opacity=".35" stroke-width="2.6" fill="none" '+SOFT1+'/>'
 +'<path d="M37.2 34 Q38.5 17.5 52.5 17 Q46 21.5 44.6 30.5 Q41 28.8 37.2 34Z" fill="url(#hS)"/><path d="M62.8 34 Q61.5 18.5 50 17.8 Q57 22 58.3 29.5 Q60.8 29.8 62.8 34Z" fill="url(#hS)"/>'
 +strands('M39 31 Q41 22 50 18.5 M41.5 30 Q43.5 22.5 51 18.6 M61 31 Q59.5 23 52 19 M58.8 29.6 Q57 23 51.5 19.4','#ffffff',.7,.45)
 +['<path d="M37.2 30 Q34.4 43 37.8 57 L40.6 55 Q38.4 43 40 32Z" fill="url(#hS)"/>'+strands('M37.8 33 Q36 44 38.6 55','#5e6684',.5,.4)].map(s=>s+MIR(s)).join('')
 +'<path d="M37.6 27.6 Q50 23 62.4 27.6" stroke="url(#gold)" stroke-width="1.5" fill="none"/><path d="M50 22.8 L52.7 26.4 L50 30.2 L47.3 26.4Z" fill="url(#g1)" stroke="#fff" stroke-width=".4"/><circle cx="49.2" cy="25.4" r=".55" fill="#fff"/>'},
{brow:'#2e1a0c',bw:1.8,nolips:1,
 body:'<path d="M8 100 Q10 72 33 66 L44 62 Q50 66 56 62 L67 66 Q90 72 92 100Z" fill="url(#clG)"/><path d="M24 80 Q28 90 26 100 M76 80 Q72 90 74 100 M50 78 V100" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none" '+SOFT+'/><path d="M32 74 L68 99 L63.5 100 L28 78Z" fill="#4a2c18"/><path d="M31 75.5 L66 99.5" stroke="#8a5a3a" stroke-opacity=".6" stroke-width=".5"/><circle cx="48" cy="86" r="2.6" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".4"/>'
 +'<path d="M24 71 Q33 58 44 62 Q50 71 56 62 Q67 58 76 71 Q68 79 58 73 Q50 80 42 73 Q32 79 24 71Z" fill="url(#hB)"/>'+strands('M27 70 l-2 3 M31 66 l-2 4 M35 64 l-1.5 4.5 M40 64 l-1 4 M60 64 l1 4 M65 64 l1.5 4.5 M69 66 l2 4 M73 70 l2 3 M45 70 l-.5 3.5 M55 70 l.5 3.5','#c09070',.6,.6),
 face:'<g clip-path="url(#cM)">'+strands('M43 25 Q50 23.5 57 25 M44 27.5 Q50 26.2 56 27.5','#3a1a0a',.25,.5)+'</g>'+['<path d="M40.6 40.8 Q42 42.4 43.8 42.6 M40.4 39.6 Q41.4 40.4 42.6 40.6" stroke="#3a1a0a" stroke-opacity=".3" stroke-width=".45" fill="none"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M37.6 40 Q37.8 60 50 66.5 Q62.2 60 62.4 40 Q60 48.8 55 49.8 Q50 47.6 45 49.8 Q40 48.8 37.6 40Z" fill="url(#hB)"/>'
 +strands('M40 44 Q41 54 46 61 M42.5 49 Q44 57 48 63 M47 51 Q48 58 50 65 M53 51 Q52 58 50 65 M57.5 49 Q56 57 52 63 M60 44 Q59 54 54 61','#b08060',.55,.5)+strands('M44 52 Q46 59 49 64 M56 52 Q54 59 51 64','#1e0e04',.5,.6)
 +'<path d="M43.4 47.6 Q50 44.4 56.6 47.6 Q53 50.2 50 48.7 Q47 50.2 43.4 47.6Z" fill="#2e190d"/>'+strands('M45 47.6 Q47.5 46.8 49.5 47.4 M55 47.6 Q52.5 46.8 50.5 47.4','#9a7050',.6,.4),
 front:'<path d="M38 29 Q50 22.5 62 29" stroke="#000" stroke-opacity=".35" stroke-width="2.4" fill="none" '+SOFT1+'/><path d="M35.6 37 Q33 13.5 50 13.5 Q67 13.5 64.4 37 Q61.5 24.5 50 23.6 Q38.5 24.5 35.6 37Z" fill="url(#hB)"/>'
 +strands('M37 33 Q38 21 48 16 M40 28 Q42 19 50 15.5 M63 33 Q62 21 52 16 M60 28 Q58 19 50 15.5 M44 23.5 Q47 18 53 16.5','#a07050',.55,.5)
 +'<path d="M38 23 Q32 14 30 4.5 M33.6 13.5 Q28.6 12.4 25.6 8.6 M31.4 8.8 Q33.4 6 33 2.6 M62 23 Q68 14 70 4.5 M66.4 13.5 Q71.4 12.4 74.4 8.6 M68.6 8.8 Q66.6 6 67 2.6" stroke="url(#bone)" stroke-width="2.4" fill="none" stroke-linecap="round"/>'+strands('M37.4 22 Q32 14 30.4 6 M62.6 22 Q68 14 69.6 6','#fff',.5,.6)
 +'<path d="M37 24.6 Q50 19.6 63 24.6" stroke="#3a2a14" stroke-width="2" fill="none"/>'+[[42,21.8,-25],[50,20.2,0],[58,21.8,25],[46,20.6,-10],[54,20.6,10]].map(([x,y,r])=>`<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="4" ry="1.9" fill="url(#g2)"/><path d="M${x-3.4} ${y} H${x+3.4}" stroke="#c8ffd0" stroke-opacity=".6" stroke-width=".35"/></g>`).join('')},
{f:1,brow:'#a07a30',
 back:'<circle cx="50" cy="31" r="28" fill="url(#halo)"/><path d="M34 34 Q31 13 50 12 Q69 13 66 34 L67.5 70 Q60 73 58 63 L59 42 L41 42 L42 63 Q40 73 32.5 70Z" fill="url(#hG)"/>'
 +strands('M34.5 38 Q34 54 33.5 68 M37 40 Q37 54 36.5 66 M65.5 38 Q66 54 66.5 68 M63 40 Q63 54 63.5 66','#fff6c8',.6,.5)
 +[0,1,2,3,4].map(k=>`<ellipse cx="35.5" cy="${50+k*4.4}" rx="2.4" ry="2.6" fill="url(#hG)" stroke="#8a5a0e" stroke-opacity=".5" stroke-width=".4"/><ellipse cx="64.5" cy="${50+k*4.4}" rx="2.4" ry="2.6" fill="url(#hG)" stroke="#8a5a0e" stroke-opacity=".5" stroke-width=".4"/>`).join(''),
 body:'<path d="M14 100 Q16 74 36 67 L44 62 Q50 66 56 62 L64 67 Q84 74 86 100Z" fill="url(#clW)"/><path d="M30 80 Q34 90 32 100 M70 80 Q66 90 68 100 M44 84 Q46 92 45 100 M56 84 Q54 92 55 100" stroke="#6a5030" stroke-opacity=".35" stroke-width="2.4" fill="none" '+SOFT+'/>'
 +'<path d="M36.5 60 Q50 70.5 63.5 60 L65.5 68.5 Q50 79.5 34.5 68.5Z" fill="url(#gold)"/><path d="M38 64 Q50 73 62 64" stroke="#6a3e0a" stroke-width=".4" stroke-dasharray="1 1" fill="none"/><circle cx="50" cy="87" r="5.4" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".4"/><circle cx="50" cy="87" r="2.6" fill="url(#g3)"/>'+[0,1,2,3,4,5,6,7].map(k=>{const a=k*Math.PI/4;return `<path d="M${(50+6.2*Math.cos(a)).toFixed(1)} ${(87+6.2*Math.sin(a)).toFixed(1)} L${(50+8.4*Math.cos(a)).toFixed(1)} ${(87+8.4*Math.sin(a)).toFixed(1)}" stroke="#e6ae42" stroke-width=".8" stroke-linecap="round"/>`;}).join(''),
 front:'<path d="M38.5 30 Q50 23 61.5 30" stroke="#6a4010" stroke-opacity=".35" stroke-width="2.6" fill="none" '+SOFT1+'/><path d="M37.2 33.5 Q38 18 50 17 Q62 18 62.8 33.5 Q58 23.4 50.6 23.6 L50 21.4 L49.4 23.6 Q42 23.4 37.2 33.5Z" fill="url(#hG)"/>'
 +strands('M38.6 31 Q41 23 49 19.5 M41 28.5 Q43.5 23 49.4 21 M61.4 31 Q59 23 51 19.5 M59 28.5 Q56.5 23 50.6 21','#fff6c8',.7,.45)
 +'<path d="M38 26.4 Q50 21.4 62 26.4" stroke="url(#gold)" stroke-width="1.7" fill="none"/><circle cx="50" cy="22.6" r="2.8" fill="url(#g3)" stroke="#fff6c0" stroke-width=".5"/><circle cx="49.2" cy="21.8" r=".6" fill="#fff"/><path d="M50 16.4 V18.6 M45.4 17.9 L46.6 19.8 M54.6 17.9 L53.4 19.8" stroke="#ffe9a0" stroke-width=".9" stroke-linecap="round"/>'},
{glow:1,brow:'#140b22',nolips:1,
 back:'<path d="M21 70 Q17 12 50 6 Q83 12 79 70 Q69 45 50 43 Q31 45 21 70Z" fill="url(#clD)"/><path d="M26 64 Q24 30 38 16 M74 64 Q76 30 62 16" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none" '+SOFT+'/>',
 body:'<path d="M10 100 Q12 72 33 66 L44 62 Q50 66 56 62 L67 66 Q88 72 90 100Z" fill="url(#clD)"/><path d="M29 72 L71 100 M71 72 L29 100" stroke="#0a0512" stroke-width="3.4"/><path d="M29.6 71.2 L71.6 99.2 M70.4 71.2 L28.4 99.2" stroke="#7a62a8" stroke-opacity=".5" stroke-width=".5"/><rect x="46.3" y="82.7" width="7.4" height="5.8" rx="1" fill="url(#metal)" stroke="#1a1428" stroke-width=".4"/>'
 +['<path d="M12 84 Q16 66 34 65 Q38 73 32 80 Q22 81 12 90Z" fill="#241638" stroke="#0a0512" stroke-width=".6"/><path d="M15 76 Q22 68 32 67" stroke="#9a82c8" stroke-opacity=".45" stroke-width="1.4" fill="none" '+SOFT1+'/>'].map(s=>s+MIR(s)).join(''),
 front:'<path d="M37 41.5 Q50 45 63 41.5 L62 46.5 Q60 57 50 59 Q40 57 38 46.5Z" fill="#1a1030"/><path d="M39.5 47 Q50 50.5 60.5 47 M41 51.5 Q50 54.5 59 51.5" stroke="#3a2a60" stroke-width=".6" fill="none"/><path d="M50 44 Q49 52 50 58.6" stroke="#000" stroke-opacity=".4" stroke-width="1.2" fill="none" '+SOFT1+'/>'
 +'<path d="M31.4 46.5 Q29.4 15 50 14 Q70.6 15 68.6 46.5 Q64.6 26.5 50 26 Q35.4 26.5 31.4 46.5Z" fill="url(#clD)"/><path d="M34 40 Q35 22 50 17" stroke="#8a72c0" stroke-opacity=".4" stroke-width="1.2" fill="none" '+SOFT1+'/><path d="M36.4 26 L63.6 26 L63.6 41.5 Q50 37 36.4 41.5Z" fill="url(#shade)"/>'},
{sk:2,ir:0,brow:'#5a1408',bw:1.6,
 back:'<path d="M31 46 Q25 24 33 14 Q36 6 46 7 Q50 3 56 6 Q66 6 69 15 Q76 26 69 46 Q66 31 50 29 Q34 31 31 46Z" fill="url(#hR)"/>',
 body:'<path d="M8 100 Q10 73 33 66 L44 62 Q50 66 56 62 L67 66 Q90 73 92 100Z" fill="url(#hB)"/><path d="M24 80 Q28 90 26 100 M76 80 Q72 90 74 100" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none" '+SOFT+'/>'
 +'<path d="M42 64 L50 78 L58 64 Q50 68 42 64Z" fill="url(#clR)"/><path d="M64 68 L30 100 L37 100 L68 72Z" fill="#2a1408"/><path d="M64.6 68.6 L31 99.6" stroke="#8a5a3a" stroke-opacity=".6" stroke-width=".5"/><rect x="44" y="82" width="5" height="4" rx=".8" fill="url(#gold)" transform="rotate(-42 46.5 84)"/>'
 +'<path d="M74 78 Q83 79 87 88 Q85 92 80.5 90.5 Q78 84 72 82Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".5"/><path d="M81 82 L83.5 85" stroke="url(#gold)" stroke-width="1.6"/>'
 +'<path d="M8 88 Q10 64 35 62 Q41 72 35 81 Q22 81 8 93Z" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".7"/><path d="M11 90 Q16 75 34 73" stroke="#6a3e0a" stroke-width=".6" fill="none"/><path d="M13 74 Q21 65 33 64" stroke="#fff8d0" stroke-opacity=".8" stroke-width="2" fill="none" stroke-linecap="round" '+SOFT1+'/><path d="M22 80 Q18.5 75 22.5 70 Q22.8 73 25 73.4 Q24 69 27.4 66.6 Q27.2 71 29.4 73 Q30.4 77.4 26.4 80.4Z" fill="url(#g0)"/>',
 face:'<g clip-path="url(#cM)"><path d="M38.5 43 Q41 55 50 58 Q59 55 61.5 43 Q57 51.5 50 52.5 Q43 51.5 38.5 43Z" fill="#5a1a0a" opacity=".25" '+SOFT1+'/></g><path d="M42.6 40.4 L40.8 45.8" stroke="#8a3a30" stroke-width=".55" opacity=".7"/>',
 front:'<path d="M38 29 Q50 22.5 62 29" stroke="#000" stroke-opacity=".35" stroke-width="2.4" fill="none" '+SOFT1+'/>'
 +'<path d="M36.4 37 Q33.5 21 42 14.5 Q40.5 20 43.8 22.5 Q44.5 13.5 52 10.5 Q50.5 16.5 54 20 Q57.5 12.5 65 14.5 Q60.5 18.5 62 23.5 Q66.5 27 63.6 37 Q61.5 27.5 57 26 L55 30 L52 25.5 L48 29.5 L46.5 25 Q39.5 27 36.4 37Z" fill="url(#hR)"/>'
 +strands('M40 30 Q41 21 47 16 M45.5 24 Q47 16 52 12.5 M56 22 Q58 16 63 15 M61 30 Q62 25 60.5 22','#ffd8a8',.65,.5)
 +['<path d="M37 33 L38.2 44 L39.6 44 L39.8 35Z" fill="url(#hR)"/>'].map(s=>s+MIR(s)).join('')+'<circle cx="36" cy="44.6" r="1.1" fill="none" stroke="url(#gold)" stroke-width=".7"/>'},
{f:1,sk:1,ir:1,brow:'#8aa8c8',
 back:'<path d="M22 74 Q17 14 50 9 Q83 14 78 74 Q69 46 50 42 Q31 46 22 74Z" fill="url(#hI)"/>'+strands('M33 38 Q31 56 29 72 M36 40 Q35 58 33 74 M67 38 Q69 56 71 72 M64 40 Q65 58 67 74','#ffffff',.6,.5)+strands('M34.5 41 Q33 58 31 73 M65.5 41 Q67 58 69 73','#4a78a8',.5,.6),
 body:'<path d="M14 100 Q16 74 36 67 L44 62 Q50 66 56 62 L64 67 Q84 74 86 100Z" fill="url(#clB)"/><path d="M26 82 Q30 92 28 100 M74 82 Q70 92 72 100" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none" '+SOFT+'/>'
 +'<path d="M26 72 Q29 62 38 62 Q44 69 50 68.5 Q56 69 62 62 Q71 62 74 72 Q68 79 60 74 Q55 79 50 76 Q45 79 40 74 Q32 79 26 72Z" fill="#eef6ff"/>'+strands('M29 71 l-1.6 2.6 M33 68 l-1.4 3.4 M37 66 l-1 3.6 M63 66 l1 3.6 M67 68 l1.4 3.4 M71 71 l1.6 2.6 M44 72 l-.4 3 M56 72 l.4 3','#8aa8c8',.7,.6)
 +'<path d="M50 77 L53.6 82.4 L50 89.6 L46.4 82.4Z" fill="url(#ice)" stroke="#fff" stroke-width=".5"/><path d="M50 77 V89.6 M46.4 82.4 H53.6" stroke="#fff" stroke-opacity=".5" stroke-width=".35"/>',
 front:'<path d="M38 30 Q44 24 52 26" stroke="#1a2a40" stroke-opacity=".35" stroke-width="2.6" fill="none" '+SOFT1+'/>'
 +'<path d="M37 35 Q36.5 17 50 16 Q63.5 17 63 35 Q60.5 24.5 54 22.5 Q52 27.5 46.5 29 Q48 24.5 46 22.5 Q40.5 25 37 35Z" fill="url(#hI)"/>'+strands('M39 32 Q40 23 47 19 M42 29 Q44 23 49 20 M61 32 Q60 24 54 20','#ffffff',.75,.45)
 +['<path d="M37.2 30 Q34.6 44 38 58 L40.6 56 Q38.4 44 40 32Z" fill="url(#hI)"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M38 22.4 Q50 16.8 62 22.4" stroke="url(#metal)" stroke-width="1.6" fill="none"/><path d="M41 21.4 L42.6 11 L45.2 19.8Z M47 19.4 L50 4.5 L53 19.4Z M54.8 19.8 L57.4 11 L59 21.4Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".4"/><circle cx="50" cy="18.8" r="1.5" fill="#bfeaff" filter="url(#glow)"/>'},
{f:1,sk:3,ir:3,brow:'#a07a30',
 back:'<path d="M33 36 Q30 13 50 12 Q70 13 67 36 L69 72 Q61 76 58 64 L59 42 L41 42 L42 64 Q39 76 31 72Z" fill="url(#hG)"/>'+strands('M34.5 40 Q34 56 33 70 M37 41 Q37 55 36.5 66 M65.5 40 Q66 56 67 70 M63 41 Q63 55 63.5 66','#fff6c8',.6,.5),
 body:'<path d="M8 100 Q10 74 33 67 L44 62 Q50 66 56 62 L67 67 Q90 74 92 100Z" fill="url(#metal)"/><path d="M50 66 V100" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" '+SOFT1+'/>'
 +'<path d="M38 70 L62 70 L60 100 L40 100Z" fill="url(#clW)"/><path d="M38 70 L40 100 M62 70 L60 100 M38.4 73 H61.6" stroke="url(#gold)" stroke-width="1.2"/>'
 +'<circle cx="50" cy="86" r="4.4" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".4"/><circle cx="50" cy="86" r="2" fill="url(#g3)"/>'+[0,1,2,3,4,5,6,7].map(k=>{const a=k*Math.PI/4;return `<path d="M${(50+5.2*Math.cos(a)).toFixed(1)} ${(86+5.2*Math.sin(a)).toFixed(1)} L${(50+7.2*Math.cos(a)).toFixed(1)} ${(86+7.2*Math.sin(a)).toFixed(1)}" stroke="#e6ae42" stroke-width=".8" stroke-linecap="round"/>`;}).join('')
 +['<path d="M9 86 Q13 64 36 62 Q42 72 35 81 Q23 82 9 93Z" fill="url(#metal)" stroke="url(#gold)" stroke-width="1"/><path d="M14 74 Q22 65 33 64" stroke="#fff" stroke-opacity=".75" stroke-width="2" fill="none" stroke-linecap="round" '+SOFT1+'/><path d="M11 92 Q16 76 34 74" stroke="url(#gold)" stroke-width=".8" fill="none"/>'].map(s=>s+MIR(s)).join(''),
 front:'<path d="M38.5 30 Q50 23 61.5 30" stroke="#6a4010" stroke-opacity=".35" stroke-width="2.6" fill="none" '+SOFT1+'/>'
 +'<path d="M37.4 34 Q38 18 51 17 Q62.5 18 62.6 33 Q58 23.5 50 24 Q44 27 37.4 34Z" fill="url(#hG)"/>'+strands('M39 31 Q42 22 50 19 M42 28 Q46 22 52 20 M61 30 Q59.5 23 54 20','#fff6c8',.7,.45)
 +'<path d="M38 26.5 Q50 21.6 62 26.5" stroke="url(#metal)" stroke-width="1.6" fill="none"/>'
 +['<path d="M38.6 26 Q30 20.5 25.5 11 Q30.5 14 33 13.4 Q31 18 35 19.2 Q33.4 22.4 39.2 24.2Z" fill="url(#metal)" stroke="#434c5a" stroke-width=".4"/><path d="M37 23 Q31 19 28 14" stroke="#fff" stroke-opacity=".6" stroke-width=".5" fill="none"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M50 20.6 L52.4 23.6 L50 26.6 L47.6 23.6Z" fill="url(#g3)" stroke="#fff6c0" stroke-width=".4"/>'
 +[0,1,2,3,4,5,6].map(k=>`<ellipse cx="${(63.6+k*.7).toFixed(1)}" cy="${48+k*5.4}" rx="2.5" ry="3" fill="url(#hG)" stroke="#8a5a0e" stroke-opacity=".5" stroke-width=".4"/>`).join('')},
{sk:1,glow:1,gc:'#9ff0ff',gp:'#063a4a',
 back:'<path d="M84 100 L66 8" stroke="#2a1a10" stroke-width="2.6"/><path d="M83.4 99 L65.6 9" stroke="#8a6a4a" stroke-opacity=".5" stroke-width=".7"/><path d="M65 9 Q80 0 98 12 Q92 13 88 16 Q80 9 67 14Z" fill="url(#metal)" stroke="#1a1428" stroke-width=".6"/><path d="M70 9 Q82 3 95 11" stroke="#fff" stroke-opacity=".7" stroke-width=".6" fill="none"/>'
 +'<path d="M21 70 Q17 12 50 6 Q83 12 79 70 Q69 45 50 43 Q31 45 21 70Z" fill="url(#clD)"/>'
 +'<path d="M33 36 Q31 20 50 19 Q69 20 67 36 L68 66 Q62 70 59 60 L60 42 L40 42 L41 60 Q38 70 32 66Z" fill="url(#hS)"/>'+strands('M34.5 40 Q34 54 33.5 64 M37 41 Q37 52 37.5 60 M65.5 40 Q66 54 66.5 64 M63 41 Q63 52 62.5 60','#ffffff',.55,.5),
 body:'<path d="M10 100 Q12 72 33 66 L44 62 Q50 66 56 62 L67 66 Q88 72 90 100Z" fill="url(#clD)"/><path d="M28 80 Q32 90 30 100 M72 80 Q68 90 70 100" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none" '+SOFT+'/>'
 +['<path d="M10 86 Q13 66 34 64 Q39 72 33 80 Q22 80 10 91Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".6"/><path d="M14 81 l4-2 M19 76.6 l4-2 M24.4 72.6 l4-1.6" stroke="#6e5a36" stroke-width=".6"/>'].map(s=>s+MIR(s)).join('')
 +'<circle cx="50" cy="72" r="3" fill="url(#metal)" stroke="#1a1428" stroke-width=".5"/><circle cx="50" cy="72" r="1.5" fill="url(#g4)"/>',
 face:'<g clip-path="url(#cM)"><ellipse cx="41.5" cy="47" rx="2.6" ry="4.5" fill="#2a1438" opacity=".3" '+SOFT1+'/><ellipse cx="58.5" cy="47" rx="2.6" ry="4.5" fill="#2a1438" opacity=".35" '+SOFT1+'/><ellipse cx="45" cy="37.6" rx="4.2" ry="2.6" fill="#1a0a2a" opacity=".5" '+SOFT1+'/><ellipse cx="55" cy="37.6" rx="4.2" ry="2.6" fill="#1a0a2a" opacity=".5" '+SOFT1+'/></g>',
 front:'<path d="M31.4 46.5 Q29.4 15 50 14 Q70.6 15 68.6 46.5 Q64.6 26.5 50 26 Q35.4 26.5 31.4 46.5Z" fill="url(#clD)"/><path d="M34 40 Q35 22 50 17" stroke="#8a72c0" stroke-opacity=".4" stroke-width="1.2" fill="none" '+SOFT1+'/>'
 +'<path d="M36.4 26 L63.6 26 L63.6 35 Q50 31 36.4 35Z" fill="url(#shade)" opacity=".7"/>'
 +'<path d="M36.6 40 Q36 27 50 26 Q64 27 63.4 40 Q61 31 55 30 L52.5 34 L50 29.5 L46 33.5 L45 30 Q38.5 31 36.6 40Z" fill="url(#hS)"/>'+strands('M38.5 37 Q40 30 46 28 M47 31 Q48.5 28.5 50 27.5 M61.5 37 Q60 30 55 28.5','#ffffff',.7,.45)}
];
function eyes(i){
  const h=HERO_ART[i];let one;
  if(h.glow)one=`<path d="M41.8 37.7 Q44.8 35.6 48.2 37.5 Q45 39.2 41.8 37.7Z" fill="${h.gc||'#e8c2ff'}" filter="url(#glow)"/><ellipse cx="45" cy="37.5" rx=".5" ry="1.1" fill="${h.gp||'#3a0a5a'}"/>`;
  else{
    const bw=h.bw||1;
    one=`<path d="M42 35.9 Q45 33.8 48.3 35.6" stroke="#3a1a10" stroke-opacity=".35" stroke-width=".5" fill="none"/><path d="M41.8 37.7 Q44.8 35.4 48.2 37.5 Q45 39.4 41.8 37.7Z" fill="#efe4dc"/><circle cx="45" cy="37.5" r="1.62" fill="url(#ir${h.ir??i})"/><circle cx="45" cy="37.5" r=".72" fill="#0a0604"/><circle cx="45.6" cy="36.9" r=".42" fill="#fff"/><path d="M41.8 37.7 Q44.8 35.4 48.2 37.5 Q44.8 36.7 41.8 37.7Z" fill="#000" opacity=".28"/><path d="M41.4 37.8 Q44.8 34.9 48.5 37.4" stroke="#140a06" stroke-width="${h.f?1.15:.85}" fill="none" stroke-linecap="round"/>${h.f?'<path d="M41.6 37.6 l-.8-.3 M42.2 37 l-.6-.5" stroke="#140a06" stroke-width=".35" stroke-linecap="round"/>':''}<path d="M42.4 38.1 Q45 39.7 47.8 37.9" stroke="#5a2a1a" stroke-opacity=".3" stroke-width=".5" fill="none"/><path d="M41 34.2 Q44.6 31.4 48.9 32.6 L48.7 ${(33.2+.4*bw).toFixed(1)} Q44.8 ${(32.2+.5*bw).toFixed(1)} 41.2 ${(34.4+.4*bw).toFixed(1)}Z" fill="${h.brow}"/>`;
  }
  return one+MIR(one);
}
function heroSVG(i,ev){
  const h=HERO_ART[i],F=h.f?'F':'M',sk=`url(#sk${h.sk??i})`;
  const neck=`<path d="M44.6 50 L44 64.5 Q50 68.5 56 64.5 L55.4 50Z" fill="${sk}"/><ellipse cx="50.5" cy="58" rx="7.5" ry="3.6" fill="#2a0e06" opacity=".45" ${SOFT}/><path d="M45.5 60 L48.5 65 M54.5 60 L51.5 65" stroke="#2a0e06" stroke-opacity=".18" stroke-width=".8" ${SOFT1}/>`;
  const ears=`<path d="M38.8 34.8 Q35.2 34.2 35.3 39 Q35.7 43.6 39.2 44.6Z" fill="${sk}"/><path d="M38 37 Q36.6 37.4 37 40.4" stroke="#2a0e06" stroke-opacity=".35" stroke-width=".6" fill="none"/>`+MIR(`<path d="M38.8 34.8 Q35.2 34.2 35.3 39 Q35.7 43.6 39.2 44.6Z" fill="${sk}"/><path d="M38 37 Q36.6 37.4 37 40.4" stroke="#2a0e06" stroke-opacity=".45" stroke-width=".6" fill="none"/>`);
  const shade=`<g clip-path="url(#c${F})"><ellipse cx="63" cy="40" rx="8" ry="22" fill="#2a0e06" opacity=".4" ${SOFT}/><ellipse cx="50" cy="59" rx="14" ry="6" fill="#2a0e06" opacity=".35" ${SOFT}/><ellipse cx="45" cy="37.4" rx="4.8" ry="3" fill="#3a1a10" opacity=".22" ${SOFT1}/><ellipse cx="55.2" cy="37.4" rx="4.8" ry="3" fill="#3a1a10" opacity=".3" ${SOFT1}/><ellipse cx="43" cy="45.5" rx="3.6" ry="2.2" fill="#d0605a" opacity="${h.f?.26:.16}" ${SOFT1}/><ellipse cx="57.3" cy="45.5" rx="3.6" ry="2.2" fill="#b0504a" opacity="${h.f?.22:.14}" ${SOFT1}/><ellipse cx="46" cy="23" rx="6.5" ry="4" fill="#fff" opacity=".22" ${SOFT}/><path d="M49.4 33 L49.1 43" stroke="#fff" stroke-opacity=".38" stroke-width="1.2" ${SOFT1}/><path d="M51.3 35 Q52.3 41 52.5 44.5 Q51.5 46.1 50 46.1" stroke="#3a1a10" stroke-opacity=".38" stroke-width="1.3" fill="none" ${SOFT1}/><ellipse cx="40.2" cy="42" rx="2.2" ry="7" fill="#fff" opacity=".14" ${SOFT1}/><ellipse cx="50" cy="53.6" rx="3" ry="1.2" fill="#fff" opacity=".12" ${SOFT1}/></g>`;
  const nose=`<path d="M47.6 45.4 Q48.6 46.5 49.4 46 M52.4 45.4 Q51.4 46.5 50.6 46" stroke="#4a2014" stroke-opacity=".55" stroke-width=".7" fill="none" stroke-linecap="round"/><circle cx="49.6" cy="44.3" r=".9" fill="#fff" opacity=".32"/>`;
  const lips=h.nolips?'':h.f?'<path d="M46 50 Q48 48.8 50 49.6 Q52 48.8 54 50 Q50 50.9 46 50Z" fill="url(#lipF)"/><path d="M46.5 50.3 Q50 53.6 53.5 50.3 Q50 51.3 46.5 50.3Z" fill="url(#lipF)"/><ellipse cx="50" cy="51.7" rx="1.4" ry=".4" fill="#fff" opacity=".45"/><path d="M46 50.05 Q50 50.95 54 50.05" stroke="#5a1420" stroke-width=".5" fill="none" stroke-linecap="round"/>':'<path d="M46.3 50.2 Q48 49.4 50 49.9 Q52 49.4 53.7 50.2 Q50 50.9 46.3 50.2Z" fill="url(#lipM)"/><path d="M46.8 50.4 Q50 52.8 53.2 50.4 Q50 51.2 46.8 50.4Z" fill="url(#lipM)" opacity=".8"/><path d="M46.3 50.25 Q50 51 53.7 50.25" stroke="#3a1410" stroke-width=".55" fill="none" stroke-linecap="round"/>';
  const evo=ev?'<circle cx="50" cy="50" r="47.5" fill="none" stroke="#ffcf6b" stroke-width="1.6" opacity=".75"/><path d="M80 8l2.6 5.4 5.9.8-4.3 4.1 1 5.9L80 21.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".8"/>':'';
  const ey=eyes(i);
  const inner=`<rect width="100" height="100" fill="url(#b${HEROES[i].e})"/>${h.back||''}${h.body}${neck}${ears}<use href="#face${F}" fill="${sk}"/>${shade}${nose}${lips}${h.glow?'':ey}${h.face||''}${h.front||''}${h.glow?ey:''}<rect width="100" height="100" fill="url(#vig)"/><rect width="100" height="100" filter="url(#grain)" opacity=".07"/>${evo}`;
  return `<span class="ring${ev?' ev':''}"><img src="${art('h'+i+(ev?'e':''),inner)}" alt="" draggable="false"></span>`;
}
const FOES={
goblin:{n:'Bog Goblin',e:2,hp:1500,atk:320,cd:2},
imp:{n:'Cinder Imp',e:0,hp:1300,atk:360,cd:2},
wisp:{n:'Mire Wisp',e:1,hp:1600,atk:300,cd:2},
golem:{n:'Rune Golem',e:3,hp:2400,atk:400,cd:3},
wolf:{n:'Dusk Wolf',e:4,hp:2200,atk:460,cd:3},
wyrm:{n:'Ashen Wyrm',e:0,hp:9000,atk:780,cd:3,boss:1},
troll:{n:'Frost Troll',e:1,hp:2900,atk:430,cd:3,regen:.06,tr:'regenerates'},
shard:{n:'Shardling',e:3,hp:1700,atk:360,cd:2,frz:2,tr:'freezes gems'},
wraith:{n:'Hollow Wraith',e:4,hp:2000,atk:540,cd:3,tr:'hits hard'},
lich:{n:'Rime Lich',e:1,hp:11000,atk:720,cd:2,boss:1,pat:['bolt','freeze','nova'],tr:'Freeze, then Glacial Nova'},
ogre:{is:.86,n:'Cinder Ogre',e:0,hp:10500,atk:700,cd:2,boss:1,pat:['smash','smash','erupt'],tr:'Eruption every third move'},
witch:{is:.86,n:'Ash Witch',e:4,hp:10000,atk:740,cd:2,boss:1,pat:['hex','drain'],tr:'drains your health'},
yeti:{is:.86,n:'Frost Yeti',e:1,hp:11000,atk:740,cd:2,boss:1,pat:['smash','freeze','smash'],tr:'Freeze'},
knight:{is:.86,n:'Glacier Knight',e:3,hp:10000,atk:720,cd:2,boss:1,pat:['smash','guard','cleave'],tr:'Ice Guard, then Glacial Cleave'},
thorn:{n:'Thornling',e:2,hp:2200,atk:440,cd:2,tangle:2,tr:'tangles gems'},
weaver:{is:.78,n:'Venom Weaver',e:4,hp:2100,atk:480,cd:3,poison:.35,tr:'poisons'},
beetle:{n:'Sunshell Beetle',e:3,hp:3400,atk:380,cd:3,mend:.08,tr:'heals allies'},
bloom:{is:.74,n:'Corpse Bloom',e:2,hp:8000,atk:600,cd:2,boss:1,pat:['bite','spores','roots'],tr:'Spores and roots'},
viper:{is:.8,n:'Nightfang Viper',e:4,hp:7600,atk:700,cd:2,boss:1,pat:['bite','bite','venom'],tr:'Venom Strike'},
treant:{is:.7,n:'Elder Treant',e:2,hp:14000,atk:760,cd:2,boss:1,pat:['slam','roots','quake','spores'],tr:'Roots, Earthquake, spores'}
};
const MOVE={smash:'Crushing Blow',erupt:'Eruption',hex:'Hex Bolt',drain:'Life Drain',guard:'Ice Guard',cleave:'Glacial Cleave',bolt:'Frost Bolt',freeze:'Freeze',nova:'Glacial Nova',bite:'Bite',spores:'Spore Cloud',roots:'Strangling Roots',venom:'Venom Strike',slam:'Branch Slam',quake:'Earthquake'};
const STAGES=[
{n:'Mossy Trail',m:.55,w:[['goblin'],['goblin','goblin']],x:50},
{n:'Cinder Path',m:.6,w:[['imp'],['imp','goblin']],x:24},
{n:'Misty Ford',m:.65,w:[['wisp','wisp'],['wisp','imp']],x:58},
{n:'Old Watchtower',m:.7,w:[['golem'],['goblin','golem']],x:80},
{n:"Brute's Hollow",m:.72,mini:1,fs:2,w:[['goblin','imp'],['ogre']],x:50},
{n:'Duskwood',m:.76,w:[['wolf'],['wolf','wolf']],x:22},
{n:'Sunken Shrine',m:.8,w:[['wisp','wisp','wisp'],['golem','wolf']],x:50},
{n:'Ember Gate',m:.84,w:[['imp','imp'],['wolf','golem','imp']],x:78},
{n:'Scorched Steps',m:.88,w:[['imp','goblin','imp'],['golem','wolf']],x:52},
{n:"Witch's Pyre",m:.88,mini:1,fs:2,w:[['wolf','imp'],['wisp','golem'],['witch']],x:28},
{n:'Ashfall Ridge',m:.92,w:[['golem','imp'],['wolf','wolf','imp']],x:60},
{n:'Smoldering Bridge',m:.95,w:[['wisp','imp','wisp'],['goblin','golem','goblin']],x:82},
{n:'Cinder Keep',m:.98,w:[['golem','golem'],['imp','wolf','imp']],x:54},
{n:'Obsidian Stair',m:1,w:[['wolf','imp','wolf'],['golem','wisp','golem']],x:26},
{n:"Wyrm's Lair",m:1.05,boss:1,w:[['goblin','imp'],['wisp','wolf','goblin'],['wyrm']],x:50},
{n:'Frozen Pass',ch:1,m:1.2,fs:2,w:[['shard','wisp'],['troll']],x:50},
{n:'Rimewood',ch:1,m:1.24,fs:2,w:[['wolf','shard'],['wraith','wolf']],x:26},
{n:'Hollow Cairn',ch:1,m:1.28,fs:2,w:[['wraith'],['shard','wraith','shard']],x:60},
{n:'Glacier Steps',ch:1,m:1.32,fs:2,w:[['troll','shard'],['golem','troll']],x:80},
{n:'Yeti Cavern',ch:1,m:1.3,mini:1,fs:3,w:[['shard','wisp'],['yeti']],x:50},
{n:'Moonlit Tarn',ch:1,m:1.38,fs:2,w:[['wisp','wisp','shard'],['wraith','troll']],x:22},
{n:'Bone Chapel',ch:1,m:1.42,fs:2,w:[['wraith','wraith'],['shard','troll','wolf'],['wraith','golem']],x:50},
{n:'Shiver Gate',ch:1,m:1.46,fs:2,w:[['troll','troll'],['wraith','shard','wraith']],x:78},
{n:'Whiteout Trail',ch:1,m:1.5,fs:2,w:[['troll','wisp'],['shard','wraith','shard']],x:52},
{n:"Knight's Vigil",ch:1,m:1.48,mini:1,fs:3,w:[['wraith','shard'],['troll','wisp'],['knight']],x:28},
{n:'Frozen Bastion',ch:1,m:1.55,fs:2,w:[['troll','shard'],['wraith','troll','wisp']],x:60},
{n:'Hailstone Ridge',ch:1,m:1.6,fs:2,w:[['shard','shard','shard'],['troll','wraith']],x:82},
{n:'Crystal Vault',ch:1,m:1.64,fs:2,w:[['wraith','wisp','wraith'],['troll','shard','golem']],x:54},
{n:'Rimebound Stair',ch:1,m:1.68,fs:2,w:[['troll','wraith','troll'],['shard','wraith','shard']],x:26},
{n:"Lich's Throne",ch:1,m:1.75,boss:1,fs:5,w:[['shard','wraith'],['troll','shard','wraith'],['lich']],x:50},
{n:'Tangled Path',ch:2,m:1.6,fs:2,w:[['thorn','wolf'],['thorn','shard']],x:50},
{n:'Fernhollow',ch:2,m:1.65,fs:2,w:[['weaver','thorn'],['troll','thorn']],x:24},
{n:'Canopy Bridge',ch:2,m:1.7,fs:2,w:[['beetle','thorn'],['weaver','weaver']],x:56},
{n:'Mossy Shrine',ch:2,m:1.75,fs:2,w:[['thorn','beetle','thorn'],['weaver','golem']],x:80},
{n:'Bloom Grotto',ch:2,m:1.7,mini:1,fs:4,w:[['thorn','weaver'],['bloom']],x:50},
{n:'Glowcap Marsh',ch:2,m:1.8,fs:2,w:[['weaver','beetle'],['thorn','thorn','wraith']],x:22},
{n:'Vine Ruins',ch:2,m:1.85,fs:2,w:[['beetle','beetle'],['weaver','thorn','weaver']],x:50},
{n:'Sunken Idol',ch:2,m:1.9,fs:2,w:[['thorn','troll','thorn'],['beetle','wraith']],x:78},
{n:'Strangler Fig',ch:2,m:1.95,fs:2,w:[['weaver','thorn','beetle'],['weaver','weaver']],x:52},
{n:"Viper's Den",ch:2,m:1.9,mini:1,fs:4,w:[['weaver','thorn'],['beetle','weaver'],['viper']],x:28},
{n:'Amber Falls',ch:2,m:2,fs:2,w:[['beetle','thorn','beetle'],['weaver','wraith','weaver']],x:60},
{n:'Rotwood',ch:2,m:2.05,fs:2,w:[['thorn','thorn','thorn'],['beetle','weaver','troll']],x:82},
{n:'Elder Grove',ch:2,m:2.02,fs:2,w:[['weaver','beetle','weaver'],['thorn','shard','thorn']],x:54},
{n:'Heartroot Gate',ch:2,m:2.08,fs:2,w:[['beetle','weaver','beetle'],['thorn','weaver','thorn']],x:26},
{n:"Treant's Heart",ch:2,m:2.25,boss:1,fs:6,w:[['thorn','weaver'],['beetle','thorn','weaver'],['treant']],x:50}
];
const CHAPTERS=[{n:'Ashen Vale',a:0,b:15,goal:'Climb to the Wyrm',bg:0,g0:80,gk:15},{n:'Frostfang Peaks',a:15,b:30,goal:'Climb to the Rime Lich',frost:1,bg:1,g0:320,gk:15},{n:'Thornwild',a:30,b:45,goal:'Reach the Elder Treant',jungle:1,bg:3,g0:560,gk:30}];
const SD=(cx,cy,rx,ry,o,c)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c||'#000'}" opacity="${o}" filter="url(#soft)"/>`;
const SD1=(cx,cy,rx,ry,o,c)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c||'#000'}" opacity="${o}" filter="url(#soft1)"/>`;
const SPR={
goblin:'<path d="M16 100 Q18 76 38 70 L62 70 Q82 76 84 100Z" fill="#2e2016"/><path d="M30 84 Q34 92 32 100 M70 84 Q66 92 68 100" stroke="#000" stroke-opacity=".5" stroke-width="3" fill="none" filter="url(#soft)"/>'
 +['<path d="M34 46 Q16 38 2 24 Q6 40 18 50 Q24 55 33 57Z" fill="url(#gob)" stroke="#1a2a08" stroke-width=".6"/><path d="M31 48 Q18 42 8 31 Q13 42 22 49Q26 52 31 53Z" fill="#6a2a20" opacity=".35"/><path d="M28 47 Q18 41 10 33" stroke="#1a2a08" stroke-opacity=".5" stroke-width=".5" fill="none"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M26 54 Q22 18 50 13 Q78 18 74 54 L68 47 Q65 30 50 28 Q35 30 32 47Z" fill="#45301f"/><path d="M30 46 Q30 26 44 19" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none" filter="url(#soft)"/>'
 +'<path d="M34 45 Q33 28 50 26 Q67 28 66 45 Q66 59 60 67 Q55 75 50 76 Q45 75 40 67 Q34 59 34 45Z" fill="url(#gob)"/>'
 +SD(61,50,6,16,.35)+SD(50,73,10,4,.4)+SD1(41,57,3.5,5,.3)+SD1(59,57,3.5,5,.35)+SD(46,33,6,3.5,.25,'#fff')+SD1(40,46,4.5,2.6,.45)+SD1(60,46,4.5,2.6,.5)
 +'<path d="M43 31 Q50 29.5 57 31 M44 34 Q50 32.8 56 34" stroke="#1a2a08" stroke-opacity=".35" stroke-width=".6" fill="none"/>'
 +['<path d="M36 43 Q41 39.5 47.5 43 Q41 42 36 44.5Z" fill="#1e3009"/><path d="M37.6 46.4 Q41 44.4 45.4 46.2 Q41.4 48.2 37.6 46.4Z" fill="#e8d040"/><path d="M37.6 46.4 Q41 44.4 45.4 46.2" stroke="#7a2a1a" stroke-width=".6" fill="none"/><ellipse cx="41.6" cy="46.2" rx=".45" ry="1.3" fill="#140c04"/><circle cx="42.4" cy="45.6" r=".35" fill="#fff"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M49 44 Q47 53 44.5 58 Q47 60.5 50 59.6 Q53 60.5 55.5 58 Q52.5 53 51 44Z" fill="url(#gob)"/><path d="M51 45 Q53 53 55.5 58" stroke="#1a2a08" stroke-opacity=".45" stroke-width="1" fill="none" filter="url(#soft1)"/><path d="M49.4 46 L48.4 55" stroke="#fff" stroke-opacity=".3" stroke-width=".9" filter="url(#soft1)"/><path d="M46.6 58.6 Q47.6 59.4 48.6 59 M53.4 58.6 Q52.4 59.4 51.4 59" stroke="#140c04" stroke-width=".7" fill="none"/>'
 +'<path d="M40.5 64 Q50 69.5 59.5 64 Q50 72 40.5 64Z" fill="#1a0e06"/><path d="M43 65 l1.4 3.4 l1.2-2.8Z M47.6 66.2 l1 2.4 l1-2.2Z M56.6 65 l-1.3 3.6 l-1.3-3Z" fill="#e8dcb0"/><path d="M41 64.2 Q50 68.6 59 64.2" stroke="#2a1a08" stroke-width=".6" fill="none"/>'
 +'<path d="M56 32 L61 44" stroke="#c88066" stroke-width="1.1" stroke-linecap="round"/><circle cx="38" cy="54" r=".9" fill="#4a6a20"/><circle cx="62.5" cy="60" r=".7" fill="#4a6a20"/>',
imp:['<path d="M34 54 Q14 40 4 10 Q12 20 20 22 Q17 31 24 37 Q22 44 33 48Z" fill="url(#wing)" opacity=".95"/><path d="M33 52 Q16 32 5 11 M31 47 Q22 32 19 22 M32 50 Q24 41 23 36" stroke="url(#bone)" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M9 16 Q14 22 19.5 22.5 M18 30 Q20 34 23.5 37" stroke="#ff6a5a" stroke-opacity=".4" stroke-width=".6" fill="none"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M22 100 Q24 76 40 70 L60 70 Q76 76 78 100Z" fill="#8a1810"/>'+SD(36,80,8,6,.3,'#ff9a7a')+SD(64,84,8,8,.45)+'<path d="M50 72 V100" stroke="#000" stroke-opacity=".35" stroke-width="2" filter="url(#soft1)"/>'
 +['<path d="M39 36 Q30 22 33 5 Q36 18 47 31Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".6"/><path d="M36 28 l3.4-1.6 M34.6 22 l3-1.2 M34 16 l2.4-.8" stroke="#6a5630" stroke-width=".6"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M34 50 Q33 33 50 31 Q67 33 66 50 Q65.5 61 58.5 69 L50 76 L41.5 69 Q34.5 61 34 50Z" fill="url(#imp)"/>'
 +SD(61,52,5.5,15,.4)+SD1(40,58,3,4.5,.35)+SD1(60,58,3,4.5,.4)+SD1(41.5,46,4.6,2.8,.55)+SD1(58.5,46,4.6,2.8,.6)+SD(46,38,6,3.5,.28,'#fff')+SD1(38.6,53,2,3,.3,'#fff')
 +'<path d="M37 43.4 L48 46.4 Q44 42 37 41Z M63 43.4 L52 46.4 Q56 42 63 41Z" fill="#5a0a06"/>'
 +['<path d="M38.4 46.4 L46.4 47.6 L39.6 49.6Z" fill="#ffcf40" filter="url(#glow)"/><circle cx="42.6" cy="47.8" r=".55" fill="#3a0400"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M49.2 47 L48.6 55.6 Q50 56.6 51.4 55.6 L50.8 47Z" fill="#a8261a" opacity=".6"/><path d="M47.6 56.2 Q48.6 57 49.4 56.6 M52.4 56.2 Q51.4 57 50.6 56.6" stroke="#3a0400" stroke-width=".7" fill="none"/>'
 +'<path d="M41.6 61 Q50 66.4 58.4 61 Q55 67.4 50 67.8 Q45 67.4 41.6 61Z" fill="#200202"/><path d="M43.4 61.8 l1.2 3.2 l1.2-2.6Z M56.6 61.8 l-1.2 3.2 l-1.2-2.6Z M48 63.4 l.8 2 l.8-1.8Z M52 63.4 l-.8 2 l-.8-1.8Z" fill="#fff2dc"/><path d="M47 70 L50 77.5 L53 70 Q50 71.4 47 70Z" fill="#3a0806"/>',
wisp:'<path d="M50 3 C64 18 80 32 78 54 C76 72 66 84 58 98 C56 88 52 92 50 99 C48 92 44 88 42 98 C34 84 24 72 22 54 C20 32 36 18 50 3Z" fill="url(#wisp)" filter="url(#glow)" opacity=".92"/>'
 +'<path d="M50 14 C60 26 68 36 67 52 C66 66 58 76 50 80 C42 76 34 66 33 52 C32 36 40 26 50 14Z" fill="#cfeeff" opacity=".55" filter="url(#soft1)"/>'
 +'<path d="M38 50 Q37 34 50 31 Q63 34 62 50 Q62 62 56 70 Q50 75 44 70 Q38 62 38 50Z" fill="#e8f7ff" opacity=".85"/>'
 +SD1(44,49,4.6,3.8,.85,'#06203e')+SD1(56,49,4.6,3.8,.85,'#06203e')+SD1(42.5,60,2.6,4,.35,'#06203e')+SD1(57.5,60,2.6,4,.35,'#06203e')
 +'<ellipse cx="44" cy="49.4" rx="1.5" ry="1.7" fill="#9fe4ff" filter="url(#glow)"/><ellipse cx="56" cy="49.4" rx="1.5" ry="1.7" fill="#9fe4ff" filter="url(#glow)"/>'
 +'<path d="M49.4 53 L48 58.6 L50 59.6 L52 58.6 L50.6 53Z" fill="#06203e" opacity=".5"/><path d="M45 64.5 Q50 62.6 55 64.5 Q54 70.5 50 71.4 Q46 70.5 45 64.5Z" fill="#041830" opacity=".85"/>'
 +'<path d="M30 70 Q24 82 28 94 M70 70 Q76 82 72 94" stroke="#9fdcff" stroke-opacity=".45" stroke-width="1.4" fill="none" filter="url(#soft1)"/><circle cx="17" cy="40" r="2.2" fill="#bfe8ff" filter="url(#glow)"/><circle cx="84" cy="30" r="1.8" fill="#bfe8ff" filter="url(#glow)"/><circle cx="82" cy="68" r="1.4" fill="#bfe8ff" filter="url(#glow)"/>',
golem:SD(50,92,32,5,.5)+'<path d="M22 36 L78 36 L82 86 L18 86Z" fill="url(#stone)" stroke="#2a261c" stroke-width="1.2"/>'+SD(70,62,10,22,.35)+SD(34,46,10,6,.25,'#fff')
 +'<rect x="5" y="40" width="16" height="38" rx="6" fill="url(#stone)" stroke="#2a261c" stroke-width="1.1"/><rect x="79" y="40" width="16" height="38" rx="6" fill="url(#stone)" stroke="#2a261c" stroke-width="1.1"/>'+SD1(91,60,3,14,.4)
 +'<path d="M33 12 L67 12 L71 37 L29 37Z" fill="url(#stone)" stroke="#2a261c" stroke-width="1.2"/>'+SD1(64,26,4,9,.35)+SD1(38,16,6,2.5,.3,'#fff')
 +'<path d="M27 52 L36 58 L33 70 L38 78 M70 46 L64 56 L72 64 M45 12 L42 22 L46 28 M58 86 L60 76 L55 70" stroke="#2a261c" stroke-width="1.1" fill="none"/><path d="M27.6 52.6 L36.6 58.6 L33.6 70.6" stroke="#fff" stroke-opacity=".25" stroke-width=".6" fill="none"/>'
 +'<path d="M33 12 Q40 6 46 12 Q40 10 33 12Z M70 40 Q78 35 81 42 Q75 45 70 40Z M18 80 Q24 73 31 82 Q24 79 18 80Z M60 36 Q66 32 70 36Z" fill="#4f8a3a"/>'+SD1(38,24.5,5,3,.6)+SD1(59,24.5,5,3,.6)
 +'<rect x="35" y="22.5" width="9" height="4.4" rx="1.5" fill="#ffd23f" filter="url(#glow)"/><rect x="56" y="22.5" width="9" height="4.4" rx="1.5" fill="#ffd23f" filter="url(#glow)"/><path d="M50 46 V72 M41 55 H59 M43 66 H57" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round" filter="url(#glow)"/><circle cx="50" cy="55" r="5" fill="none" stroke="#ffd23f" stroke-width="1.5" filter="url(#glow)"/>',
wolf:['<path d="M26 40 L27 3 L46 28Z" fill="url(#fur)" stroke="#0a0614" stroke-width=".6"/><path d="M29 32 L29.6 11 L40 27Z" fill="#a85870" opacity=".5"/>'+'<path d="M28 34 l-2 2 M30 26 l-2 1 M27.5 18 l-2 .5" stroke="#c9b8f0" stroke-opacity=".4" stroke-width=".5"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M14 46 Q15 20 50 17 Q85 20 86 46 L92 54 L82 56 L88 64 L76 64 L80 72 L66 70 Q62 74 60 76 L55 92 Q50 98 45 92 L40 76 Q38 74 34 70 L20 72 L24 64 L12 64 L18 56 L8 54Z" fill="url(#fur)"/>'
 +SD(68,50,10,16,.4)+SD(36,30,10,5,.25,'#fff')+SD1(37,45,6,3.4,.6)+SD1(63,45,6,3.4,.65)
 +'<path d="M20 50 l-4 6 M24 58 l-4 5 M30 64 l-3 6 M80 50 l4 6 M76 58 l4 5 M70 64 l3 6 M42 22 l-2 5 M58 22 l2 5 M50 20 v5" stroke="#b8a6e8" stroke-opacity=".45" stroke-width=".7" stroke-linecap="round"/>'
 +'<path d="M50 24 L45.5 38 L50 45 L54.5 38Z" fill="#c9b8f0" opacity=".3" filter="url(#soft1)"/>'
 +'<path d="M39 56 Q50 49 61 56 L57 86 Q50 92 43 86Z" fill="#7a68aa"/><path d="M50 50 V82" stroke="#fff" stroke-opacity=".3" stroke-width="2" filter="url(#soft1)"/>'+SD1(57,72,3,10,.4)
 +['<path d="M30.5 44 Q37 41 44 45.6 Q37 48 30.5 44Z" fill="#160a24"/><path d="M32.4 44.6 Q37 42.8 42 45.6 Q37 47 32.4 44.6Z" fill="#ff4a3a" filter="url(#glow)"/><ellipse cx="37.4" cy="45" rx=".5" ry="1.2" fill="#200404"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M44.5 80 Q50 77 55.5 80 Q55 84.5 50 85.5 Q45 84.5 44.5 80Z" fill="#0a0612"/><ellipse cx="48" cy="80" rx="1.6" ry=".8" fill="#fff" opacity=".45"/><path d="M47.6 83 Q48.4 84 49.2 83.6 M52.4 83 Q51.6 84 50.8 83.6" stroke="#3a2a50" stroke-width=".5" fill="none"/>'
 +'<path d="M43.5 87 Q50 92 56.5 87 L55 91.5 Q50 95 45 91.5Z" fill="#1a0a14"/><path d="M44.6 88 l1.2 5 l1.4-4.2Z M55.4 88 l-1.2 5 l-1.4-4.2Z" fill="#f4ecdc"/>',
wyrm:['<path d="M24 32 Q4 16 10 -2 Q16 16 34 26Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".7"/><path d="M14 10 l3-1 M18 18 l3-1.4 M23 24 l2.6-1.6" stroke="#6a5630" stroke-width=".7"/><path d="M14 48 L2 44 L13 54Z M18 58 L6 60 L18 64Z" fill="#7a1e12"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M41 18 L50 2 L59 18Z M31 23 L35 10 L42 20Z M69 23 L65 10 L58 20Z" fill="#6a1a10"/>'
 +'<path d="M16 40 Q50 8 84 40 L88 56 Q80 70 66 76 L62 92 Q50 99 38 92 L34 76 Q20 70 12 56Z" fill="url(#scale)" stroke="#2a0602" stroke-width=".9"/>'
 +SD(70,52,10,18,.4)+SD(38,26,12,6,.3,'#ffd0a0')+SD(50,94,12,4,.4)
 +'<path d="M26 34 q4 3.4 8 0 q4 3.4 8 0 q4 3.4 8 0 q4 3.4 8 0 q4 3.4 8 0 M21 42 q4 3.4 8 0 q4 3.4 8 0 M63 42 q4 3.4 8 0 q4 3.4 8 0 M18 52 q4 3.4 8 0 M74 52 q4 3.4 8 0 M30 26 q4 3 8 0 q4 3 8 0 q4 3 8 0 q4 3 8 0" stroke="#2a0602" stroke-opacity=".38" stroke-width=".9" fill="none"/>'
 +'<path d="M18 40 Q30 33 42 42 L41 45 Q30 38 19 44Z M82 40 Q70 33 58 42 L59 45 Q70 38 81 44Z" fill="#8e2412"/>'
 +['<path d="M22 46 Q31 42 40 47.5 Q31 51 22 46Z" fill="#200402"/><path d="M24 46.4 Q31 43.6 38.4 47.6 Q31 49.8 24 46.4Z" fill="#ffd23f" filter="url(#glow)"/><ellipse cx="31.2" cy="46.8" rx=".7" ry="2" fill="#2a0500"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M36 58 Q50 52 64 58 L61 84 Q50 90 39 84Z" fill="#d45a32"/><path d="M38 64 H62 M38.6 70 H61.4 M39.4 76 H60.6" stroke="#8a2a12" stroke-opacity=".55" stroke-width=".8"/><path d="M50 55 V86" stroke="#fff" stroke-opacity=".22" stroke-width="2" filter="url(#soft1)"/>'
 +'<ellipse cx="44.5" cy="83" rx="2.2" ry="1.4" fill="#2a0602"/><ellipse cx="55.5" cy="83" rx="2.2" ry="1.4" fill="#2a0602"/><ellipse cx="44.5" cy="83" rx="1" ry=".6" fill="#ffb040" filter="url(#glow)"/><ellipse cx="55.5" cy="83" rx="1" ry=".6" fill="#ffb040" filter="url(#glow)"/>'
 +'<path d="M38 88 l1.6 6.4 l2-5.2Z M62 88 l-1.6 6.4 l-2-5.2Z M45 91 l1 4 l1.2-3.6Z M55 91 l-1 4 l-1.2-3.6Z" fill="#fff4e4"/><path d="M42 80 Q36 72 38 64 M58 80 Q64 72 62 64" stroke="#ffb070" stroke-opacity=".2" stroke-width="1.2" fill="none" filter="url(#soft1)"/>',
troll:'<path d="M4 100 Q6 70 30 62 L70 62 Q94 70 96 100Z" fill="url(#troll)"/>'+SD(70,84,12,12,.4)+SD(30,76,9,5,.25,'#fff')
 +'<path d="M14 74 Q22 62 36 64 Q44 72 50 70 Q56 72 64 64 Q78 62 86 74 Q76 82 64 76 Q57 82 50 78 Q43 82 36 76 Q24 82 14 74Z" fill="#eaf4fb"/><path d="M18 74 l-2 4 M24 70 l-2 5 M30 68 l-1.5 5 M70 68 l1.5 5 M76 70 l2 5 M82 74 l2 4" stroke="#8aa8c8" stroke-width=".8" stroke-linecap="round"/>'
 +'<path d="M12 70 L16 58 L20 68Z M84 70 L88 56 L90 68Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".5"/>'
 +'<path d="M26 52 Q24 22 50 18 Q76 22 74 52 Q74 66 64 74 Q57 80 50 80 Q43 80 36 74 Q26 66 26 52Z" fill="url(#troll)"/>'
 +SD(64,52,7,16,.4)+SD(42,30,8,4,.3,'#fff')+SD(50,77,10,3.5,.4)
 +'<path d="M27 34 Q29 12 50 10 Q71 12 73 34 Q67 24 61 26 Q56 19 50 21 Q44 19 39 26 Q33 24 27 34Z" fill="#eef7fc"/><path d="M32 28 Q36 18 44 15 M56 15 Q64 18 68 28 M50 12 V20" stroke="#9ab8d0" stroke-width=".7" fill="none"/>'
 +'<path d="M30 40 Q50 31 70 40 L68 47 Q50 40 32 47Z" fill="#2a4a62"/>'
 +'<ellipse cx="40.5" cy="47.5" rx="3.4" ry="2" fill="#061420"/><ellipse cx="59.5" cy="47.5" rx="3.4" ry="2" fill="#061420"/><ellipse cx="40.5" cy="47.5" rx="1.5" ry="1.1" fill="#bff4ff" filter="url(#glow)"/><ellipse cx="59.5" cy="47.5" rx="1.5" ry="1.1" fill="#bff4ff" filter="url(#glow)"/>'
 +'<path d="M46.5 46 Q44 56 41.5 60 Q50 64.5 58.5 60 Q56 56 53.5 46Z" fill="url(#troll)"/>'+SD1(55,55,2.6,5,.45)+'<path d="M44 60.6 Q46 61.6 47.6 61 M56 60.6 Q54 61.6 52.4 61" stroke="#0a1824" stroke-width=".8" fill="none"/>'
 +'<path d="M37 66 Q50 72 63 66 Q58 75 50 76 Q42 75 37 66Z" fill="#0a1824"/><path d="M40 67.6 Q36.6 58 41 53.6 Q41.6 61 44 68Z M60 67.6 Q63.4 58 59 53.6 Q58.4 61 56 68Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".4"/>'
 +'<path d="M33 58 L36 62 M66 57 L63 62" stroke="#2a4a62" stroke-width=".7"/>',
shard:SD(50,94,22,4,.45)
 +['<path d="M28 34 L40 44 L38 78 L26 84 L17 58Z" fill="url(#ice)" stroke="#1e4a70" stroke-width=".7"/><path d="M28 34 L30 62 L26 84 M30 62 L17 58 M30 62 L38 78" stroke="#fff" stroke-opacity=".45" stroke-width=".5" fill="none"/>',
   '<path d="M18 70 L28 74 L26 94 L16 96 L12 82Z" fill="url(#ice)" stroke="#1e4a70" stroke-width=".6"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M50 4 L67 30 L63 80 L50 94 L37 80 L33 30Z" fill="url(#ice)" stroke="#1e4a70" stroke-width=".8"/>'
 +'<path d="M50 4 L50 94 M33 30 L50 46 L67 30 M37 80 L50 66 L63 80" stroke="#fff" stroke-opacity=".5" stroke-width=".6" fill="none"/>'+SD(58,60,5,22,.25,'#0a2a4a')+SD(43,24,4,10,.35,'#fff')
 +'<circle cx="50" cy="50" r="10" fill="#ffd23f" opacity=".45" filter="url(#soft)"/><circle cx="50" cy="50" r="6.2" fill="#fff2b0" filter="url(#glow)"/><ellipse cx="50" cy="50" rx="1.6" ry="4.6" fill="#3a2600"/><circle cx="51.6" cy="47.6" r=".9" fill="#fff"/>'
 +'<circle cx="20" cy="26" r="1.6" fill="#eaf8ff" filter="url(#glow)"/><circle cx="82" cy="20" r="1.3" fill="#eaf8ff" filter="url(#glow)"/><circle cx="86" cy="52" r="1.1" fill="#fff2b0" filter="url(#glow)"/>',
wraith:'<path d="M50 6 Q74 8 78 36 Q82 60 90 88 L80 82 L76 96 L66 86 L58 98 L50 86 L42 98 L34 86 L24 96 L20 82 L10 88 Q18 60 22 36 Q26 8 50 6Z" fill="url(#fur)"/>'
 +SD(66,56,8,24,.4)+SD(36,22,8,6,.22,'#fff')+'<path d="M30 30 Q34 14 48 10 M34 60 Q36 74 32 88 M66 62 Q64 76 68 90 M50 70 V86" stroke="#b8a6e8" stroke-opacity=".35" stroke-width=".9" fill="none" stroke-linecap="round"/>'
 +'<path d="M33 46 Q33 22 50 20 Q67 22 67 46 Q65 64 50 68 Q35 64 33 46Z" fill="#05020a"/>'+SD(50,44,12,14,.5,'#2a1448')
 +'<ellipse cx="43" cy="43" rx="3.2" ry="1.7" fill="#c8a0ff" filter="url(#glow)"/><ellipse cx="57" cy="43" rx="3.2" ry="1.7" fill="#c8a0ff" filter="url(#glow)"/><path d="M44 55 Q50 52 56 55" stroke="#6a4aa0" stroke-opacity=".6" stroke-width=".7" fill="none"/>'
 +['<path d="M20 56 Q12 58 8 66 L11 66 L10 72 L13 68 L14 74 L16 68 L19 71 L18 64 Q22 62 24 60Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".5"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M14 40 Q8 50 12 60 M86 40 Q92 50 88 60" stroke="#c8a0ff" stroke-opacity=".3" stroke-width="1.2" fill="none" filter="url(#soft1)"/>',
ogre:'<path d="M2 100 Q4 66 30 58 L70 58 Q96 66 98 100Z" fill="url(#ogre)"/>'+SD(72,84,12,14,.45)
 +'<path d="M16 70 Q50 60 84 70 L84 78 Q50 68 16 78Z" fill="url(#metal)" stroke="#2a2030" stroke-width=".6"/><circle cx="24" cy="73" r="1.4" fill="#c8ccd8"/><circle cx="50" cy="67" r="1.4" fill="#c8ccd8"/><circle cx="76" cy="73" r="1.4" fill="#c8ccd8"/>'
 +'<path d="M26 26 Q18 18 20 6 Q26 14 32 18Z M74 26 Q82 18 80 6 Q74 14 68 18Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".5"/>'
 +'<path d="M24 48 Q22 18 50 16 Q78 18 76 48 Q76 68 64 76 Q56 81 50 81 Q44 81 36 76 Q24 68 24 48Z" fill="url(#ogre)"/>'+SD(64,52,7,16,.4)+SD(40,28,8,4,.3,'#fff')
 +'<path d="M28 38 Q50 30 72 38 L70 45 Q50 38 30 45Z" fill="#4a1408"/>'
 +'<ellipse cx="40" cy="46" rx="3.4" ry="2" fill="#1a0602"/><ellipse cx="60" cy="46" rx="3.4" ry="2" fill="#1a0602"/><ellipse cx="40" cy="46" rx="1.6" ry="1.1" fill="#ffc040" filter="url(#glow)"/><ellipse cx="60" cy="46" rx="1.6" ry="1.1" fill="#ffc040" filter="url(#glow)"/>'
 +'<path d="M45 47 Q42 56 40 60 Q50 64 60 60 Q58 56 55 47Z" fill="url(#ogre)"/>'+SD1(55,55,2.4,5,.4)
 +'<path d="M34 64 Q50 60 66 64 Q62 76 50 77 Q38 76 34 64Z" fill="#1a0602"/><path d="M38 67 Q36 56 40 52 Q41 60 43 67Z M62 67 Q64 56 60 52 Q59 60 57 67Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".4"/>'
 +'<path d="M30 54 L34 58 L32 62 M70 30 L66 34 L68 38 M44 24 L47 28 M58 70 L62 72" stroke="#ffb040" stroke-width="1.2" fill="none" filter="url(#glow)" opacity=".85"/>',
witch:'<path d="M14 100 Q16 66 34 56 L66 56 Q84 66 86 100Z" fill="url(#fur)"/>'+SD(66,82,10,14,.45)
 +'<path d="M50 4 Q74 8 78 40 Q80 60 88 74 Q70 66 66 50 L34 50 Q30 66 12 74 Q20 60 22 40 Q26 8 50 4Z" fill="url(#fur)"/>'+SD(36,24,6,8,.25,'#fff')
 +'<path d="M34 34 Q30 56 26 78 M38 36 Q36 58 34 80 M66 34 Q70 56 74 78 M62 36 Q64 58 66 80" stroke="#c8c4cc" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
 +'<path d="M36 40 Q36 22 50 20 Q64 22 64 40 Q64 54 56 60 Q50 64 44 60 Q36 54 36 40Z" fill="#a8b89a"/>'+SD(58,44,4,10,.35,'#2a3020')
 +'<path d="M36 30 Q50 22 64 30 L64 34 Q50 28 36 34Z" fill="#241038" opacity=".8"/>'
 +'<path d="M40 38 Q44 35 47 39 Q44 40 40 38Z M60 38 Q56 35 53 39 Q56 40 60 38Z" fill="#ff8a3a" filter="url(#glow)"/>'
 +'<path d="M50 38 Q49 46 46 50 Q50 52 52 50 Q51 46 50 38Z" fill="#8a9a7c"/><path d="M44 55 Q50 52 56 55" stroke="#2a1a1a" stroke-width="1" fill="none"/>'
 +'<path d="M80 100 L74 38" stroke="url(#bark)" stroke-width="2.6"/><circle cx="74" cy="34" r="7" fill="#ff7a3a" opacity=".45" filter="url(#soft)"/><circle cx="74" cy="34" r="4.4" fill="#ffd27a" filter="url(#glow)"/>'
 +'<circle cx="18" cy="22" r="1.4" fill="#ffb070" filter="url(#glow)"/><circle cx="86" cy="18" r="1.1" fill="#ffb070" filter="url(#glow)"/>',
yeti:'<path d="M2 100 Q4 62 30 54 L70 54 Q96 62 98 100Z" fill="url(#yeti)"/>'+SD(72,82,12,14,.35)
 +'<path d="M8 80 l4 -6 l3 6 l4 -7 l3 7 M80 80 l4 -6 l3 6 l4 -7 l3 7" stroke="#8aa8c8" stroke-width=".8" fill="none"/>'
 +'<path d="M24 30 Q14 22 18 8 Q24 18 32 22Z M76 30 Q86 22 82 8 Q76 18 68 22Z" fill="url(#bone)" stroke="#4a3a1e" stroke-width=".5"/>'
 +'<path d="M20 52 Q16 18 50 14 Q84 18 80 52 Q80 74 50 82 Q20 74 20 52Z" fill="url(#yeti)"/>'+SD(64,56,8,14,.25)
 +'<path d="M24 40 l-4 4 M28 30 l-4 2 M76 40 l4 4 M72 30 l4 2 M40 18 l-2 -3 M60 18 l2 -3" stroke="#8aa8c8" stroke-width="1" stroke-linecap="round"/>'
 +'<path d="M34 42 Q50 34 66 42 Q68 62 50 72 Q32 62 34 42Z" fill="url(#troll)"/>'+SD(58,56,5,8,.35)
 +'<ellipse cx="42.5" cy="47" rx="3" ry="2" fill="#061420"/><ellipse cx="57.5" cy="47" rx="3" ry="2" fill="#061420"/><ellipse cx="42.5" cy="47" rx="1.4" ry="1.1" fill="#bff4ff" filter="url(#glow)"/><ellipse cx="57.5" cy="47" rx="1.4" ry="1.1" fill="#bff4ff" filter="url(#glow)"/>'
 +'<path d="M46 53 Q50 56 54 53 Q50 58 46 53Z" fill="#1a3448"/><path d="M40 61 Q50 57 60 61 Q56 70 50 70 Q44 70 40 61Z" fill="#0a1824"/><path d="M43 61 l1.6 4 l1.6 -3.4Z M55 61 l-1.6 4 l-1.6 -3.4Z" fill="#fff"/>',
knight:'<path d="M6 100 Q8 68 30 60 L70 60 Q92 68 94 100Z" fill="url(#metal)"/>'+SD(70,84,12,14,.4)
 +['<path d="M8 86 Q10 62 34 58 Q40 68 34 78 Q20 78 8 90Z" fill="url(#ice)" stroke="#1e4a70" stroke-width=".7"/><path d="M12 78 L8 70 L16 74Z M20 70 L18 60 L26 66Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".4"/>'].map(s=>s+MIR(s)).join('')
 +'<path d="M36 100 L38 72 L50 66 L62 72 L64 100Z" fill="url(#clW)" stroke="url(#gold)" stroke-width="1"/><circle cx="50" cy="84" r="5" fill="url(#gold)"/><circle cx="50" cy="84" r="2.4" fill="url(#g3)"/>'
 +'<path d="M30 46 Q28 16 50 12 Q72 16 70 46 Q70 60 60 66 L40 66 Q30 60 30 46Z" fill="url(#metal)" stroke="#2a3040" stroke-width=".8"/>'+SD(60,42,7,14,.35)+SD(40,24,6,4,.4,'#fff')
 +'<path d="M36 40 H64 L62 46 H38Z" fill="#0a0e18"/><rect x="39" y="42.2" width="22" height="1.7" rx=".8" fill="#fff2a0" filter="url(#glow)"/>'
 +'<path d="M50 14 V64 M34 52 Q50 58 66 52" stroke="#2a3040" stroke-width=".8" fill="none"/><path d="M42 54 v6 M46 55 v7 M54 55 v7 M58 54 v6" stroke="#0a0e18" stroke-width="1.2"/>'
 +'<path d="M50 14 L46 2 L50 6 L54 0 L54 8 L58 4 L54 14Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".5"/>',
thorn:SD(50,94,24,4,.45)
 +'<path d="M30 62 Q14 58 8 42 M70 62 Q86 58 92 42" stroke="url(#bark)" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M14 52 l-4 -2 l3 4Z M20 58 l-2 -4 l-1 4Z M86 52 l4 -2 l-3 4Z M80 58 l2 -4 l1 4Z M8 42 l-3 -4 l5 1Z M92 42 l3 -4 l-5 1Z" fill="#e8e0b0"/>'
 +'<path d="M50 30 Q74 32 76 58 Q76 82 50 88 Q24 82 24 58 Q26 32 50 30Z" fill="url(#leaf)"/>'+SD(62,64,8,16,.35)+SD(40,44,7,5,.3,'#fff')
 +'<path d="M50 34 V86 M50 50 Q40 46 32 50 M50 50 Q60 46 68 50 M50 64 Q38 60 28 66 M50 64 Q62 60 72 66" stroke="#1e4a12" stroke-opacity=".55" stroke-width=".9" fill="none"/>'
 +'<path d="M26 56 l-5 -2 l4 5Z M74 56 l5 -2 l-4 5Z M30 74 l-5 1 l5 3Z M70 74 l5 1 l-5 3Z" fill="#e8e0b0"/>'
 +'<path d="M50 32 Q40 14 50 4 Q60 14 50 32Z M48 32 Q30 22 24 12 Q40 14 48 32Z M52 32 Q70 22 76 12 Q60 14 52 32Z" fill="url(#leaf)" stroke="#1e4a12" stroke-width=".6"/><path d="M50 30 V8 M47 30 L28 14 M53 30 L72 14" stroke="#d4f7a0" stroke-opacity=".5" stroke-width=".6"/>'
 +'<path d="M36 52 Q41 47 46 52 Q41 55 36 52Z M54 52 Q59 47 64 52 Q59 55 54 52Z" fill="#fff6a0" filter="url(#glow)"/><ellipse cx="41" cy="52" rx=".9" ry="1.8" fill="#2a2000"/><ellipse cx="59" cy="52" rx=".9" ry="1.8" fill="#2a2000"/>'
 +'<path d="M38 66 Q50 74 62 66 Q50 80 38 66Z" fill="#0c1a06"/><path d="M41 67 l2 4 l2 -3.5Z M47 69 l2 4 l2 -4Z M53 69 l2 4 l2 -4Z" fill="#f4f0c8"/>',
weaver:SD(50,94,28,4,.45)
 +['<path d="M38 50 Q22 30 10 40 M37 55 Q16 46 5 60 M38 60 Q16 64 8 80 M41 64 Q26 80 22 95" stroke="#160a20" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M38 50 Q22 30 10 40 M37 55 Q16 46 5 60 M38 60 Q16 64 8 80 M41 64 Q26 80 22 95" stroke="#7a5aa8" stroke-opacity=".45" stroke-width="1" fill="none"/>'].map(s=>s+MIR(s)).join('')
 +'<ellipse cx="50" cy="38" rx="23" ry="21" fill="url(#fur)"/>'+SD(60,44,9,12,.35)+SD(42,28,8,5,.3,'#fff')
 +'<path d="M50 24 Q58 30 52 38 Q58 46 50 54 Q42 46 48 38 Q42 30 50 24Z" fill="url(#venom)" filter="url(#glow)" opacity=".9"/>'
 +'<ellipse cx="50" cy="66" rx="15" ry="13" fill="url(#fur)"/>'+SD(55,70,6,6,.35)
 +'<circle cx="45" cy="62" r="2.1" fill="#c8ff6a" filter="url(#glow)"/><circle cx="55" cy="62" r="2.1" fill="#c8ff6a" filter="url(#glow)"/><circle cx="47" cy="57.5" r="1.3" fill="#c8ff6a"/><circle cx="53" cy="57.5" r="1.3" fill="#c8ff6a"/>'
 +'<path d="M45 73 Q43.6 81 46.6 84 Q46.8 78 48 74Z M55 73 Q56.4 81 53.4 84 Q53.2 78 52 74Z" fill="url(#bone)"/><circle cx="46.8" cy="86" r="1.2" fill="#a8f04a"/><circle cx="53.2" cy="86.6" r="1" fill="#a8f04a"/>',
beetle:SD(50,95,30,4,.45)
 +['<path d="M26 50 L10 42 L6 52 M24 64 L8 66 L6 78 M28 78 L16 88 L18 96" stroke="#2a1a08" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'].map(s=>s+MIR(s)).join('')
 +'<ellipse cx="50" cy="24" rx="13" ry="9.5" fill="#2a1a08"/><path d="M50 18 Q46 8 52 0 Q53 9 56 14 Q53 17 50 18Z" fill="#3a2410"/><circle cx="44.6" cy="24" r="1.8" fill="#fff2a0" filter="url(#glow)"/><circle cx="55.4" cy="24" r="1.8" fill="#fff2a0" filter="url(#glow)"/>'
 +'<path d="M50 28 Q84 30 86 60 Q84 90 50 93 Q16 90 14 60 Q16 30 50 28Z" fill="url(#gold)" stroke="#6a3e0a" stroke-width=".8"/>'+SD(64,66,12,18,.3)+SD(36,44,9,7,.45,'#fff')
 +'<path d="M50 29 V93" stroke="#6a3e0a" stroke-width="1.4"/><path d="M50 29 V93" stroke="#fff6c0" stroke-opacity=".4" stroke-width=".5" transform="translate(1 0)"/>'
 +'<circle cx="36" cy="66" r="4" fill="#fff2b0" opacity=".55"/><circle cx="64" cy="58" r="3" fill="#fff2b0" opacity=".45"/><circle cx="62" cy="78" r="3.4" fill="#fff2b0" opacity=".5"/><circle cx="38" cy="82" r="2.6" fill="#fff2b0" opacity=".4"/>',
bloom:SD(50,95,32,5,.5)
 +'<path d="M22 96 Q30 80 40 76 M78 96 Q70 80 60 76 M50 98 V80" stroke="url(#bark)" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M18 90 Q6 82 8 70 Q20 74 26 86Z M82 90 Q94 82 92 70 Q80 74 74 86Z" fill="url(#leaf)" stroke="#1e4a12" stroke-width=".6"/>'
 +[0,1,2,3,4,5,6].map(k=>{const a=k*Math.PI*2/7-Math.PI/2,x=50+31*Math.cos(a),y=48+31*Math.sin(a),d=(a*180/Math.PI+90).toFixed(1);return `<path d="M50 48 Q${(50+20*Math.cos(a-.5)).toFixed(1)} ${(48+20*Math.sin(a-.5)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} Q${(50+20*Math.cos(a+.5)).toFixed(1)} ${(48+20*Math.sin(a+.5)).toFixed(1)} 50 48Z" fill="url(#petal)" stroke="#3a0618" stroke-width=".8"/>`;}).join('')
 +'<circle cx="50" cy="48" r="16" fill="#1a0408"/><circle cx="50" cy="48" r="16" fill="none" stroke="#6a1a30" stroke-width="2"/>'
 +[0,1,2,3,4,5,6,7,8,9].map(k=>{const a=k*Math.PI/5;return `<path d="M${(50+15*Math.cos(a)).toFixed(1)} ${(48+15*Math.sin(a)).toFixed(1)} L${(50+9*Math.cos(a+.15)).toFixed(1)} ${(48+9*Math.sin(a+.15)).toFixed(1)} L${(50+15*Math.cos(a+.3)).toFixed(1)} ${(48+15*Math.sin(a+.3)).toFixed(1)}Z" fill="#f4ecc8"/>`;}).join('')
 +'<circle cx="50" cy="48" r="5" fill="#c8ff6a" filter="url(#glow)" opacity=".8"/>'
 +'<circle cx="18" cy="30" r="2" fill="#c8ff6a" filter="url(#glow)"/><circle cx="84" cy="24" r="1.6" fill="#c8ff6a" filter="url(#glow)"/><circle cx="88" cy="50" r="1.3" fill="#c8ff6a" filter="url(#glow)"/><circle cx="12" cy="56" r="1.4" fill="#c8ff6a" filter="url(#glow)"/>',
viper:SD(50,95,36,5,.5)
 +'<ellipse cx="50" cy="86" rx="36" ry="10" fill="url(#fur)"/><ellipse cx="50" cy="76" rx="27" ry="9" fill="url(#fur)"/>'+SD(62,84,12,5,.35)+SD(38,74,8,3,.3,'#fff')
 +'<path d="M50 84 Q20 84 24 76 M50 74 Q76 74 72 68" stroke="#b8ff6a" stroke-opacity=".35" stroke-width="1.2" fill="none"/>'
 +'<path d="M42 74 Q40 60 46 52 L54 52 Q60 60 58 74Z" fill="url(#fur)"/>'
 +'<path d="M50 12 Q78 16 76 40 Q70 58 56 60 L44 60 Q30 58 24 40 Q22 16 50 12Z" fill="url(#fur)"/>'+SD(64,38,8,14,.35)
 +'<path d="M50 16 Q70 20 70 38 Q66 52 56 55 M50 16 Q30 20 30 38 Q34 52 44 55" stroke="url(#venom)" stroke-width="2.2" fill="none" opacity=".85"/><path d="M36 30 l3 3 M64 30 l-3 3 M34 40 l3 2 M66 40 l-3 2" stroke="#c8ff6a" stroke-width="1.6" stroke-linecap="round"/>'
 +'<path d="M50 24 Q62 26 62 38 Q60 50 50 56 Q40 50 38 38 Q38 26 50 24Z" fill="#241038"/>'
 +'<path d="M41 36 Q45 32 48 37 Q45 39 41 36Z M59 36 Q55 32 52 37 Q55 39 59 36Z" fill="#c8ff6a" filter="url(#glow)"/><ellipse cx="45" cy="36" rx=".6" ry="1.6" fill="#0a1a00"/><ellipse cx="55" cy="36" rx=".6" ry="1.6" fill="#0a1a00"/>'
 +'<path d="M46 47 Q45 53 47 55 Q47.6 51 48 48Z M54 47 Q55 53 53 55 Q52.4 51 52 48Z" fill="url(#bone)"/><path d="M50 55 V62 M50 62 l-2 3 M50 62 l2 3" stroke="#ff3a5a" stroke-width="1" fill="none" stroke-linecap="round"/>',
treant:SD(50,96,36,5,.5)
 +'<path d="M26 100 Q24 90 12 92 M74 100 Q76 90 88 92 M36 100 Q34 94 26 98 M64 100 Q66 94 74 98" stroke="url(#bark)" stroke-width="5" fill="none" stroke-linecap="round"/>'
 +'<path d="M30 52 Q14 44 8 24 M70 52 Q86 44 92 24 M12 34 Q6 30 4 22 M88 34 Q94 30 96 22" stroke="url(#bark)" stroke-width="6" fill="none" stroke-linecap="round"/>'
 +'<circle cx="26" cy="23" r="14" fill="url(#leaf)"/><circle cx="74" cy="23" r="14" fill="url(#leaf)"/><circle cx="50" cy="19" r="17" fill="url(#leaf)"/><circle cx="12" cy="24" r="9" fill="url(#leaf)"/><circle cx="88" cy="24" r="9" fill="url(#leaf)"/>'+SD(50,22,16,6,.3)
 +'<path d="M26 100 Q30 72 28 46 Q30 24 50 22 Q70 24 72 46 Q70 72 74 100Z" fill="url(#bark)"/>'+SD(62,64,8,24,.35)
 +'<path d="M36 30 Q34 56 38 96 M46 28 Q44 60 46 98 M56 28 Q58 60 55 98 M64 32 Q66 56 62 96" stroke="#24160a" stroke-opacity=".55" stroke-width="1.1" fill="none"/>'
 +'<ellipse cx="40.5" cy="48" rx="6" ry="4.6" fill="#120a04"/><ellipse cx="59.5" cy="48" rx="6" ry="4.6" fill="#120a04"/><ellipse cx="40.5" cy="48.4" rx="2.4" ry="1.8" fill="#d8ff6a" filter="url(#glow)"/><ellipse cx="59.5" cy="48.4" rx="2.4" ry="1.8" fill="#d8ff6a" filter="url(#glow)"/>'
 +'<path d="M34 42 Q40 39 46 43 M54 43 Q60 39 66 42" stroke="#24160a" stroke-width="1.6" fill="none"/>'
 +'<path d="M40 66 Q50 60 60 66 Q58 80 50 82 Q42 80 40 66Z" fill="#120a04"/><path d="M43 66 l2 4 l2 -3Z M53 65 l2 4 l2 -4Z" fill="#c8b890"/>'
 +'<ellipse cx="33" cy="62" rx="4" ry="6" fill="url(#leaf)" opacity=".75"/><ellipse cx="66" cy="78" rx="5" ry="4" fill="url(#leaf)" opacity=".7"/><ellipse cx="48" cy="90" rx="6" ry="3" fill="url(#leaf)" opacity=".6"/>',
lich:'<path d="M86 100 L86 22" stroke="#24304a" stroke-width="2.6"/><path d="M85.4 100 L85.4 22" stroke="#8aa8c8" stroke-opacity=".5" stroke-width=".6"/><circle cx="86" cy="16" r="9" fill="#9fdcff" opacity=".45" filter="url(#soft)"/><circle cx="86" cy="16" r="5.4" fill="url(#wisp)" filter="url(#glow)"/><path d="M80 22 L86 6 L92 22" stroke="url(#ice)" stroke-width="1.4" fill="none"/>'
 +'<path d="M50 38 L26 6 L42 30 L30 4 L47 28 L50 0 L53 28 L70 4 L58 30 L74 6Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".5" opacity=".95"/>'
 +'<path d="M4 100 Q6 66 30 58 L70 58 Q94 66 96 100Z" fill="url(#clB)"/>'+SD(70,82,12,14,.45)+SD(28,72,8,5,.25,'#9fdcff')
 +'<path d="M22 62 L32 52 L40 64Z M78 62 L68 52 L60 64Z" fill="url(#ice)" stroke="#eaf8ff" stroke-width=".5"/><path d="M40 64 L50 84 L60 64" stroke="url(#gold)" stroke-width="1.6" fill="none"/><path d="M50 82 L53 86.6 L50 92 L47 86.6Z" fill="url(#g1)" stroke="#fff" stroke-width=".4"/>'
 +'<path d="M34 40 Q33 18 50 16 Q67 18 66 40 Q66 50 61 55 L60 64 Q55 68 50 68 Q45 68 40 64 L39 55 Q34 50 34 40Z" fill="url(#bone)"/>'+SD(60,44,5,12,.35)+SD(44,26,6,3,.3,'#fff')
 +'<path d="M37 42 Q38 35 45 36 Q47 41 44 46 Q38 47 37 42Z M63 42 Q62 35 55 36 Q53 41 56 46 Q62 47 63 42Z" fill="#081624"/><ellipse cx="42" cy="41.6" rx="1.8" ry="1.4" fill="#9ff0ff" filter="url(#glow)"/><ellipse cx="58" cy="41.6" rx="1.8" ry="1.4" fill="#9ff0ff" filter="url(#glow)"/>'
 +'<path d="M50 47 L47.6 53 L52.4 53Z" fill="#081624"/><path d="M42 58 H58 M43 58 V63 M46 58 V64.5 M50 58 V65 M54 58 V64.5 M57 58 V63" stroke="#4a3a1e" stroke-width=".7"/>'
 +'<path d="M33 25 L35 12 L40 20 L44 8 L50 18 L56 8 L60 20 L65 12 L67 25 Q50 20 33 25Z" fill="url(#ice)" stroke="#1e4a70" stroke-width=".6"/><circle cx="50" cy="21" r="1.8" fill="#bfeaff" filter="url(#glow)"/>'
};
const spr=k=>`<g filter="url(#vol)">${SPR[k]}</g>`;
const RENDERED={golem:'art/golem.webp',wyrm:'art/wyrm.webp'};
const sprURL=k=>RENDERED[k]||art('s'+k,spr(k));
const COIN='<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="url(#gold)" stroke="#6a3e0a" stroke-width="1.1"/><circle cx="10" cy="10" r="6" fill="none" stroke="#fff2b8" stroke-opacity=".6" stroke-width=".8"/><path d="M10 6.2 L12.6 10 L10 13.8 L7.4 10Z" fill="#fff2b8" opacity=".85"/></svg>';
const SHARD='<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1L17 7L10 19L3 7Z" fill="#5fe0c8" stroke="#0e5a4c" stroke-width="1"/><path d="M3 7h14L10 19Z" fill="#000" opacity=".18"/><path d="M10 1L7 7l3 12M10 1l3 6-3 12" stroke="#e6fffa" stroke-opacity=".6" stroke-width=".7" fill="none"/></svg>';
const star=on=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.5 4.6 17.5l1.2-6L1.3 7.3l6.1-.7z" fill="${on?'url(#gold)':'#3b1d2a'}" stroke="${on?'#6a3e0a':'#4a2636'}" stroke-width=".8"/></svg>`;
const LOCK='<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="18" width="18" height="14" rx="3" fill="url(#metal)"/><path d="M14.5 18v-4a5.5 5.5 0 0 1 11 0v4" stroke="#a6b0c0" stroke-width="2.6" fill="none"/><circle cx="20" cy="24.5" r="1.8" fill="#2e3542"/></svg>';
const $=id=>document.getElementById(id);
const boardEl=$('board'),wrapEl=$('wrap'),foesEl=$('foes'),teamEl=$('team'),infoEl=$('info'),mainEl=$('main');
let SPEED=1;
const sleep=ms=>new Promise(r=>setTimeout(r,ms*SPEED));
const rnd=n=>Math.random()*n|0;
let S=null,gemEl=[],cell=50,sel=-1,st=null,tStart=0,screen='',wasReady=[0,0,0,0,0];
$('embers').innerHTML=Array.from({length:12},(_,k)=>`<span class="ember" style="left:${(k*8.3+3)%100}%;animation-delay:${(k*.53)%6}s;animation-duration:${5+k%4}s"></span>`).join('');

const NH=HEROES.length;
const validTeam=(t,s)=>Array.isArray(t)&&t.length===5&&new Set(t).size===5&&t.every(i=>Number.isInteger(i)&&i>=0&&i<NH&&s.heroes[i]&&s.heroes[i].own);
function freshSave(){return {v:2,sl:2,gold:0,shards:0,heroes:HEROES.map((_,i)=>({lv:1,ev:0,own:i<5?1:0})),stages:STAGES.map(()=>({c:0,s:0})),team:[0,1,2,3,4],tower:{best:0,ms:0,runs:0,auto:1},chest:{dry:0},ch:0,t:0,seen:0};}
/* v:2 with stage layout 2 is the only format this site has ever written: anything else is not one of our saves. */
function normaliseSave(s){
  try{
    if(!s||typeof s!=='object'||s.v!==2||s.sl!==2||!Array.isArray(s.heroes)||!Array.isArray(s.stages))return null;
    const o=JSON.parse(JSON.stringify(s));
    o.heroes=HEROES.map((_,i)=>{const h=o.heroes[i];return h&&typeof h.lv==='number'?{lv:Math.max(1,Math.min(20,h.lv|0)),ev:h.ev?1:0,own:i<5||h.own?1:0}:{lv:1,ev:0,own:i<5?1:0};});
    const norm=x=>x&&typeof x.c==='number'?{c:Math.max(0,x.c|0),s:Math.max(0,Math.min(3,x.s|0))}:{c:0,s:0};
    o.stages=STAGES.map((_,i)=>norm(o.stages[i]));
    if(!validTeam(o.team,o))o.team=[0,1,2,3,4];
    o.tower=Object.assign({best:0,ms:0,runs:0,auto:1},o.tower&&typeof o.tower==='object'?o.tower:{});
    o.gold=Math.max(0,+o.gold||0);o.shards=Math.max(0,+o.shards||0);o.t=+o.t||0;o.seen=o.seen?1:0;
    o.ch=Math.max(0,Math.min(CHAPTERS.length-1,o.ch|0));
    o.chest=Object.assign({dry:0},o.chest&&typeof o.chest==='object'?o.chest:{});
    return o;
  }catch(_){return null;}
}
let save=freshSave();
function loadLocal(){try{const s=normaliseSave(JSON.parse(localStorage.getItem(KEY)));if(s)save=s;}catch(_){}}
function persist(){
  save.t=Date.now();
  try{localStorage.setItem(KEY,JSON.stringify(save));}catch(_){}
}

const lvMult=i=>(1+.08*(save.heroes[i].lv-1))*(save.heroes[i].ev?1.3:1);
const heroAtk=i=>Math.round(HEROES[i].atk*lvMult(i));
const heroHp=i=>Math.round(HEROES[i].hp*lvMult(i));
const maxLv=i=>save.heroes[i].ev?20:10;
const upCost=lv=>Math.round(25*lv**1.3);
const own=i=>!!(save.heroes[i]&&save.heroes[i].own);
function planAll(){
  const lv=save.heroes.map(h=>h.lv),gains=HEROES.map(()=>0);let gold=save.gold,spent=0,n=0;
  for(const pool of [save.team,HEROES.map((_,i)=>i)]){
    for(;;){
      let b=-1;
      for(const i of pool){if(!own(i)||lv[i]>=maxLv(i))continue;if(b<0||lv[i]<lv[b]||(lv[i]===lv[b]&&upCost(lv[i])<upCost(lv[b])))b=i;}
      if(b<0)break;
      const c=upCost(lv[b]);if(c>gold)break;
      gold-=c;spent+=c;lv[b]++;gains[b]++;n++;
    }
  }
  return {lv,gains,spent,n};
}
function planOne(i){let lv=save.heroes[i].lv,g=save.gold,c=0,n=0;while(lv<maxLv(i)&&upCost(lv)<=g){g-=upCost(lv);c+=upCost(lv);lv++;n++;}return {n,c,lv};}
const unlocked=i=>i===0||save.stages[i-1].c>0||save.stages[i].c>0;
const chUnlocked=c=>unlocked(CHAPTERS[c].a);
const towerOpen=()=>save.stages[CHAPTERS[0].b-1].c>0;
const spDesc=(i,ev)=>HEROES[i].d(HEROES[i].px[ev?1:0]);
const chOf=i=>STAGES[i].ch|0;
const stageGold=i=>{const C=CHAPTERS[chOf(i)];return C.g0+C.gk*(i-C.a);};
const stageShards=i=>STAGES[i].fs||(STAGES[i].boss?3:1);
const foeTxt=k=>`${FOES[k].n} (${NAME[FOES[k].e]}${FOES[k].tr?', '+FOES[k].tr:''})`;
function updCur(){$('goldv').innerHTML=COIN+save.gold;$('shardv').innerHTML=SHARD+save.shards;$('goldv').setAttribute('aria-label',save.gold+' gold, tap for where to earn more');$('shardv').setAttribute('aria-label',save.shards+' shards, tap for where to earn more');}

function show(s){
  const prev=screen;screen=s;
  $('home').hidden=s==='battle';$('app').hidden=s!=='battle';
  if(s==='battle'){scrollTo(0,0);return;}
  document.querySelectorAll('#nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===s)));
  updCur();
  if(s==='map')renderMap(prev==='map');
  else if(s==='heroes'){renderHeroes();if(prev!=='heroes')mainEl.scrollTop=0;}
  else{renderTower();if(prev!=='tower')mainEl.scrollTop=0;}
}
function renderMap(keep){
  const prevTop=mainEl.scrollTop;
  if(!chUnlocked(save.ch))save.ch=0;
  const C=CHAPTERS[save.ch],fr=C.frost,jg=C.jungle,idx=[];for(let i=C.a;i<C.b;i++)idx.push(i);
  const top=72,steps=idx.map((i,k)=>k?(STAGES[i].boss||STAGES[i].mini?178:120):0),span=steps.reduce((a,b)=>a+b,0),H=top*2+span;
  const ys=[];idx.forEach((i,k)=>ys.push(k?ys[k-1]-steps[k]:H-top));
  const y=k=>ys[k];
  const next=idx.find(i=>unlocked(i)&&save.stages[i].c===0)??-1;
  const done=save.stages[C.b-1].c>0;
  const lastDone=idx.reduce((m,i,k)=>save.stages[i].c?k:m,-1);
  const pts=idx.map((i,k)=>`${STAGES[i].x},${y(k)}`);
  mainEl.innerHTML=`<div class="chtabs">${CHAPTERS.map((c,k)=>{const ok=chUnlocked(k);return `<button data-ch="${k}" aria-pressed="${k===save.ch}"${ok?'':' disabled'}><small>Chapter ${k+1}</small><b>${c.n}</b>${ok?'':`<small>Beat ${k?CHAPTERS[k-1].n:''} first</small>`}</button>`;}).join('')}</div>
<div class="chap"><div><h2${fr?' style="color:#bfe8ff"':jg?' style="color:#c8f58a"':''}>${C.n}</h2><p>${done?'Chapter cleared. Replay stages for gold and shards.':`Chapter ${save.ch+1} · ${C.goal}`}</p></div><button class="btn alt" id="help">How to play</button></div>
<div id="mapwrap" class="panel${fr?' frost':jg?' jungle':''}" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${fr?'#2a3a5a':jg?'#2a4a2a':'#4a2636'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${lastDone>=0?`<polyline points="${pts.slice(0,lastDone+2).join(' ')}" fill="none" stroke="${fr?'#9fdcff':jg?'#8ad13a':'#e6ae42'}" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`:''}</svg>
${idx.map((i,k)=>{const s=STAGES[i],sv=save.stages[i],lk=!unlocked(i),last=s.w[s.w.length-1],ico=s.boss||s.mini?last[last.length-1]:s.w[0][0];const icon=lk?LOCK:`<img src="${sprURL(ico)}" alt=""${FOES[ico].is?` style="width:${FOES[ico].is*100}%;height:${FOES[ico].is*100}%"`:''}>`;
return `<button class="node${s.boss||s.mini?' boss':''}${lk?' lock':''}${sv.c?' done':''}${i===next?' next':''}" data-i="${i}" style="left:${s.x}%;top:${y(k)}px" aria-label="Stage ${k+1}, ${s.n}${lk?', locked':`, ${sv.s} stars`}"${lk?' aria-disabled="true"':''}>${i===next?'<span class="halo"></span>':''}<span class="disc">${icon}</span><span class="lbl">${k+1}. ${s.n}</span><span class="stars">${[0,1,2].map(q=>star(q<sv.s)).join('')}</span></button>`;}).join('')}</div>`;
  if(keep){mainEl.scrollTop=prevTop;return;}
  const tgt=mainEl.querySelector('.node.next')||mainEl.querySelector('.node');
  if(tgt)requestAnimationFrame(()=>{mainEl.scrollTop=Math.max(0,tgt.offsetTop+mainEl.querySelector('#mapwrap').offsetTop-mainEl.clientHeight/2);});
}

/* ---------- roles, team summary, recruit advice ---------- */
const ROLE={strike:'Damage',wave:'Damage',night:'Damage',reap:'Damage',heal:'Healer',seal:'Control',shatter:'Control',rally:'Support',aegis:'Support'};
const RCOL={Damage:'#ff9a6a',Healer:'#7dffaa',Control:'#9fdcff',Support:'#ffd86b'};
const role=i=>ROLE[HEROES[i].k];
const beatBy=e=>[0,1,2,3,4].find(a=>adv(a,e)>1);
function elemChart(){
  const g=(e,x,y)=>`<image href="${GEMURL[e]}" x="${x-27}" y="${y-27}" width="54" height="54"/><text class="nmx" x="${x}" y="${y+38}" text-anchor="middle">${NAME[e]}</text>`;
  const ar=(x1,y1,x2,y2,lx,ly)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffcf6b" stroke-width="2.5" marker-end="url(#ah)"/><text x="${lx}" y="${ly}" text-anchor="middle">×1.5</text>`;
  return `<svg class="ech" viewBox="0 0 300 308" role="img" aria-label="Fire beats Nature, Nature beats Water, Water beats Fire. Light and Dark beat each other.">
<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="#ffcf6b"/></marker></defs>
${g(0,150,34)}${g(2,250,176)}${g(1,50,176)}
${ar(178,58,232,138,222,88)}${ar(214,184,88,184,150,174)}${ar(66,138,120,58,76,88)}
${g(3,70,262)}${g(4,230,262)}
<line x1="104" y1="262" x2="196" y2="262" stroke="#ffcf6b" stroke-width="2.5" marker-start="url(#ah)" marker-end="url(#ah)"/><text x="150" y="252" text-anchor="middle">×1.5 both ways</text>
</svg><p>An arrow means that color hits the next one <b>×1.5</b>. Against the arrow it only hits <b>×0.75</b>.</p><p class="note">Heroes attack with gems of their own color, so a Nature hero is strong against Water enemies. The small gem badge on each enemy shows the color that beats it.</p>`;
}
const roleTag=i=>`<span class="role" style="color:${RCOL[role(i)]}">${role(i)}</span>`;
const avgAdv=(i,els)=>els.reduce((s,e)=>s+adv(HEROES[i].e,e),0)/els.length;
const avgHurt=(i,els)=>els.reduce((s,e)=>s+adv(e,HEROES[i].e),0)/els.length;
const names=a=>a.length<3?a.join(' and '):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function teamSummary(team,keys){
  const roles={},cov=[0,0,0,0,0],tips=[];
  team.forEach(i=>{roles[role(i)]=(roles[role(i)]||0)+1;cov[HEROES[i].e]++;});
  const full=team.length===5,els=keys.flatMap(k=>FOES[k].boss?[k,k,k]:[k]).map(k=>FOES[k].e);
  if(full){
    const strong=team.filter(i=>avgAdv(i,els)>=1.15),weak=team.filter(i=>avgAdv(i,els)<=.9);
    if(strong.length)tips.push(['good',`Strong here: ${names(strong.map(i=>HEROES[i].n))}`]);
    else{const best=[0,1,2,3,4].filter(a=>els.reduce((s,e)=>s+adv(a,e),0)/els.length>=1.15);if(best.length)tips.push(['warn',`Nobody has the advantage here. ${names(best.map(e=>NAME[e]))} heroes would hit harder.`]);}
    if(weak.length)tips.push(['warn',`Weak here: ${names(weak.map(i=>HEROES[i].n))}`]);
    if(!roles.Healer)tips.push(['warn','No healer. Only Light gems will restore health.']);
    const idle=[0,1,2,3,4].filter(e=>!cov[e]);
    if(idle.length)tips.push(['warn',`${names(idle.map(e=>NAME[e]))} gems won't attack: no hero of that color.`]);
  }
  return `<div class="tcov">${[0,1,2,3,4].map(e=>`<span class="${cov[e]?'':'off'}" aria-label="${cov[e]} ${NAME[e]}"><i style="background:${COL[e]}"></i>${cov[e]}</span>`).join('')}<span class="troles">${['Damage','Healer','Control','Support'].filter(r=>roles[r]).map(r=>`${roles[r]} ${r}`).join(' · ')||'Pick 5 heroes'}</span></div>${tips.slice(0,3).map(([c,t])=>`<p class="${c}">${t}</p>`).join('')}`;
}
function goalFoes(){
  for(let c=0;c<CHAPTERS.length;c++){
    const C=CHAPTERS[c];if(!chUnlocked(c))break;
    if(save.stages.slice(C.a,C.b).some(x=>!x.c))return {name:C.n,keys:STAGES.slice(C.a,C.b).flatMap(s=>s.w.flat().flatMap(f=>FOES[f].boss?[f,f,f]:[f]))};
  }
  return {name:'the Endless Tower',keys:[...TPOOL,'wyrm','wyrm','lich','lich']};
}
function advise(){
  const cand=HEROES.map((_,i)=>i).filter(i=>!own(i));if(!cand.length)return null;
  const g=goalFoes(),els=g.keys.map(k=>FOES[k].e),have=new Set(HEROES.map((_,i)=>i).filter(own).map(role));
  const sc=i=>(HEROES[i].atk+HEROES[i].hp*.12)*avgAdv(i,els)/avgHurt(i,els)*(have.has(role(i))?1:1.35);
  const i=cand.sort((a,b)=>sc(b)-sc(a))[0],H=HEROES[i],r=[];
  if(avgAdv(i,els)>=1.1){const beat=[...new Set(els)].filter(e=>adv(H.e,e)>1).map(e=>NAME[e]);r.push(`strong against the ${names(beat)} enemies in ${g.name}`);}
  if(!have.has(role(i)))r.push(`your first ${role(i)} hero`);
  if(!r.length)r.push(`the best overall fit for ${g.name}`);
  return {i,why:`<b>${H.n}</b>: ${r.join(', and ')}. ${H.sp}: ${spDesc(i,0)}.`};
}

/* ---------- pre-battle card with team picker ---------- */
let pickT=[],pickCfg=null;
function cfgFoes(cfg){return cfg.mode==='tower'?towerFoes(cfg.floor):STAGES[cfg.stage].w.flat();}
function suggest(keys){
  const els=keys.map(k=>FOES[k].e),avg=f=>els.reduce((s,e)=>s+f(e),0)/els.length;
  const base=i=>heroAtk(i)*avg(e=>adv(HEROES[i].e,e))/avg(e=>adv(e,HEROES[i].e))+heroHp(i)*.12;
  const left=HEROES.map((_,i)=>i).filter(own),out=[],used=[0,0,0,0,0];
  while(out.length<5&&left.length){
    let b=0;const sc=i=>base(i)*(used[HEROES[i].e]?.7:1);
    for(let k=1;k<left.length;k++)if(sc(left[k])>sc(left[b]))b=k;
    const i=left.splice(b,1)[0];out.push(i);used[HEROES[i].e]++;
  }
  return out;
}
function pickHTML(){
  const ids=HEROES.map((_,i)=>i).filter(own);
  return `<div class="pick"><div class="pickh"><b>Choose 5 heroes</b><span class="cnt" id="pcnt"></span><button class="mini" id="psug" type="button">Suggest</button></div><div class="pgrid">${ids.map(i=>`<button class="ph" data-h="${i}" type="button" aria-pressed="false" aria-label="${HEROES[i].n}, ${NAME[HEROES[i].e]}, ${role(i)}">${heroSVG(i,save.heroes[i].ev)}<i style="background:${COL[HEROES[i].e]}"></i><span class="no"></span>${HEROES[i].n}</button>`).join('')}</div><div class="tsum" id="tsum"></div>${ids.length<NH?'<p class="note" style="margin-top:6px">Recruit more heroes with shards on the Heroes screen.</p>':''}</div>`;
}
function updPick(){
  document.querySelectorAll('.ph').forEach(b=>{const i=+b.dataset.h,k=pickT.indexOf(i);b.classList.toggle('on',k>=0);b.setAttribute('aria-pressed',String(k>=0));b.querySelector('.no').textContent=k>=0?k+1:'';});
  const c=$('pcnt');if(c)c.textContent=`${pickT.length}/5`;
  const f=$('fight');if(f)f.disabled=pickT.length!==5;
  const t=$('tsum');if(t&&pickCfg)t.innerHTML=teamSummary(pickT,cfgFoes(pickCfg));
}
function preCard(cfg){
  pickCfg=cfg;
  pickT=save.team.filter(own).slice(0,5);
  for(let i=0;pickT.length<5&&i<NH;i++)if(own(i)&&!pickT.includes(i))pickT.push(i);
  const foes=[...new Set(cfgFoes(cfg))];
  let head;
  if(cfg.mode==='stage'){
    const i=cfg.stage,s=STAGES[i],C=CHAPTERS[s.ch|0],sv=save.stages[i],first=sv.c===0;
    head=`<h2>${s.n}</h2><p>${C.n} · Stage ${i-C.a+1} · ${s.w.length} waves</p>
<div class="preview">${foes.map(k=>`<img src="${sprURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>${foes.map(foeTxt).join(', ')}</p>
<div class="rw"><span>${COIN}${stageGold(i)*(first?2:1)}</span>${first?`<span>${SHARD}${stageShards(i)}</span>`:''}</div>
<p class="note">${first?'First clear pays double gold and shards.':'Replays pay gold and sometimes a shard.'} Finish with 60% health for 3 stars.</p>
<div class="stars" style="gap:4px">${[0,1,2].map(k=>star(k<sv.s)).join('')}</div>`;
  }else{
    head=`<h2>Endless Tower</h2><p>Starting at floor ${cfg.floor}. Your team stays the same for the whole climb.</p>
<div class="preview">${foes.map(k=>`<img src="${sprURL(k)}" alt="${FOES[k].n}">`).join('')}</div>
<p>Floor ${cfg.floor}: ${foes.map(foeTxt).join(', ')}</p>`;
  }
  card(head+pickHTML()+`<button class="btn" id="fight">${cfg.mode==='tower'?'Enter the tower':'Fight'}</button><button class="btn alt" id="close">Back</button>`);
  updPick();
  $('fight').onclick=()=>{
    if(pickT.length!==5)return;
    save.team=pickT.slice();persist();hideOv();
    if(cfg.mode==='tower')startTower(cfg.floor);else startBattle(stageCfg(cfg.stage));
  };
  $('close').onclick=hideOv;
}
$('card').addEventListener('click',e=>{
  const b=e.target.closest('.ph');
  if(b){const i=+b.dataset.h,k=pickT.indexOf(i);if(k>=0)pickT.splice(k,1);else if(pickT.length<5)pickT.push(i);updPick();return;}
  if(e.target.closest('#psug')&&pickCfg){pickT=suggest(cfgFoes(pickCfg));updPick();}
});

/* ---------- heroes screen ---------- */
function allBtn(){
  const p=planAll();
  if(p.n)return `<div class="allbox panel"><button class="btn" id="upall">Level up all · +${p.n} level${p.n>1?'s':''} · ${COIN}${p.spent}</button><div class="need">Spreads your gold over your team first, then your other heroes, lowest level first. Evolutions stay manual.</div></div>`;
  const left=save.heroes.some((h,i)=>own(i)&&h.lv<maxLv(i));
  return `<div class="allbox panel"><button class="btn" disabled>Level up all</button><div class="need">${left?'Not enough gold for another level yet.':'Every hero is at max level. Evolve them to go further.'}</div></div>`;
}
function renderHeroes(){
  const n=HEROES.filter((_,i)=>own(i)).length,ad=advise();
  let adv1='';
  if(ad){const H=HEROES[ad.i],ok=save.shards>=H.cost;adv1=`<div class="advp panel">${heroSVG(ad.i,0)}<div><h3>RECRUIT ADVICE</h3><p>${ad.why}</p><div class="need">${ok?`You have enough shards: recruit ${H.n} below for ${H.cost}.`:`${H.cost-save.shards} more shards to go. Shards come from first clears, 3-star clears and tower milestones.`}</div></div></div>`;}
  mainEl.innerHTML=`<div class="hhead"><h2>Heroes · ${n} of ${NH}</h2>Level up with gold. At level 10, evolve a hero with ${EVO_SHARDS} shards and ${EVO_GOLD} gold into their Ultimate form: stronger stats, a stronger special and 10 more levels. Recruit new heroes with shards won in battle.</div>${adv1}${allBtn()}`+
  HEROES.map((h,i)=>{
    const sv=save.heroes[i],mx=maxLv(i);
    if(!sv.own){
      const ok=save.shards>=h.cost;
      const rec=ad&&ad.i===i;
      return `<div class="hc panel lockd${rec?' rec':''}">${heroSVG(i,0)}<div><h3>${h.n}${rec?'<span class="recb">RECOMMENDED</span>':'<span class="lk">NOT RECRUITED</span>'}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)}</div><div class="stats"><span>Attack ${h.atk}</span><span>Health ${h.hp}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i,0)}</div><button class="btn" data-rec="${i}"${ok?'':' disabled'}>Recruit · ${SHARD}${h.cost}</button>${ok?'':`<div class="need">Need ${h.cost-save.shards} more shards</div>`}</div></div>`;
    }
    let act='';
    if(sv.lv<mx){const c=upCost(sv.lv),pm=planOne(i);act=`<button class="btn" data-up="${i}"${save.gold<c?' disabled':''}>Level up · ${COIN}${c}</button>${pm.n>=2?`<button class="btn alt mx" data-max="${i}">Max · +${pm.n} levels · ${COIN}${pm.c}</button>`:''}${save.gold<c?`<div class="need">Need ${c-save.gold} more gold</div>`:''}`;}
    else if(!sv.ev){const ok=save.gold>=EVO_GOLD&&save.shards>=EVO_SHARDS;act=`<button class="btn" data-evo="${i}"${ok?'':' disabled'}>Evolve · ${SHARD}${EVO_SHARDS} + ${COIN}${EVO_GOLD}</button>${ok?'':`<div class="need">Need ${[save.shards<EVO_SHARDS?`${EVO_SHARDS-save.shards} more shards`:'',save.gold<EVO_GOLD?`${EVO_GOLD-save.gold} more gold`:''].filter(Boolean).join(' and ')}</div>`}`;}
    else act='<button class="btn" disabled>Max level</button>';
    return `<div class="hc panel${sv.ev?' ev':''}">${heroSVG(i,sv.ev)}<div><h3>${h.n}${sv.ev?'<span class="badge">ULTIMATE</span>':''}</h3><div class="sub">${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span> · ${roleTag(i)} · Level ${sv.lv} of ${mx}${save.team.includes(i)?' · In team':''}</div><div class="stats"><span>Attack ${heroAtk(i)}</span><span>Health ${heroHp(i)}</span></div><div class="spd"><b>${h.sp}:</b> ${spDesc(i,sv.ev)}${!sv.ev?` (Ultimate: ${spDesc(i,1).replace(/^./,c=>c.toLowerCase())})`:''}</div>${act}</div></div>`;
  }).join('');
}

/* ---------- tower ---------- */
const TPOOL=['goblin','imp','wisp','golem','wolf','troll','shard','wraith','thorn','weaver','beetle'];
function prng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const towerM=n=>+(.6*1.085**(n-1)).toFixed(3);
function towerFoes(n){
  const r=prng(n*7919+17),tier=Math.min(TPOOL.length,3+(n/3|0)),pick=()=>TPOOL[r()*tier|0];
  if(n%5===0){const boss=['wyrm','lich','treant'][(n/5-1)%3];return n>=15?[pick(),boss]:[boss];}
  const cnt=Math.min(3,(n<3?1:n<9?2:3)+(n>=3&&r()<.25?1:0));
  return Array.from({length:cnt},pick);
}
function towerCfg(n,hpFrac,ch,carry){return {mode:'tower',floor:n,name:'Endless Tower',waves:[towerFoes(n)],m:towerM(n),bg:2,hpFrac,ch,carry};}
const msGold=n=>60*n,msShards=n=>3+(n/20|0);
function startTower(n){save.tower.runs=(save.tower.runs|0)+1;persist();startBattle(towerCfg(n));}
const TOWERART=`<svg viewBox="0 0 300 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><circle cx="232" cy="30" r="14" fill="#f0e0ff" opacity=".85"/><circle cx="232" cy="30" r="24" fill="#c890ff" opacity=".15"/>${[[40,8],[80,22],[120,12],[200,16],[262,60],[24,52]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1" fill="#fff" opacity=".7"/>`).join('')}<path d="M0 120 L0 96 Q60 80 110 94 L190 94 Q240 82 300 98 L300 120Z" fill="#1a0c22"/><path d="M128 120 L132 40 L126 40 L150 8 L174 40 L168 40 L172 120Z" fill="#0c0612"/><path d="M137 46 L163 46 M136 64 L164 64 M135 82 L165 82 M134 100 L166 100" stroke="#3a2050" stroke-width="1.4"/>${[[150,30],[145,56],[155,74],[147,92],[153,110]].map(([x,y])=>`<rect x="${x-2}" y="${y-3}" width="4" height="6" rx="1" fill="#ffd9a0"/>`).join('')}<path d="M150 8 L150 0" stroke="#c890ff" stroke-width="1.4"/></svg>`;
function renderTower(){
  const t=save.tower;
  if(!towerOpen()){
    mainEl.innerHTML=`<div class="hhead"><h2>Endless Tower</h2>Floors that never end, each one stronger than the last.</div><div class="tw panel"><div class="tart">${TOWERART}</div><h3>Locked</h3><p>Defeat the Ashen Wyrm at the end of Chapter 1 to open the tower.</p></div>`;
    return;
  }
  const cp=t.best>=5?Math.floor(t.best/5)*5+1:0;
  const rows=[];for(let f=Math.max(5,Math.floor(t.ms/5)*5-5);rows.length<6;f+=5)rows.push(f);
  mainEl.innerHTML=`<div class="hhead"><h2>Endless Tower</h2>Each floor is one fight, and every floor is stronger than the last. Health and special charges carry over, with a short rest between floors. Every 5th floor has a boss and pays a reward.</div>
<div class="tw panel"><div class="tart">${TOWERART}</div><p>Best floor</p><div class="tbig">${t.best}</div><p>${t.runs|0} climb${(t.runs|0)===1?'':'s'} so far</p>
<button class="btn" data-f="1">Start at floor 1</button>${cp>1?`<button class="btn alt" data-f="${cp}">Start at checkpoint · floor ${cp}</button>`:''}
<button class="tgl" data-auto type="button" aria-pressed="${t.auto?'true':'false'}"><span><b>Auto-climb</b><br><small>${t.auto?'The next floor starts 3 seconds after each win':'Stop after each floor and choose to climb or leave'}</small></span><i>${t.auto?'On':'Off'}</i></button></div>
<div class="tw panel"><h3>Milestones</h3><p>Every 5 floors: gold each time you reach it, plus shards the first time.</p><div class="mls">${rows.map(f=>`<div class="${f<=t.ms?'got':''}"><b>Floor ${f}</b><span>${COIN}${msGold(f)}${f>t.ms?` ${SHARD}${msShards(f)}`:' · shards claimed'}</span></div>`).join('')}</div></div>`;
}

mainEl.addEventListener('click',e=>{
  const n=e.target.closest('.node');
  if(n){const i=+n.dataset.i;if(unlocked(i))preCard({mode:'stage',stage:i});return;}
  const ct=e.target.closest('[data-ch]');
  if(ct){if(!ct.disabled){save.ch=+ct.dataset.ch;renderMap(false);}return;}
  if(e.target.closest('[data-auto]')){save.tower.auto=save.tower.auto?0:1;persist();renderTower();return;}
  const tf=e.target.closest('[data-f]');
  if(tf){preCard({mode:'tower',floor:+tf.dataset.f});return;}
  if(e.target.closest('#help')){intro();return;}
  if(e.target.closest('#upall')){
    const p=planAll();if(!p.n)return;
    save.gold-=p.spent;p.lv.forEach((l,i)=>save.heroes[i].lv=l);persist();show('heroes');
    card(`<h2>Team upgraded</h2><div class="roster">${HEROES.map((h,i)=>p.gains[i]?`<div>${heroSVG(i,save.heroes[i].ev)}<span><b>${h.n}</b> +${p.gains[i]} level${p.gains[i]>1?'s':''} · now level ${save.heroes[i].lv}</span></div>`:'').join('')}</div><p>Spent ${p.spent} gold. ${save.gold} gold left.</p><button class="btn" id="ok">Nice</button>`);$('ok').onclick=hideOv;
    return;
  }
  const rc=e.target.closest('[data-rec]');
  if(rc&&!rc.disabled){
    const i=+rc.dataset.rec,h=HEROES[i];
    if(!own(i)&&save.shards>=h.cost){
      save.shards-=h.cost;save.heroes[i].own=1;persist();show('heroes');
      card(`<h2>${h.n} joins you</h2><div class="preview"><div style="width:130px;height:130px">${heroSVG(i,0)}</div></div><p>${h.t} · <span style="color:${COL[h.e]}">${NAME[h.e]}</span></p><p>${h.sp}: ${spDesc(i,0)}.</p><p class="note">Pick ${h.n} in your team before your next battle.</p><button class="btn" id="ok">Great</button>`);$('ok').onclick=hideOv;
    }
    return;
  }
  const mx=e.target.closest('[data-max]');
  if(mx&&!mx.disabled){const i=+mx.dataset.max,pm=planOne(i);if(own(i)&&pm.n){save.gold-=pm.c;save.heroes[i].lv=pm.lv;persist();show('heroes');}return;}
  const up=e.target.closest('[data-up]');
  if(up&&!up.disabled){const i=+up.dataset.up,sv=save.heroes[i],c=upCost(sv.lv);if(save.gold>=c&&sv.lv<maxLv(i)){save.gold-=c;sv.lv++;persist();show('heroes');}return;}
  const ev=e.target.closest('[data-evo]');
  if(ev&&!ev.disabled){const i=+ev.dataset.evo,sv=save.heroes[i];if(sv.lv>=10&&!sv.ev&&save.gold>=EVO_GOLD&&save.shards>=EVO_SHARDS){save.gold-=EVO_GOLD;save.shards-=EVO_SHARDS;sv.ev=1;persist();show('heroes');card(`<h2>${HEROES[i].n}</h2><div class="preview"><div style="width:130px;height:130px">${heroSVG(i,1)}</div></div><p>Ultimate form unlocked. ${HEROES[i].sp} now: ${spDesc(i,1)}.</p><button class="btn" id="ok">Great</button>`);$('ok').onclick=hideOv;}}
});
$('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(b.dataset.s);});
function curHint(kind){
  const cleared=STAGES.map((_,i)=>i).filter(i=>save.stages[i].c>0),best=cleared.length?Math.max(...cleared):-1;
  if(kind==='gold'){
    card(`<h2>Gold</h2><p>You have ${COIN}${save.gold}</p><ul><li><b>Win stages.</b> A first clear pays double.</li><li><b>Replay cleared stages.</b> Later stages pay more${best>=0?`: ${STAGES[best].n} pays ${stageGold(best)} gold`:''}.</li><li><b>Endless Tower.</b> Every 5th floor pays 60 gold × the floor number, every time you reach it.</li></ul><p class="note">Spend gold on the Heroes screen: Level up, Max, Level up all, and evolving (${EVO_GOLD} gold).</p><button class="btn" id="ok">Got it</button>`);
  }else{
    const firsts=STAGES.map((_,i)=>i).filter(i=>unlocked(i)&&!save.stages[i].c),stars=cleared.filter(i=>save.stages[i].s<3),t=save.tower,nf=(Math.floor(t.ms/5)+1)*5,wait=[];
    if(firsts.length)wait.push(`<li><b>${firsts.reduce((a,i)=>a+stageShards(i),0)}</b> for the first clear of ${names(firsts.slice(0,3).map(i=>STAGES[i].n))}${firsts.length>3?' and more':''}</li>`);
    if(stars.length)wait.push(`<li><b>${stars.length}</b> for 3 stars on ${names(stars.slice(0,3).map(i=>STAGES[i].n))}${stars.length>3?` and ${stars.length-3} more`:''}</li>`);
    if(towerOpen())wait.push(`<li><b>${msShards(nf)}</b> for reaching tower floor ${nf}</li>`);
    card(`<h2>Shards</h2><p>You have ${SHARD}${save.shards}</p><ul><li><b>First clears</b> of stages: 1 in Chapter 1, 2 in Chapter 2, more for bosses.</li><li><b>3 stars</b> (finish with 60% health or more): +1 the first time.</li><li><b>Treasure chests:</b> every win opens one. It often holds a shard, and you're guaranteed one after 5 wins without.</li><li><b>Endless Tower:</b> every 5th floor, the first time you reach it, plus a chest every time.</li></ul>${wait.length?`<p><b>Waiting for you:</b></p><ul>${wait.join('')}</ul>`:''}<p class="note">Spend shards on the Heroes screen: recruiting heroes and evolving (${EVO_SHARDS} shards).</p><button class="btn" id="ok">Got it</button>`);
  }
  $('ok').onclick=hideOv;
}
$('goldv').addEventListener('click',()=>curHint('gold'));
$('shardv').addEventListener('click',()=>curHint('shards'));

/* ---------- board ---------- */
function adv(a,d){
  if((a===0&&d===2)||(a===2&&d===1)||(a===1&&d===0)||(a===3&&d===4)||(a===4&&d===3))return 1.5;
  if((d===0&&a===2)||(d===2&&a===1)||(d===1&&a===0))return .75;
  return 1;
}
function findMatches(b){
  const cells=new Set(),groups=[],runs=[];
  for(let r=0;r<ROWS;r++){let c=0;while(c<COLS){const t=b[r*COLS+c];let e=c+1;while(e<COLS&&b[r*COLS+e]===t)e++;if(t>=0&&e-c>=3){groups.push(e-c);const rc=[];for(let k=c;k<e;k++){cells.add(r*COLS+k);rc.push(r*COLS+k);}runs.push({c:rc,d:'h'});}c=e;}}
  for(let c=0;c<COLS;c++){let r=0;while(r<ROWS){const t=b[r*COLS+c];let e=r+1;while(e<ROWS&&b[e*COLS+c]===t)e++;if(t>=0&&e-r>=3){groups.push(e-r);const rc=[];for(let k=r;k<e;k++){cells.add(k*COLS+c);rc.push(k*COLS+c);}runs.push({c:rc,d:'v'});}r=e;}}
  return {cells,groups,runs};
}
function hasMove(b,ice){
  const x=b.slice();
  for(let i=0;i<x.length;i++){
    if(ice&&ice[i])continue;
    const r=i/COLS|0,c=i%COLS;
    for(const j of [c<COLS-1?i+1:-1,r<ROWS-1?i+COLS:-1,r<ROWS-1&&c<COLS-1?i+COLS+1:-1,r<ROWS-1&&c>0?i+COLS-1:-1]){
      if(j<0||(ice&&ice[j]))continue;
      [x[i],x[j]]=[x[j],x[i]];const ok=findMatches(x).cells.size>0;[x[i],x[j]]=[x[j],x[i]];
      if(ok)return true;
    }
  }
  return false;
}
function newBoard(){
  let b;
  do{
    b=[];
    for(let i=0;i<ROWS*COLS;i++){
      const r=i/COLS|0,c=i%COLS;let t;
      do{t=rnd(5);}while((c>=2&&b[i-1]===t&&b[i-2]===t)||(r>=2&&b[i-COLS]===t&&b[i-2*COLS]===t));
      b.push(t);
    }
  }while(!hasMove(b));
  return b;
}
const pos=i=>`translate(${(i%COLS)*cell}px,${(i/COLS|0)*cell}px)`;
function placeRC(d,r,c){d.style.transform=`translate(${c*cell}px,${r*cell}px)`;}
function place(d,i){if(d)placeRC(d,i/COLS|0,i%COLS);}
function mkGem(t,r,c){const d=document.createElement('div');d.className='gem';d.innerHTML=gemSVG(t);placeRC(d,r,c);boardEl.appendChild(d);return d;}
function size(){
  if(screen!=='battle')return;
  const w=Math.min(wrapEl.clientWidth-10,464);
  cell=Math.max(30,Math.floor(w/COLS));
  const stg=$('stage'),setB=()=>{boardEl.style.width=cell*COLS+'px';boardEl.style.height=cell*ROWS+'px';};
  setB();
  let free=stg.clientHeight;
  if(free<200&&cell>48){cell=Math.max(48,cell-Math.ceil((200-free)/ROWS));setB();free=stg.clientHeight;}
  if(free<140&&cell>30){cell=Math.max(30,cell-Math.ceil((140-free)/ROWS));setB();free=stg.clientHeight;}
  const room=free-78;
  stg.style.setProperty('--bs',Math.round(Math.max(90,Math.min(196,room/.82)))+'px');
  stg.style.setProperty('--fs',Math.round(Math.max(52,Math.min(92,room-6)))+'px');
  document.documentElement.style.setProperty('--cell',cell+'px');
  boardEl.classList.add('nt');gemEl.forEach(place);boardEl.offsetHeight;boardEl.classList.remove('nt');
}
function buildGems(){
  boardEl.innerHTML='';boardEl.classList.add('nt');
  gemEl=S.board.map((t,i)=>{const d=mkGem(t,i/COLS|0,i%COLS);if(S.ice[i])d.classList.add('ice');if(S.vine[i])d.classList.add('vine');if(S.pw[i])d.classList.add('pw'+S.pw[i]);return d;});
  boardEl.offsetHeight;boardEl.classList.remove('nt');
}

/* ---------- backgrounds (tinted once on a canvas, then cached) ---------- */
const BG={0:'art/bg.jpg'},BGP={};let bgImg=null;
function makeBg(k){
  if(BG[k]||BGP[k])return;BGP[k]=1;
  const go=()=>{try{
    const c=document.createElement('canvas');c.width=bgImg.naturalWidth;c.height=bgImg.naturalHeight;
    const x=c.getContext('2d');x.drawImage(bgImg,0,0);
    const d=x.getImageData(0,0,c.width,c.height),p=d.data;
    for(let i=0;i<p.length;i+=4){
      const r=p[i],g=p[i+1],b=p[i+2];
      if(k===1){p[i]=b*.72+g*.12;p[i+1]=g*.85+b*.32;p[i+2]=Math.min(255,r*1.08+g*.15);}
      else if(k===3){p[i]=r*.42+g*.12;p[i+1]=Math.min(255,g*.9+r*.42);p[i+2]=b*.5+g*.1;}
      else{p[i]=r*.6+b*.3;p[i+1]=g*.6;p[i+2]=Math.min(255,b*1.15+r*.35);}
    }
    x.putImageData(d,0,0);
    c.toBlob(bl=>{if(!bl)return;BG[k]=URL.createObjectURL(bl);if(S&&S.bg===k&&screen==='battle')$('bgart').src=BG[k];},'image/jpeg',.86);
  }catch(_){}};
  if(!bgImg){bgImg=new Image();bgImg.src='art/bg.jpg';}
  if(bgImg.complete&&bgImg.naturalWidth)go();else bgImg.addEventListener('load',go,{once:true});
}
function stageLook(){
  const k=S.bg||0;
  $('stage').classList.toggle('frost',k===1);$('stage').classList.toggle('tower',k===2);$('stage').classList.toggle('jungle',k===3);
  if(!BG[k])makeBg(k);
  const u=BG[k]||'art/bg.jpg';if($('bgart').getAttribute('src')!==u)$('bgart').src=u;
}

/* ---------- battle ---------- */
function stageCfg(i){const s=STAGES[i];return {mode:'stage',stage:i,name:s.n,waves:s.w,m:s.m,bg:CHAPTERS[s.ch|0].bg};}
function makeWave(){
  S.foes=S.waves[S.wave].map(k=>{const F=FOES[k],hp=Math.round(F.hp*S.m*1.35);return {k,hp,max:hp,cd:F.cd,atk:Math.round(F.atk*S.m*1.1),pi:0};});
  S.tgt=0;
}
function buildFoes(){
  foesEl.innerHTML=S.foes.map((f,i)=>{const F=FOES[f.k];return `<button aria-label="${F.n}, ${NAME[F.e]}, weak to ${NAME[beatBy(F.e)]}" class="foe${F.boss?' boss':''}${f.hp<=0?' dead':''}" data-i="${i}"><span class="cd"></span><span class="spr"><img src="${sprURL(f.k)}" alt=""><span class="wk"><img src="${GEMURL[beatBy(F.e)]}" alt=""></span></span><span class="nm"><i style="background:${COL[F.e]};color:${COL[F.e]}"></i><span class="nt">${F.n}</span><span class="rage"></span></span><span class="bar"><b></b></span></button>`;}).join('');
  $('wave').textContent=S.mode==='tower'?`Floor ${S.floor}`:`Wave ${S.wave+1} of ${S.waves.length}`;
  $('sname').textContent=S.name;
  updFoes();
}
function updFoes(){
  [...foesEl.children].forEach((el,i)=>{
    const f=S.foes[i],F=FOES[f.k];
    const bb=el.querySelector('.bar b'),tf=`scaleX(${(f.hp/f.max).toFixed(4)})`;if(bb.style.transform!==tf)bb.style.transform=tf;
    const mv=F.pat?F.pat[f.pi%F.pat.length]:'',lbl=mv?MOVE[mv]:'Attacks';
    const cd=el.querySelector('.cd');cd.textContent=f.cd<=1?`${lbl} next turn`:`${lbl} in ${f.cd}`;cd.classList.toggle('now',f.cd<=1);
    el.querySelector('.rage').textContent=f.hp>0&&f.gd>0?'GUARD':F.boss&&f.hp>0&&f.hp<f.max/2?'ENRAGED':'';
    el.classList.toggle('tgt',i===S.tgt&&f.hp>0);
    el.classList.toggle('dead',f.hp<=0);
  });
}
function renderTeam(){
  if(!teamEl.children.length){
    teamEl.innerHTML=S.team.map((h,s)=>{const H=HEROES[h];return `<button class="hero panel" data-i="${s}" aria-label="${H.n}, ${H.sp}"><span class="rdy" aria-hidden="true">READY</span>${heroSVG(h,S.ev[s])}<span class="ch"><b style="background:linear-gradient(90deg,${COL[H.e]},#fff);color:${COL[H.e]}"></b></span></button>`;}).join('');
  }
  let fresh=-1;
  [...teamEl.children].forEach((el,s)=>{
    if(!el.classList.contains('hero'))return;
    const H=HEROES[S.team[s]],r=S.ch[s]>=100;
    el.querySelector('.ch b').style.width=S.ch[s]+'%';
    el.classList.toggle('ready',r);
    el.setAttribute('aria-label',`${H.n}, ${H.sp}${r?', ready, tap to use':''}`);
    if(r&&!wasReady[s])fresh=s;
    wasReady[s]=r?1:0;
  });
  if(fresh>=0)skillReady(fresh);
}
let spMsg=0;
function infoLine(...parts){const sp=document.createElement('span');sp.append(...parts);infoEl.append(sp);}
function readyMsg(s){
  const H=HEROES[S.team[s]];
  infoEl.innerHTML='';const b=document.createElement('b');b.textContent=`${H.sp} is ready!`;infoLine(b,` Tap ${H.n} to use it.`);infoEl.classList.add('hot');
}
function skillReady(s){
  const H=HEROES[S.team[s]];
  readyMsg(s);
  try{navigator.vibrate&&navigator.vibrate([25,40,25]);}catch(_){}
  if(!save.tipSkill){
    const old=$('coach');if(old)old.remove();
    const c=document.createElement('div');c.id='coach';c.textContent=`Tap ${H.n} to unleash ${H.sp}`;
    c.style.left='50%';teamEl.appendChild(c);
    const hr=teamEl.children[s].getBoundingClientRect(),br=c.getBoundingClientRect();c.style.setProperty('--ax',(hr.left+hr.width/2-br.left)+'px');
  }
}
function updHp(){
  $('hpbar').firstElementChild.style.transform=`scaleX(${(S.hp/S.maxHp).toFixed(4)})`;
  $('hptxt').textContent=`${S.hp} / ${S.maxHp}`;
}
let lastBuffs='';
function updBuffs(){const b=S.buf,p=[],fv=S.fever;p.push(fv.t>0?`<span class="fv on"><em>FEVER ${fv.t}</em></span>`:`<span class="fv"><b style="transform:scaleX(${fv.m/100})"></b><em>FEVER</em></span>`);$('wrap').classList.toggle('fever',fv.t>0);if(b.aegis>0)p.push(`<span class="ag">AEGIS ${b.aegis}</span>`);if(S.poison.t>0)p.push(`<span class="ps">POISON ${S.poison.t}</span>`);if(b.rally>0)p.push(`<span class="rl">WARCRY ${b.rally}</span>`);const h=p.join('');if(h!==lastBuffs){lastBuffs=h;$('buffs').innerHTML=h;}}
const rallyM=()=>S.buf.rally>0?S.buf.rm:1;
const feverM=()=>S.fever.t>0?1.5:1;
const TIER={surge:4,bonus:6,shock:8},FEV_PER=8;
async function comboRewards(combo,move){
  const cb=$('combo'),got=[];
  if(combo>=TIER.surge){for(let s=0;s<5;s++)S.ch[s]=Math.min(100,S.ch[s]+12);got.push('Surge');renderTeam();}
  if(combo>=TIER.shock&&S.foes.some(f=>f.hp>0)){
    got.push('Shockwave');banner('Shockwave!','#ffe9b0');
    const d=Math.round(S.atk.reduce((a,b)=>a+b,0)*.6*(1+.15*(combo-TIER.shock))*rallyM()*feverM());
    S.foes.forEach((f,i)=>{if(f.hp>0)float(foesEl.children[i],wound(f,d),'#fff','SHOCKWAVE');});
    updFoes();await sleep(450);
  }
  if(move&&combo>=TIER.bonus){S.bonus=1;got.push('Bonus move');}
  if(got.length){cb.textContent=`×${combo} · ${got.join(' · ')}`;cb.classList.add('on');setTimeout(()=>cb.classList.remove('on'),1100);}
  if(move&&S.fever.t<=0&&combo>1){
    S.fever.m=Math.min(100,S.fever.m+(combo-1)*FEV_PER);
    if(S.fever.m>=100){S.fever.m=0;S.fever.t=2;S.fever.fresh=1;banner('FEVER!','#ffb347');$('wrap').classList.add('fever');}
  }
  updBuffs();
}
function float(parent,text,color,sub){
  const d=document.createElement('div');d.className='fl';d.style.color=color;d.textContent=text;
  if(sub){const s=document.createElement('small');s.textContent=sub;d.appendChild(s);}
  parent.appendChild(d);setTimeout(()=>d.remove(),950);
}
function banner(text,color){const b=$('banner');b.textContent=text;b.style.color=color;b.classList.remove('go');b.offsetWidth;b.classList.add('go');}
function target(){
  if(S.foes[S.tgt]&&S.foes[S.tgt].hp>0)return S.tgt;
  const i=S.foes.findIndex(f=>f.hp>0);S.tgt=i;return i;
}
function wound(f,dmg){
  if(f.gd>0)dmg=Math.round(dmg*.5);
  f.hp=Math.max(0,f.hp-dmg);
  return dmg;
}
function hit(i,dmg,e){
  const f=S.foes[i];if(!f||f.hp<=0)return;
  dmg=wound(f,dmg);
  const a=adv(e,FOES[f.k].e);
  float(foesEl.children[i],dmg,COL[e],a>1?'STRONG':a<1?'WEAK':'');
  updFoes();
}
function heal(n){S.hp=Math.min(S.maxHp,S.hp+n);float(document.querySelector('.hpwrap'),'+'+n,'#7dffaa');updHp();}
function hurt(a){
  const sh=S.buf.aegis>0;if(sh)a=Math.round(a*(1-S.buf.ap));
  S.hp=Math.max(0,S.hp-a);updHp();
  float(document.querySelector('.hpwrap'),'-'+a,'#ff6a7a',sh?'AEGIS':'');
  const app=$('app'),hu=$('hurt');app.classList.remove('shake');app.offsetWidth;app.classList.add('shake');
  hu.classList.add('on');setTimeout(()=>hu.classList.remove('on'),60);
}
function freeze(n,who){
  const pool=[];for(let i=0;i<S.board.length;i++)if(!S.ice[i])pool.push(i);
  for(let k=pool.length-1;k>0;k--){const j=rnd(k+1);[pool[k],pool[j]]=[pool[j],pool[k]];}
  const got=pool.slice(0,n);
  got.forEach(i=>{S.ice[i]=2;if(gemEl[i])gemEl[i].classList.add('ice');});
  infoEl.classList.remove('hot');infoEl.textContent=`${who} froze ${got.length} gems for 2 turns!`;S.frzMsg=1;
}
function tangle(n,who){
  const pool=[];for(let i=0;i<S.board.length;i++)if(!S.ice[i]&&!S.vine[i])pool.push(i);
  for(let k=pool.length-1;k>0;k--){const j=rnd(k+1);[pool[k],pool[j]]=[pool[j],pool[k]];}
  const got=pool.slice(0,n);got.forEach(i=>{S.vine[i]=1;if(gemEl[i])gemEl[i].classList.add('vine');});
  infoEl.classList.remove('hot');infoEl.textContent=`${who} rooted ${got.length} gems! Match next to them to break free.`;S.frzMsg=1;
}
function poison(d,who){S.poison={d:Math.max(S.poison.d&&S.poison.t>0?S.poison.d:0,d),t:3};updBuffs();infoEl.classList.remove('hot');infoEl.textContent=`${who} poisoned your team for 3 turns. Thorn's Regrowth cures it.`;S.frzMsg=1;}
function thaw(){for(let i=0;i<S.ice.length;i++)if(S.ice[i]>0){S.ice[i]--;if(!S.ice[i]&&gemEl[i])gemEl[i].classList.remove('ice');}}
function setPw(el,t){if(!el)return;el.classList.remove('pw1','pw2','pw3');if(t)el.classList.add('pw'+t);}
function beam(i,t){
  const r=i/COLS|0,c=i%COLS,b=document.createElement('div');
  if(t===1){b.className='beam';b.style.width=cell*COLS+'px';b.style.height=cell+'px';b.style.setProperty('--t',`translate(0px,${r*cell}px)`);}
  else{b.className='beam v';b.style.width=cell+'px';b.style.height=cell*ROWS+'px';b.style.setProperty('--t',`translate(${c*cell}px,0px)`);}
  boardEl.appendChild(b);setTimeout(()=>b.remove(),420);
}
async function resolve(init,hint){
  const counts=[0,0,0,0,0];let combo=0,pows=0;const cb=$('combo');
  const TC=[...new Set(S.team.map(h=>HEROES[h].e))];
  for(let first=1;;first=0){
    let cells,runs=[];
    if(first&&init&&init.size)cells=new Set(init);
    else{const m=findMatches(S.board);if(!m.cells.size)break;combo+=m.groups.length;cells=m.cells;runs=m.runs;}
    const make=new Map();
    for(const r of runs){
      if(r.c.length<4)continue;
      const free=r.c.filter(i=>!S.pw[i]&&!make.has(i));if(!free.length)continue;
      const at=(first&&hint?free.find(i=>hint.includes(i)):undefined)??free[free.length>>1];
      make.set(at,r.c.length>=5?3:(r.d==='h'?1:2));
    }
    const fired=new Set(),half=new Set(),q=[...cells].filter(i=>S.pw[i]);
    while(q.length){
      const i=q.pop();if(fired.has(i))continue;fired.add(i);pows++;
      const t=S.pw[i],add=[];
      if(t===1){const r=i/COLS|0;for(let c=0;c<COLS;c++)add.push(r*COLS+c);beam(i,1);}
      else if(t===2){const c=i%COLS;for(let r=0;r<ROWS;r++)add.push(r*COLS+c);beam(i,2);}
      else S.board.forEach((x,k)=>{if(x===S.board[i])add.push(k);});
      for(const k of add)if(!cells.has(k)){cells.add(k);half.add(k);if(S.pw[k])q.push(k);}
      for(const k of add)if(gemEl[k])gemEl[k].classList.add('flash');
    }
    for(const i of make.keys())cells.delete(i);
    if(combo>1){cb.textContent=`Combo ×${combo}`;cb.classList.add('on');}
    for(const [i,t] of make){counts[S.board[i]]++;S.pw[i]=t;S.ice[i]=0;const g=gemEl[i];g.classList.remove('ice');setPw(g,t);g.classList.remove('flash');g.offsetWidth;g.classList.add('flash');}
    if(make.size&&!S.pwTip){S.pwTip=1;infoEl.classList.remove('hot');infoEl.textContent=[...make.values()].includes(3)?'Prism made! Match it to clear every gem of its color.':'Line gem made! Match it to clear its whole line.';spMsg=1;}
    for(const i of cells){
      counts[S.board[i]]+=half.has(i)?.5:1;gemEl[i].classList.add('pop');
      const b=document.createElement('div');b.className='burst';b.style.setProperty('--p',pos(i));b.style.color=COL[S.board[i]];boardEl.appendChild(b);setTimeout(()=>b.remove(),450);
    }
    await sleep(230);
    const snap=[];for(const i of cells){const r=i/COLS|0,c=i%COLS;for(const j of [c>0?i-1:-1,c<COLS-1?i+1:-1,r>0?i-COLS:-1,r<ROWS-1?i+COLS:-1])if(j>=0&&S.vine[j]&&!cells.has(j)&&!snap.includes(j))snap.push(j);}
    for(const j of snap){S.vine[j]=0;if(gemEl[j]){gemEl[j].classList.remove('vine');const bb=document.createElement('div');bb.className='burst';bb.style.setProperty('--p',pos(j));bb.style.color='#8ad13a';boardEl.appendChild(bb);setTimeout(()=>bb.remove(),450);}}
    for(const i of cells){gemEl[i].remove();gemEl[i]=null;S.board[i]=-1;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;}
    const spawn=[];
    for(let c=0;c<COLS;c++){
      let w=ROWS-1;
      for(let r=ROWS-1;r>=0;r--){
        const i=r*COLS+c;
        if(S.board[i]>=0){
          if(w!==r){const j=w*COLS+c;S.board[j]=S.board[i];gemEl[j]=gemEl[i];S.ice[j]=S.ice[i];S.pw[j]=S.pw[i];S.vine[j]=S.vine[i];S.board[i]=-1;gemEl[i]=null;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;place(gemEl[j],j);}
          w--;
        }
      }
      let k=0;
      for(let r=w;r>=0;r--){const i=r*COLS+c,t=S.fever.t>0&&Math.random()<.45?TC[rnd(TC.length)]:rnd(5);S.board[i]=t;S.ice[i]=0;S.pw[i]=0;S.vine[i]=0;gemEl[i]=mkGem(t,-1-k,c);spawn.push(i);k++;}
    }
    boardEl.offsetHeight;
    spawn.forEach(i=>place(gemEl[i],i));
    await sleep(270);
  }
  setTimeout(()=>cb.classList.remove('on'),500);
  return {counts,combo};
}
async function attack(counts,combo){
  const mult=Math.min(2.5,1+.1*(Math.max(1,combo)-1))*rallyM()*feverM();
  if(counts[3])heal(Math.round(S.maxHp*.015*counts[3]));
  for(let s=0;s<5;s++){
    const H=HEROES[S.team[s]],n=counts[H.e];if(!n)continue;
    S.ch[s]=Math.min(100,Math.round(S.ch[s]+n*6));
    const t=target();if(t<0)continue;
    const el=teamEl.children[s];el.classList.add('atk');
    hit(t,Math.round(S.atk[s]*n*.45*mult*adv(H.e,FOES[S.foes[t].k].e)),H.e);
    await sleep(240);el.classList.remove('atk');
  }
  renderTeam();
}
async function enemyTurn(){
  S.foes.forEach(f=>{if(f.gd>0)f.gd--;});
  for(let i=0;i<S.foes.length;i++){
    const f=S.foes[i];if(f.hp<=0)continue;
    const F=FOES[f.k];
    f.cd--;
    if(f.cd>0)continue;
    const enr=F.boss&&f.hp<f.max/2,mv=F.pat?F.pat[f.pi%F.pat.length]:'';
    let a=f.atk;if(enr)a=Math.round(a*1.3);
    if(F.pat)f.pi++;
    f.cd=F.cd;updFoes();
    const el=foesEl.children[i];el.classList.add('atk');await sleep(220);el.classList.remove('atk');
    if(mv==='freeze'){banner(MOVE[mv],'#bfe8ff');hurt(Math.round(a*.4));freeze(enr?7:5,F.n);}
    else if(mv==='roots'){banner(MOVE[mv],'#8ad13a');hurt(Math.round(a*.4));tangle(enr?8:6,F.n);}
    else if(mv==='spores'){banner(MOVE[mv],'#c8ff6a');hurt(Math.round(a*.5));poison(Math.round(a*(enr?.4:.3)),F.n);}
    else if(mv==='drain'){banner(MOVE[mv],'#c890ff');hurt(a);const h=Math.min(f.max-f.hp,Math.round(a*.6));if(h>0){f.hp+=h;float(el,'+'+h,'#7dffaa','DRAIN');updFoes();}}
    else if(mv==='guard'){banner(MOVE[mv],'#bfe8ff');f.gd=2;infoEl.classList.remove('hot');infoEl.textContent=`${F.n} raised an Ice Guard: it takes half damage for 2 turns.`;S.frzMsg=1;updFoes();}
    else if(mv==='venom'){banner(MOVE[mv],'#c8ff6a');hurt(Math.round(a*1.3));poison(Math.round(a*.4),F.n);}
    else{
      if(mv==='nova'){banner(MOVE[mv],'#9fdcff');a=Math.round(a*(enr?1.9:1.6));}
      if(mv==='quake'||mv==='erupt'||mv==='cleave'){banner(MOVE[mv],mv==='erupt'?'#ff8a4a':mv==='cleave'?'#bfe8ff':'#d8b070');a=Math.round(a*(enr?1.9:1.6));}
      if(mv==='smash'||mv==='hex')banner(MOVE[mv],COL[F.e]);
      hurt(a);
      if(F.frz)freeze(F.frz,F.n);
      if(F.tangle)tangle(F.tangle,F.n);
      if(F.poison)poison(Math.round(a*F.poison),F.n);
    }
    if(F.mend){S.foes.forEach((o,j)=>{if(j!==i&&o.hp>0&&o.hp<o.max){const h=Math.min(o.max-o.hp,Math.round(o.max*F.mend));o.hp+=h;float(foesEl.children[j],'+'+h,'#7dffaa','MEND');}});updFoes();}
    await sleep(380);
    if(S.hp<=0)return;
  }
  S.foes.forEach((f,i)=>{const F=FOES[f.k];if(f.hp>0&&F.regen&&f.hp<f.max){const n=Math.min(f.max-f.hp,Math.round(f.max*F.regen));f.hp+=n;float(foesEl.children[i],'+'+n,'#7dffaa','REGEN');}});
  if(S.poison.t>0){await sleep(200);hurt(S.poison.d);S.poison.t--;if(S.hp<=0)return;}
  if(S.buf.aegis>0)S.buf.aegis--;
  updFoes();updBuffs();
}
const timerEl=$('timer'),timerB=timerEl.firstElementChild;
let tInt=0;
function startTimer(){tStart=performance.now();clearInterval(tInt);tick();tInt=setInterval(tick,100);}
function stopTimer(){clearInterval(tInt);tInt=0;}
function tick(){
  const left=TURN_MS-(performance.now()-tStart);
  timerB.style.transform=`scaleX(${Math.max(0,left/TURN_MS).toFixed(4)})`;
  if(timerEl.classList.contains('low')!==(left<3000))timerEl.classList.toggle('low',left<3000);
  if(left<=0&&S.phase==='player'){stopTimer();timeUp();}
}
async function timeUp(){
  if(S.phase!=='player')return;
  S.phase='resolve';clearSel();
  infoEl.textContent="Time's up!";S.frzMsg=0;
  await afterPlayer();
}
async function afterPlayer(){
  thaw();
  if(S.buf.rally>0)S.buf.rally--;
  if(S.fever.t>0){if(S.fever.fresh)S.fever.fresh=0;else S.fever.t--;}
  updBuffs();
  if(S.frzMsg||spMsg){S.frzMsg=0;spMsg=0;infoEl.classList.remove('hot');infoEl.textContent='Swipe gems to match 3 or more';}
  updFoes();renderTeam();
  if(S.foes.every(f=>f.hp<=0)){S.bonus=0;await nextWave();if(S.phase==='over')return;return playerTurn();}
  if(S.bonus){S.bonus=0;banner('Bonus move!','#ffe29a');infoEl.classList.remove('hot');infoEl.textContent='Bonus move: enemies skip this turn';spMsg=1;await sleep(700);return playerTurn();}
  await sleep(250);
  await enemyTurn();
  if(S.hp<=0)return defeat();
  playerTurn();
}
async function shuffle(){
  infoEl.textContent='No moves left, shuffling';
  S.board=newBoard();S.ice.fill(0);S.pw.fill(0);S.vine.fill(0);
  gemEl.forEach(d=>d&&d.classList.add('pop'));await sleep(250);
  buildGems();await sleep(200);
}
async function playerTurn(){
  if(!hasMove(S.board,S.ice.map((x,i)=>x||S.vine[i])))await shuffle();
  if(redraw){redraw=false;clearSel();buildGems();}
  S.phase='player';
  updFoes();renderTeam();updHp();updBuffs();
  const rdy=S.ch.findIndex(c=>c>=100);
  if(/Time|shuffling|Frozen gems| is ready!/.test(infoEl.textContent)){infoEl.classList.remove('hot');infoEl.textContent='Swipe gems to match 3 or more';}
  if(rdy>=0&&!spMsg&&!S.frzMsg&&!infoEl.classList.contains('hot'))readyMsg(rdy);
  if(document.hidden||!$('ov').hidden)return;
  startTimer();
}
async function nextWave(){
  await sleep(450);
  S.wave++;
  if(S.wave>=S.waves.length)return victory();
  makeWave();buildFoes();ambience();
  const boss=S.foes.find(f=>FOES[f.k].boss);
  banner(boss?`Boss: ${FOES[boss.k].n}`:`Wave ${S.wave+1}`,'#ffcf6b');
  await sleep(1200);
}
async function trySwap(a,b){
  if(S.phase!=='player')return;
  if(S.ice[a]||S.ice[b]||S.vine[a]||S.vine[b]){
    const v=S.vine[a]||S.vine[b];
    clearSel();const g=gemEl[S.ice[a]||S.vine[a]?a:b];if(g){g.classList.remove('nope');g.offsetWidth;g.classList.add('nope');}
    infoEl.classList.remove('hot');infoEl.textContent=v?"Rooted gems can't move. Make a match next to them to break the roots.":"Frozen gems can't move, but still shatter in a match.";
    return;
  }
  clearSel();S.phase='swap';
  swapCells(a,b);await sleep(200);
  if(!findMatches(S.board).cells.size){swapCells(a,b);await sleep(200);S.phase='player';return;}
  stopTimer();S.phase='resolve';S.turns++;
  const r=await resolve(null,[a,b]);
  S.best=Math.max(S.best,r.combo);
  await attack(r.counts,r.combo);
  await comboRewards(r.combo,true);
  await afterPlayer();
}
function swapCells(a,b){
  for(const g of [gemEl[a],gemEl[b]])if(g){g.classList.add('mv');clearTimeout(g._mv);g._mv=setTimeout(()=>g.classList.remove('mv'),260);}
  [S.board[a],S.board[b]]=[S.board[b],S.board[a]];
  [gemEl[a],gemEl[b]]=[gemEl[b],gemEl[a]];
  [S.pw[a],S.pw[b]]=[S.pw[b],S.pw[a]];
  [S.ice[a],S.ice[b]]=[S.ice[b],S.ice[a]];[S.vine[a],S.vine[b]]=[S.vine[b],S.vine[a]];
  place(gemEl[a],a);place(gemEl[b],b);
}
async function special(s){
  if(S.phase!=='player'||S.ch[s]<100)return;
  stopTimer();clearSel();S.phase='special';S.ch[s]=0;renderTeam();
  infoEl.classList.remove('hot');{const c=$('coach');if(c)c.remove();}if(!save.tipSkill){save.tipSkill=1;persist();}
  {const H0=HEROES[S.team[s]];infoEl.textContent=`${H0.n} used ${H0.sp}!`;spMsg=1;}
  const H=HEROES[S.team[s]],el=teamEl.children[s],p=H.px[S.ev[s]?1:0],A=S.atk[s]*rallyM()*feverM();
  banner(H.sp,COL[H.e]);el.classList.add('atk');await sleep(650);el.classList.remove('atk');
  switch(H.k){
    case 'strike':{const t=target();if(t>=0)hit(t,Math.round(A*p*adv(H.e,FOES[S.foes[t].k].e)),H.e);break;}
    case 'wave':S.foes.forEach((f,i)=>{if(f.hp>0)hit(i,Math.round(A*p*adv(H.e,FOES[f.k].e)),H.e);});break;
    case 'heal':heal(Math.round(S.maxHp*p));if(S.poison.t>0){S.poison.t=0;updBuffs();infoEl.textContent='Regrowth cured the poison!';}break;
    case 'seal':S.foes.forEach(f=>{if(f.hp>0)f.cd+=p;});updFoes();break;
    case 'rally':S.buf.rally=2;S.buf.rm=p;updBuffs();infoEl.textContent=`Team damage ×${p} for your next 2 moves`;break;
    case 'aegis':S.buf.aegis=2;S.buf.ap=p;updBuffs();infoEl.textContent=`Aegis blocks ${Math.round(p*100)}% of enemy damage for 2 turns`;break;
    case 'reap':{
      let w=-1;S.foes.forEach((f,i)=>{if(f.hp>0&&(w<0||f.hp<S.foes[w].hp))w=i;});
      if(w>=0){const f=S.foes[w],x=f.hp<f.max*.3?2:1;hit(w,Math.round(A*p*x*adv(H.e,FOES[f.k].e)),H.e);}
      break;
    }
    case 'night':{
      const pool=S.board.map((t,i)=>t===4?-1:i).filter(i=>i>=0).sort(()=>Math.random()-.5).slice(0,p);
      pool.forEach(i=>{S.board[i]=4;gemEl[i].innerHTML=gemSVG(4);gemEl[i].classList.add('flash');});
      await sleep(500);
      const r=await resolve();S.best=Math.max(S.best,r.combo);
      await attack(r.counts,r.combo);await comboRewards(r.combo,false);
      break;
    }
    case 'shatter':{
      const cnt=[0,0,0,0,0];S.board.forEach(t=>cnt[t]++);
      const top=[0,1,2,3,4].sort((a,b)=>cnt[b]-cnt[a]).slice(0,p),cells=new Set();
      S.board.forEach((t,i)=>{if(top.includes(t))cells.add(i);});
      cells.forEach(i=>gemEl[i].classList.add('flash'));
      await sleep(450);
      const r=await resolve(cells);S.best=Math.max(S.best,r.combo);
      await attack(r.counts,r.combo);await comboRewards(r.combo,false);
      break;
    }
  }
  await sleep(500);
  if(S.foes.every(f=>f.hp<=0)){await nextWave();if(S.phase==='over')return;}
  playerTurn();
}
function clearSel(){if(sel>=0&&gemEl[sel])gemEl[sel].classList.remove('sel');sel=-1;}
function setSel(i){clearSel();sel=i;gemEl[i].classList.add('sel');}
function cellAt(e){
  const r=boardEl.getBoundingClientRect();
  const c=Math.floor((e.clientX-r.left-5)/cell),w=Math.floor((e.clientY-r.top-5)/cell);
  return c<0||c>=COLS||w<0||w>=ROWS?-1:w*COLS+c;
}
const adj=(a,b)=>a!==b&&Math.abs((a/COLS|0)-(b/COLS|0))<=1&&Math.abs(a%COLS-b%COLS)<=1;
boardEl.addEventListener('pointerdown',e=>{
  if(!S||S.phase!=='player')return;
  const i=cellAt(e);if(i<0)return;
  st={i,x:e.clientX,y:e.clientY};
  try{boardEl.setPointerCapture(e.pointerId);}catch(_){}
});
boardEl.addEventListener('pointermove',e=>{
  if(!st)return;
  const dx=e.clientX-st.x,dy=e.clientY-st.y,ax=Math.abs(dx),ay=Math.abs(dy);
  if(Math.hypot(dx,dy)<cell*.4)return;
  const a=st.i,r=a/COLS|0,c=a%COLS;
  let sc=0,sr=0;
  if(ax>ay*2)sc=Math.sign(dx);else if(ay>ax*2)sr=Math.sign(dy);else{sc=Math.sign(dx);sr=Math.sign(dy);}
  const nr=r+sr,nc=c+sc,j=nr>=0&&nr<ROWS&&nc>=0&&nc<COLS?nr*COLS+nc:-1;
  st=null;if(j>=0)trySwap(a,j);
});
boardEl.addEventListener('pointerup',()=>{
  if(!st)return;const i=st.i;st=null;
  if(sel>=0&&adj(sel,i)){const a=sel;clearSel();trySwap(a,i);}
  else if(sel===i)clearSel();else setSel(i);
});
boardEl.addEventListener('pointercancel',()=>{st=null;});
foesEl.addEventListener('click',e=>{
  const b=e.target.closest('.foe');if(!b||!S)return;
  const i=+b.dataset.i;if(S.foes[i].hp<=0)return;
  S.tgt=i;updFoes();
  const F=FOES[S.foes[i].k],w=beatBy(F.e),r=[0,1,2,3,4].filter(a=>adv(a,F.e)<1);
  infoEl.classList.remove('hot');infoEl.innerHTML='';
  const x=document.createElement('b');x.textContent=`${F.n} (${NAME[F.e]}):`;
  infoLine(x,` ${NAME[w]} gems hit ×1.5${r.length?`, ${NAME[r[0]]} only ×0.75`:''}.`);spMsg=1;
});
$('elh').addEventListener('click',()=>{
  if(!S)return;if(S.phase==='player')stopTimer();
  card(`<h2>Elements</h2>${elemChart()}<button class="btn" id="ok">Back to battle</button>`);
  $('ok').onclick=closeAndResume;
});
teamEl.addEventListener('click',e=>{
  const b=e.target.closest('.hero');if(!b||!S)return;
  const s=+b.dataset.i,H=HEROES[S.team[s]];
  if(S.ch[s]>=100&&S.phase==='player'){special(s);return;}
  infoEl.innerHTML='';
  const x=document.createElement('b');x.textContent=`${H.n}, ${H.t}`;
  infoLine(x,` · ${NAME[H.e]} · ${H.sp}: ${H.d(H.px[S.ev[s]?1:0])} (${S.ch[s]}%)`);
});
let climbT=0,climbGo=null;
$('retreat').addEventListener('click',()=>{
  if(!S)return;
  const tw=S.mode==='tower';
  if(tw&&climbGo){
    clearTimeout(climbT);climbT=0;const go=climbGo,nx=S.floor+1;
    card(`<h2>Paused</h2><p>Floor ${S.floor} cleared.</p><button class="btn" id="stay">Climb to floor ${nx}</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`);
    $('stay').onclick=go;
    $('leave').onclick=()=>{climbGo=null;$('clr').hidden=true;hideOv();show('tower');};
    return;
  }
  if(S.phase!=='player')return;
  stopTimer();
  if(tw){
    card(`<h2>Paused</h2><p>Floor ${S.floor} · Health ${Math.round(S.hp/S.maxHp*100)}%</p><button class="btn" id="stay">Resume</button><button class="btn alt" id="leave">Leave the tower</button><p class="note">Your best floor and milestone rewards are kept.</p>`);
    $('stay').onclick=closeAndResume;
    $('leave').onclick=()=>{S.phase='over';hideOv();show('tower');};
    return;
  }
  card(`<h2>Retreat?</h2><p>You'll leave this battle and earn no rewards.</p><button class="btn" id="stay">Keep fighting</button><button class="btn alt" id="leave">Retreat</button>`);
  $('stay').onclick=closeAndResume;
  $('leave').onclick=()=>{S.phase='over';hideOv();show('map');};
});
let redraw=false;
function repaint(){
  if(!S||screen!=='battle')return;
  if(S.phase==='player'||S.phase==='idle'||S.phase==='over'){
    clearSel();buildGems();
    [...foesEl.querySelectorAll('img'),...teamEl.querySelectorAll('img')].forEach(i=>{const u=i.src;i.src='';i.src=u;});
    redraw=false;
  }else redraw=true;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestAnimationFrame(repaint);});
addEventListener('pageshow',e=>{if(e.persisted)requestAnimationFrame(repaint);});
document.addEventListener('visibilitychange',()=>{
  if(!S||S.phase!=='player'||screen!=='battle'||!$('ov').hidden)return;
  if(document.hidden)stopTimer();else startTimer();
});
addEventListener('resize',()=>size());
function card(html){$('card').innerHTML=html;$('ov').hidden=false;$('ov').scrollTop=0;const b=$('card').querySelector('button');if(b)b.focus({preventScroll:true});}
function hideOv(){$('ov').hidden=true;}
function closeAndResume(){hideOv();if(S.phase==='player')startTimer();}
const CHEST_SVG='<svg viewBox="0 0 46 40" aria-hidden="true"><path d="M4 18 H42 V36 Q42 38 40 38 H6 Q4 38 4 36Z" fill="#8a4a1c" stroke="#3a1a06" stroke-width="1.4"/><path d="M4 18 Q4 4 23 4 Q42 4 42 18Z" fill="#b0642a" stroke="#3a1a06" stroke-width="1.4"/><path d="M4 18 H42 M13 5 V38 M33 5 V38" stroke="#ffcf6b" stroke-width="2.4"/><rect x="19" y="15" width="8" height="9" rx="1.5" fill="#ffcf6b" stroke="#6a3e0a"/><path d="M9 10 Q14 7 18 8" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none"/></svg>';
/* Treasure chest: usually bonus gold, sometimes shards. Bad-luck protection: a shard is guaranteed after 5 wins without one. */
function rollChest(stars,goldBase){
  const c=save.chest;
  const p=.2+.05*Math.max(0,stars-1);let sh=0,gold=0,lucky=false;
  if(c.dry>=5||Math.random()<p){lucky=c.dry>=5;sh=Math.random()<.12?2:1;c.dry=0;}
  else{c.dry++;gold=Math.round(goldBase*(.2+Math.random()*.3));}
  return {sh,gold,lucky};
}
const chestHTML=ch=>`<div class="chest">${CHEST_SVG}<div>${ch.sh?`${SHARD}+${ch.sh} shard${ch.sh>1?'s':''}`:`${COIN}+${ch.gold}`}<small>Treasure chest${ch.lucky?' · lucky streak':''}</small></div></div>`;
function reward(stars){
  const i=S.stage,sv=save.stages[i],first=sv.c===0;
  let gold=stageGold(i)*(first?2:1),shards=0;
  if(first)shards+=stageShards(i);
  if(stars===3&&sv.s<3)shards++;
  const chest=rollChest(stars,stageGold(i));
  sv.c++;sv.s=Math.max(sv.s,stars);
  save.gold+=gold+chest.gold;save.shards+=shards+chest.sh;persist();
  return {gold,shards,first,chest};
}
function victory(){
  S.phase='over';stopTimer();
  if(S.mode==='tower')return towerWin();
  const pct=S.hp/S.maxHp,stars=pct>=.6?3:pct>=.3?2:1,r=reward(stars),i=S.stage,s=STAGES[i],c=s.ch|0;
  let extra='';
  if(r.first&&s.boss)extra=c+1<CHAPTERS.length?`<p><b style="color:#bfe8ff">Chapter ${c+2} unlocked: ${CHAPTERS[c+1].n}.</b>${c===0?' The Endless Tower is open too.':''}</p>`:'<p>Chapter cleared! Replay any stage for more gold and shards.</p>';
  else if(r.first&&i+1<CHAPTERS[c].b)extra=`<p>Next stage unlocked: ${STAGES[i+1].n}</p>`;
  card(`<h2>Victory</h2><div class="bigstars">${[0,1,2].map(k=>star(k<stars)).join('')}</div>
<div class="rw"><span>${COIN}+${r.gold}</span>${r.shards?`<span>${SHARD}+${r.shards}</span>`:''}</div>
${r.first?'<p>First clear bonus</p>':''}${chestHTML(r.chest)}${extra}<p class="note">Moves ${S.turns} · Best combo ×${S.best} · Health left ${Math.round(pct*100)}%</p>
<button class="btn" id="cont">Continue</button><button class="btn alt" id="again">Fight again</button>`);
  $('cont').onclick=()=>{hideOv();if(r.first&&s.boss&&c+1<CHAPTERS.length)save.ch=c+1;show('map');};
  $('again').onclick=()=>{hideOv();startBattle(stageCfg(i));};
}
function towerWin(){
  const n=S.floor,t=save.tower,ms=n%5===0;let gold=0,shards=0,rec=false;
  if(n>t.best){t.best=n;rec=true;}
  let chest=null;
  if(ms){gold=msGold(n);if(n>t.ms){shards=msShards(n);t.ms=n;}chest=rollChest(3,msGold(n)/2);}
  save.gold+=gold+(chest?chest.gold:0);save.shards+=shards+(chest?chest.sh:0);persist();
  const hpFrac=Math.min(1,S.hp/S.maxHp+.25),ch=S.ch.slice(),nx=n+1,nm=Math.ceil(nx/5)*5,carry={board:S.board.slice(),pw:S.pw.slice(),fever:{m:S.fever.m,t:S.fever.t}};
  const go=()=>{clearTimeout(climbT);climbT=0;climbGo=null;$('clr').hidden=true;hideOv();startBattle(towerCfg(nx,hpFrac,ch,carry));};
  if(t.auto){
    const el=$('clr');
    el.innerHTML=`<h3>Floor ${n} cleared</h3>${rec?'<p style="color:var(--gold);font-weight:800">New best floor!</p>':''}${ms?`<div class="rw"><span>${COIN}+${gold}</span>${shards?`<span>${SHARD}+${shards}</span>`:''}</div>${chestHTML(chest)}`:''}<p>Health ${Math.round(S.hp/S.maxHp*100)}% → ${Math.round(hpFrac*100)}%</p><div class="cbar"><b></b></div><button class="btn" id="cnow" type="button">Climb now ›</button><p class="note">Floor ${nx} starts in 3 seconds. Tap Pause to stop.</p>`;
    $('combo').classList.remove('on');el.hidden=false;climbGo=go;
    $('cnow').onclick=go;
    climbT=setTimeout(go,3000);
    return;
  }
  card(`<h2>Floor ${n} cleared</h2>${rec?'<p><b style="color:var(--gold)">New best floor!</b></p>':`<p>Best floor: ${t.best}</p>`}
${ms?`<div class="rw"><span>${COIN}+${gold}</span>${shards?`<span>${SHARD}+${shards}</span>`:''}</div>${chestHTML(chest)}<p class="note">Milestone reward for floor ${n}.${shards?'':' Shards are paid the first time you reach a milestone.'}</p>`:`<p class="note">Next reward at floor ${nm}: ${msGold(nm)} gold${nm>t.ms?` and ${msShards(nm)} shards`:''}</p>`}
<p>Health ${Math.round(S.hp/S.maxHp*100)}%, back to ${Math.round(hpFrac*100)}% after a short rest. Special charges carry over.</p>
<button class="btn" id="tnext">Climb to floor ${nx}</button><button class="btn alt" id="tleave">Leave the tower</button>`);
  $('tnext').onclick=go;
  $('tleave').onclick=()=>{hideOv();show('tower');};
}
function defeat(){
  S.phase='over';stopTimer();
  if(S.mode==='tower'){
    const n=S.floor,t=save.tower,cp=t.best>=5?Math.floor(t.best/5)*5+1:0;
    card(`<h2>Climb over</h2><p>Your team fell on floor ${n}.</p><p>Best floor: <b>${t.best}</b></p><p class="note">Level up and evolve your heroes, then climb again.${cp>1?` You can restart from the floor ${cp} checkpoint.`:''}</p>
<button class="btn" id="again">Back to the tower</button><button class="btn alt" id="heroes">Go to heroes</button>`);
    $('again').onclick=()=>{hideOv();show('tower');};
    $('heroes').onclick=()=>{hideOv();show('heroes');};
    return;
  }
  const i=S.stage;
  card(`<h2>Defeated</h2><p>Your team fell on wave ${S.wave+1} of ${S.waves.length}.</p><p>Level up your heroes with gold from earlier stages, or try a different team.</p>
<button class="btn" id="again">Try again</button><button class="btn alt" id="heroes">Go to heroes</button>`);
  $('again').onclick=()=>{show('map');preCard({mode:'stage',stage:i});};
  $('heroes').onclick=()=>{hideOv();show('heroes');};
}
function intro(){
  const ids=HEROES.map((_,i)=>i).filter(own);
  card(`<h2>Emberfall</h2><p>The Ashen Wyrm has woken. Climb the Ashen Vale with your heroes.</p>
<ul><li>Swipe a gem onto any neighbor, diagonals included, to make a line of 3 or more.</li><li>Each color powers the heroes of that color. Chains and combos hit harder.</li><li>Light gems also heal your team.</li><li>Tap an enemy to target it. Tap a glowing hero to use their special.</li><li>You have 10 seconds per move.</li><li>Some enemies freeze gems: frozen gems can't move, but still shatter in a match. Rooted gems break free when you match next to them.</li><li>Big combos pay off: ×4 Surge charges every special, ×6 gives a bonus move, ×8 sends a Shockwave.</li><li>Match 4 for a line gem, 5 for a prism. Combos also fill the Fever meter: ×1.5 damage for 2 moves.</li><li>Pick 5 heroes before each battle. Recruit more with shards.</li><li>Win gold and shards, then level up and evolve your heroes.</li></ul>
<div class="roster">${ids.map(i=>`<div>${heroSVG(i,save.heroes[i].ev)}<span><b>${HEROES[i].n}</b>, ${NAME[HEROES[i].e]}. ${HEROES[i].sp}: ${spDesc(i,save.heroes[i].ev)}</span></div>`).join('')}</div>
${elemChart()}
<button class="btn" id="go">${save.seen?'Got it':'Start adventure'}</button>`);
  $('go').onclick=()=>{hideOv();if(!save.seen){save.seen=1;persist();}};
}
function startBattle(cfg){
  const team=save.team.slice(),atk=team.map(heroAtk),max=team.reduce((s,h)=>s+heroHp(h),0);
  S={mode:cfg.mode,stage:cfg.stage??-1,floor:cfg.floor||0,name:cfg.name,waves:cfg.waves,m:cfg.m,bg:cfg.bg||0,team,
     board:newBoard(),ice:Array(ROWS*COLS).fill(0),vine:Array(ROWS*COLS).fill(0),poison:{d:0,t:0},pw:Array(ROWS*COLS).fill(0),fever:{m:0,t:0,fresh:0},bonus:0,wave:0,maxHp:max,hp:max,atk,ev:team.map(h=>save.heroes[h].ev),foes:[],ch:[0,0,0,0,0],tgt:0,turns:0,best:0,phase:'idle',buf:{rally:0,rm:1,aegis:0,ap:0},frzMsg:0};
  if(cfg.hpFrac!=null)S.hp=Math.max(1,Math.round(max*cfg.hpFrac));
  if(cfg.ch)S.ch=cfg.ch.slice();
  const cy=cfg.carry;
  if(cy){S.board=cy.board.slice();S.pw=cy.pw.slice();S.fever={m:cy.fever.m,t:cy.fever.t,fresh:0};}
  makeWave();show('battle');buildAll();infoEl.textContent='Swipe gems to match 3 or more';
  banner(S.mode==='tower'?`Floor ${S.floor}`:S.name,'#ffcf6b');
  const tok=S;setTimeout(()=>{if(S===tok&&S.phase==='idle')playerTurn();},900*SPEED);
}
function ambience(){const st=$('stage');st.classList.remove('amb');st.offsetWidth;st.classList.add('amb');clearTimeout(ambience.t);ambience.t=setTimeout(()=>st.classList.remove('amb'),15000);}
function buildAll(){$('clr').hidden=true;ambience();$('retreat').textContent=S.mode==='tower'?'Pause':'Retreat';teamEl.innerHTML='';wasReady=[0,0,0,0,0];infoEl.classList.remove('hot');stageLook();size();buildGems();buildFoes();renderTeam();updHp();updBuffs();size();}
const keepArt=[];
function warmURL(u){const im=new Image();im.src=u;keepArt.push(im);im.decode&&im.decode().catch(()=>{});}
function warmHero(i){heroSVG(i,0);warmURL(ART.get('h'+i));if(save.heroes[i].ev||save.heroes[i].lv>=10){heroSVG(i,1);warmURL(ART.get('h'+i+'e'));}}
function warm(){
  for(let t=0;t<5;t++)warmURL(`art/gem${t}.webp`);warmURL('art/bg.jpg');
  const C=CHAPTERS[save.ch]||CHAPTERS[0],now=new Set(STAGES.slice(C.a,C.b).flatMap(s=>s.w.flat()));
  now.forEach(k=>warmURL(sprURL(k)));
  HEROES.forEach((_,i)=>{if(own(i))warmHero(i);});
  setTimeout(()=>{
    Object.keys(SPR).forEach(k=>{if(!now.has(k))warmURL(sprURL(k));});
    HEROES.forEach((_,i)=>{if(!own(i)){heroSVG(i,0);warmURL(ART.get('h'+i));}});
    if(towerOpen()){makeBg(1);makeBg(2);}if(chUnlocked(2))makeBg(3);
  },1500);
}
function start(){
  loadLocal();
  warm();
  prepGems();
  show('map');
  if(!save.seen)intro();
}
window.G={TIER,get S(){return S;},get save(){return save;},set save(v){save=v;},setSpeed(v){SPEED=v;},trySwap,special,findMatches,startBattle,stageCfg,towerCfg,startTower,preCard,show,adv,FOES,HEROES,STAGES,persist};
start();
