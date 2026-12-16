// fro-123: GENEROVANÉ build.py — engine náhľadu v8 (docs/ui_mock/realism_trencin/) + adaptér hry src/breal/game.js
;
/* fro-107 — fotografické materiály náhľadu v3: CC0 PBR textúry a HDRI z Poly Haven (pbr.js, data URI → ide z file://).
   - Steny/strechy: albedo + normal + ARM (AO, roughness, metal). Farba z regionálnej palety (vertex color) × jas textúry
     (+ časť pôvodnej farebnosti textúry), makro variácia (šum vo svetových súradniciach) rozbije opakovanie,
     starnutie: špina pri zemi, zatekanie (zvislé šmuhy), odlúpnutá omietka (maska šumu → textúra starej omietky).
   - Zem: farba z mapy (WorldCover + OSM) moduluje detail 4 materiálov (asfalt, tráva, dlažba, lesná pôda) — trieda sa
     odvodí z farby mapy (univerzálne, bez ďalšej masky), plynulé prechody, dvojitá mierka proti opakovaniu.
   - Svetlo: HDRI → PMREM (osvetlenie aj odrazy skla), obloha z tonemapovaného JPG, smer slnka = najjasnejší bod HDRI. */
window.RC_PBR=(function(){
'use strict';
const P=window.PBR;
const GLSL_NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){return vn2(p)*.55+vn2(p*2.07+3.1)*.28+vn2(p*4.13+7.7)*.17;}
`;
let T3=null,LIB=null;
function img(uri){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('img'));i.src=uri})}
// priemerná farba textúry (lineárne) — normalizácia jasu, aby paleta ostala pravdivá
function avgOf(im){const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d');g.drawImage(im,0,0,8,8);const d=g.getImageData(0,0,8,8).data;let r=0,gg=0,b=0;
 const lin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};for(let i=0;i<d.length;i+=4){r+=lin(d[i]);gg+=lin(d[i+1]);b+=lin(d[i+2])}c.width=c.height=0;return [r/64,gg/64,b/64]}
// fro-117 (v7): albedo najviac 512 px (zhora z 240+ m je 1024 px textúra fasády zbytočná) — zmenšené cez plátno, plátno po nahratí preč
async function texOf(uri,srgb,R,MAXANI){let im=await img(uri);if(window.V7&&im.width>512){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,512,512);im=c}const t=new T3.Texture(im);t.wrapS=t.wrapT=T3.RepeatWrapping;t.anisotropy=Math.min(8,MAXANI);
 if(srgb)t.colorSpace=T3.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.needsUpdate=true;try{R.initTexture(t)}catch(e){}return {t,im}}
// po výpočte priemeru farby: obrázok z pamäte preč (textúra je už na GPU)
function drop(o){o.t.source.data={width:o.im.width,height:o.im.height};if(o.im.getContext)o.im.width=o.im.height=0;else if(o.im.src!==undefined)try{o.im.src=''}catch(e){}o.im=null}
// v7: len albedo + normal (mapa drsnosti/AO z výšky 240+ m nie je poznať; drsnosť ostáva konštantná v materiáli)
async function set(R,MAXANI,o){const a=await texOf(o.a,true,R,MAXANI),n=await texOf(o.n,false,R,MAXANI),r=window.V7?null:await texOf(o.r,false,R,MAXANI);
 const avg=avgOf(a.im);drop(a);drop(n);if(r)drop(r);return {a:a.t,n:n.t,r:r?r.t:null,avg,id:o.id}}
// RGBE (.hdr, Radiance) — malý dekodér (nové RLE riadky), výstup Float32 RGBA, riadky otočené (DataTexture: riadok 0 = dole)
function parseHDR(b64){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
 let p=0;const line=()=>{let t='';while(p<u.length&&u[p]!==10)t+=String.fromCharCode(u[p++]);p++;return t};
 let l;while((l=line())!=='');const dim=line().split(' '),h=+dim[1],w=+dim[3];
 const out=new Float32Array(w*h*4),sc=new Uint8Array(w*4);
 for(let y=0;y<h;y++){if(u[p]===2&&u[p+1]===2&&!(u[p+2]&128)){p+=4;
   for(let c=0;c<4;c++){let x=0;while(x<w){let n=u[p++];if(n>128){n-=128;const v=u[p++];for(let k=0;k<n;k++)sc[(x++)*4+c]=v}else{for(let k=0;k<n;k++)sc[(x++)*4+c]=u[p++]}}}}
  else{for(let x=0;x<w;x++){for(let c=0;c<4;c++)sc[x*4+c]=u[p++]}}
  const yo=(h-1-y)*w*4;for(let x=0;x<w;x++){const e=sc[x*4+3],f=e?Math.pow(2,e-136):0;out[yo+x*4]=sc[x*4]*f;out[yo+x*4+1]=sc[x*4+1]*f;out[yo+x*4+2]=sc[x*4+2]*f;out[yo+x*4+3]=1}}
 return {w,h,d:out}}

async function init(C){
 T3=C.T3;if(!P)return null;const R=C.R,M=C.MAXANI;const t0=performance.now();
 LIB={walls:{},roofs:{},extra:{},ground:null,ok:true};
 for(const k of Object.keys(P.walls)){if(window.V7&&k==='aged')continue;LIB.walls[k]=await set(R,M,P.walls[k])}
 for(const k of Object.keys(P.roofs))LIB.roofs[k]=await set(R,M,P.roofs[k]);
 if(!window.V7)for(const k of Object.keys(P.extra))LIB.extra[k]=await set(R,M,P.extra[k]);
 // v7: detailná PBR sada zeme sa nenačíta (zem = snímka; detail do 400 m pri pohľade zhora nepomáha), dáta textúr z JS haldy preč
 // fro-131 (v9): zem je generovaná -> sada zeme (jas 4 materiálov + normály) sa načíta aj vo v7
 if(window.V9){const g=P.ground,tl=await texOf(g.lum,false,R,M),t1=await texOf(g.n01,false,R,M),t2=await texOf(g.n23,false,R,M);[tl,t1,t2].forEach(drop);LIB.ground={lum:tl.t,n01:t1.t,n23:t2.t}}
 if(window.V7){if(!window.V9)LIB.ground=null;for(const k of ['walls','roofs','extra','ground','leaves'])P[k]=k==='leaves'?null:{};P.sky=null;C.ST.pbrV7='albedo ≤ 512 px, bez sady zeme, bez starnutia'}
 else{const g=P.ground,tl=await texOf(g.lum,false,R,M),t1=await texOf(g.n01,false,R,M),t2=await texOf(g.n23,false,R,M);[tl,t1,t2].forEach(drop);LIB.ground={lum:tl.t,n01:t1.t,n23:t2.t}}
 C.ST.pbrMs=Math.round(performance.now()-t0);C.ST.pbrAssets=(P.assets||[]).map(a=>a.id);
 return LIB}

// ---------- materiál steny / strechy ----------
// o: {chroma: podiel farebnosti textúry, rep: [m na dlaždicu u, v] (výška z UV), wall: bool (starnutie), aged: bool, metal}
function surf(set,o){
 const m=new T3.MeshStandardMaterial({map:set.a,normalMap:set.n,roughnessMap:set.r,aoMap:set.r,aoMapIntensity:.8,vertexColors:true,
  roughness:set.r?1:(o.metal?.5:.85),metalness:o.metal?(set.r?1:.6):0,metalnessMap:o.metal?set.r:null,envMapIntensity:o.env||.9,normalScale:new T3.Vector2(o.ns||1,o.ns||1)});
 const avg=set.avg,aged=o.aged&&LIB.walls.aged;
 m.customProgramCacheKey=()=>'pbr4_'+set.id+(o.wall?'w':'r')+(aged?'a':'')+(o.joints?'j':'');
 m.onBeforeCompile=sh=>{
  sh.uniforms.uAvg={value:new T3.Vector3(avg[0],avg[1],avg[2])};sh.uniforms.uChroma={value:o.chroma==null?.35:o.chroma};sh.uniforms.uRepV={value:o.repV||3};
  if(aged)sh.uniforms.uAged={value:LIB.walls.aged.a};
  sh.vertexShader='varying vec3 vWp;varying vec3 vWn;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWp=(modelMatrix*vec4(transformed,1.0)).xyz;vWn=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader='varying vec3 vWp;varying vec3 vWn;uniform vec3 uAvg;uniform float uChroma,uRepV;'+(aged?'uniform sampler2D uAged;':'')+GLSL_NOISE+sh.fragmentShader
   .replace('#include <map_fragment>',`
 vec4 tx=texture2D(map,vMapUv);
 // proti opakovaniu: druhé vzorkovanie posunuté o šum, prelínanie maskou
 vec2 oq=vec2(vn2(vWp.xz*.031+vWp.y*.02),vn2(vWp.zx*.029-vWp.y*.017));
 vec4 tx2=texture2D(map,vMapUv*.73+oq*3.7);
 float bm=smoothstep(.35,.65,vn2(vWp.xz*.11+vWp.y*.07+11.0));
 tx=mix(tx,tx2,bm*.6);
 float Lt=dot(tx.rgb,vec3(.2126,.7152,.0722))/max(1e-3,dot(uAvg,vec3(.2126,.7152,.0722)));
 vec3 det=mix(vec3(Lt),tx.rgb/max(uAvg,vec3(1e-3)),uChroma);
 // makro variácia tónu (budova sa nefarbí rovnomerne)
 float mv=fbm2(vWp.xz*.045+vWp.y*.03);det*=.86+.28*mv;
 ${o.wall?`
 float hh=vMapUv.y*uRepV;
 // špina pri zemi a zatekanie (zvislé šmuhy pod rímsami a parapetmi)
 det*=1.0-.22*(1.0-smoothstep(.0,1.4,hh));
 float st=vn2(vec2((vWp.x+vWp.z)*1.7,vWp.y*.09))*vn2(vec2((vWp.x-vWp.z)*.37,vWp.y*.5));
 det*=1.0-.13*smoothstep(.3,.6,st);
 // fro-110: mach a vlhkosť na severných stenách pri zemi (sever = −Z), zatekanie pod rímsou (horný okraj steny)
 float nth=smoothstep(.35,.95,-vWn.z)*(1.0-smoothstep(.2,2.2,hh))*smoothstep(.35,.7,fbm2(vWp.xz*.9+vWp.y*.6));
 det=mix(det,det*vec3(.72,.82,.6),nth*.55);
 ${o.joints?`
 // fro-110: panelák — škáry panelov (3 m × podlažie), tmavšia škára s jemným tieňom pod ňou
 {float ju=abs(fract(vMapUv.x*2.0)-.5),jv=fract(vMapUv.y);
  float jl=max(smoothstep(.488,.496,ju),1.0-smoothstep(.006,.014,min(jv,1.0-jv)));
  det*=1.0-.42*jl;det*=1.0-.08*(1.0-smoothstep(.0,.08,jv));
  det*=.94+.12*h21(floor(vec2(vMapUv.x*2.0,vMapUv.y))+floor(vWp.xz*.01));}`:''}
 ${aged?`
 float ag=smoothstep(.74,.8,fbm2(vec2(vWp.x+vWp.z,vWp.y)*.33+vec2(vWp.x*.07)))*(1.0-smoothstep(4.0,9.0,hh)*.6);
 vec3 at=texture2D(uAged,vMapUv*1.3).rgb;float al=dot(at,vec3(.33));det=mix(det,det*mix(vec3(1.0),at/max(al,.05)*.5+.5,.5)*(.75+al),ag*.6);`:''}`:`
 // strechy: lišajník a tmavšie miesta
 float li=smoothstep(.6,.8,fbm2(vWp.xz*.21));det*=mix(vec3(1.0),vec3(.78,.8,.7),li*.5);`}
 diffuseColor.rgb*=det;`)};
 return m}
function wallMat(kind){if(!LIB)return null;const s=LIB.walls[kind];if(!s)return null;
 const C={plaster:.15,briz:.15,brick:.75,stone:.35,rubble:.45,panel:.1}[kind];
 return surf(s,{chroma:C,wall:true,joints:kind==='panel',aged:kind==='plaster'||kind==='briz',repV:{plaster:4,briz:2.5,brick:2,stone:3,rubble:3.2,panel:3}[kind],ns:kind==='plaster'?.6:1})}
function roofMat(kind){if(!LIB)return null;const s=LIB.roofs[kind];if(!s)return null;
 return surf(s,{chroma:{tile:.45,beaver:.35,metal:.1,shingle:.2,gravel:.5,membrane:.2}[kind],metal:kind==='metal',env:kind==='metal'?1.1:.8})}

// ---------- zem: detail asfalt / tráva / dlažba / les podľa farby mapy ----------
function groundPatch(mat,W,H,key){if(!LIB||!LIB.ground)return;const prev=mat.onBeforeCompile;const G=LIB.ground;
 mat.normalMap=G.n01;mat.normalScale=new T3.Vector2(1,1);
 mat.onBeforeCompile=sh=>{prev&&prev(sh);
  sh.uniforms.gLum={value:G.lum};sh.uniforms.gN01={value:G.n01};sh.uniforms.gN23={value:G.n23};
  sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vWp;uniform sampler2D gLum,gN01,gN23;vec4 gW;vec2 gUv,gUv2;float gK;\n'+GLSL_NOISE+sh.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/max(mx,1e-3),L=dot(c,vec3(.2126,.7152,.0722));
  // triedy z farby mapy: zelené = tráva (tmavé = les), sivé tmavé = asfalt, sivé svetlé/béžové = dlažba
  float green=smoothstep(.015,.11,(c.g-max(c.r,c.b))/max(mx,1e-3));
  float blue=smoothstep(.12,.3,(c.b-max(c.r,c.g))/max(mx,1e-3));
  float forest=green*(1.0-smoothstep(.035,.075,L));
  float grey=1.0-smoothstep(.12,.26,sat);
  float asph=grey*(1.0-smoothstep(.06,.12,L))*(1.0-green)*(1.0-blue);
  float pav=(1.0-green)*(1.0-asph)*(1.0-blue);
  float gr=green*(1.0-forest);
  gW=vec4(asph,gr,pav,forest);float gS=gW.x+gW.y+gW.z+gW.w;gW/=max(1e-3,gS);gW*=min(1.0,gS);
  gUv=vWp.xz/vec2(3.2,3.2);
  float rot=vn2(vWp.xz*.013)*6.283;gUv2=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*vWp.xz/7.7+vec2(17.3,4.1);
  gK=smoothstep(.3,.7,vn2(vWp.xz*.06+5.0));
  vec4 l1=texture2D(gLum,gUv),l2=texture2D(gLum,gUv2);vec4 lm=mix(l1,l2,gK*.7);
  float wS=gW.x+gW.y+gW.z+gW.w,d=dot(lm*2.0,gW)+(1.0-wS);
  diffuseColor.rgb*=mix(1.0,d,.85);
  // trávnik: prirodzenejšia zeleň (mapa je v meste zmiešaná so sivou zástavbou)
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,1.0,.62),gr*`+(key?'0.0':'.55')+`);
  // makro variácia: suchšie / zelenšie miesta trávy, hlina, opotrebený asfalt
  float m1=fbm2(vWp.xz*.018),m2=fbm2(vWp.xz*.07+9.0);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.18,1.08,.78),gr*smoothstep(.55,.8,m1)*.7);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,1.05,.82),gr*(1.0-smoothstep(.2,.45,m1))*.6);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.12,.08),gr*smoothstep(.78,.92,m2)*.45);
  diffuseColor.rgb*=1.0-asph*.18*smoothstep(.5,.8,m2);
 }`)
   .replace('#include <normal_fragment_maps>',`
 {vec4 a=mix(texture2D(gN01,gUv),texture2D(gN01,gUv2),gK*.7),b=mix(texture2D(gN23,gUv),texture2D(gN23,gUv2),gK*.7);
  vec2 dn=(a.xy*2.0-1.0)*gW.x+(a.zw*2.0-1.0)*gW.y+(b.xy*2.0-1.0)*gW.z+(b.zw*2.0-1.0)*gW.w;
  vec3 nw=normalize(vec3(dn.x*.9,1.0,-dn.y*.9));
  normal=normalize((viewMatrix*vec4(nw,0.0)).xyz*.85+normal*.15);}`)};
 // normalMap nastavený len kvôli definícii USE_NORMALMAP? nie — vlastná náhrada; mapu vypnúť
 mat.normalMap=null;mat.customProgramCacheKey=()=>'pbr_ground'+(key||'');mat.needsUpdate=true}

// ---------- HDRI: osvetlenie (PMREM) + obloha ----------
function env(C){if(!P||!P.hdr)return null;const {R,sc}=C;
 const H=parseHDR(P.hdr);
 // smer slnka = najjasnejší pixel (len horná pologuľa)
 let bi=0,bv=-1;for(let y=H.h>>1;y<H.h;y++)for(let x=0;x<H.w;x++){const k=(y*H.w+x)*4,v=H.d[k]+H.d[k+1]+H.d[k+2];if(v>bv){bv=v;bi=y*H.w+x}}
 const sx=bi%H.w,sy=Math.floor(bi/H.w),uu=(sx+.5)/H.w,vv=(sy+.5)/H.h;
 // equirect three.js: u = atan(z,x)/(2π)+0.5, v = asin(y)/π+0.5
 const lat=(vv-.5)*Math.PI,lon=(uu-.5)*2*Math.PI,sun=new T3.Vector3(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)).normalize();
 // slnko vo vlastnom svetle (tiene) — z HDRI ho stlmiť, inak by sa započítalo dvakrát
 for(let i=0;i<H.d.length;i+=4){const v=H.d[i]+H.d[i+1]+H.d[i+2];if(v>60){const k=60/v;H.d[i]*=k;H.d[i+1]*=k;H.d[i+2]*=k}}
 const dt=new T3.DataTexture(H.d,H.w,H.h,T3.RGBAFormat,T3.FloatType);dt.mapping=T3.EquirectangularReflectionMapping;dt.colorSpace=T3.LinearSRGBColorSpace;dt.magFilter=T3.LinearFilter;dt.minFilter=T3.LinearFilter;dt.needsUpdate=true;
 const pm=new T3.PMREMGenerator(R);const envT=pm.fromEquirectangular(dt).texture;pm.dispose();dt.dispose();
 // horizont oblohy — farba hmly (priemer pásu tesne nad horizontom)
 let hr=0,hg=0,hb=0,hn=0;const y0=Math.floor(H.h*.52),y1=Math.floor(H.h*.56);for(let y=y0;y<y1;y++)for(let x=0;x<H.w;x+=4){const k=(y*H.w+x)*4;hr+=H.d[k];hg+=H.d[k+1];hb+=H.d[k+2];hn++}
 const hz=new T3.Color(hr/hn,hg/hn,hb/hn);
 return {envT,sun,hz,uv:[uu,vv]}}
function skyHz(im){const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d');g.drawImage(im,0,0,64,64);
 const y=Math.floor(64*(.5/(P.skyV||.56)))-3,d=g.getImageData(0,y,64,2).data;let r=0,gg=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];gg+=d[i+1];b+=d[i+2]}c.width=c.height=0;const n=d.length/4;
 return new T3.Color().setRGB(r/n/255,gg/n/255,b/n/255,T3.SRGBColorSpace)}
function skyDome(C,hz){const {sc}=C;return img(P.sky).then(im=>{const HZ=skyHz(im);const t=new T3.Texture(im);t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.needsUpdate=true;
 const geo=new T3.SphereGeometry(8000,48,24);
 const mat=new T3.ShaderMaterial({side:T3.BackSide,depthWrite:false,fog:false,toneMapped:false,
  uniforms:{sky:{value:t},vMax:{value:P.skyV||.56},hz:{value:HZ.clone().convertLinearToSRGB()}},
  vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}',
  // tonemapovaný JPG je už v sRGB a s tónovaním — bez ďalšieho tonemappingu; pod horizontom farba hmly
  fragmentShader:'uniform sampler2D sky;uniform float vMax;uniform vec3 hz;varying vec3 vD;void main(){vec3 d=normalize(vD);float u=atan(d.z,d.x)*0.15915494+0.5;float vt=0.5-asin(clamp(d.y,-1.0,1.0))*0.31830989;'+
   'vec3 c=texture2D(sky,vec2(u,1.0-min(vt/vMax,0.999))).rgb;float k=smoothstep(0.485,0.5,vt);c=mix(c,hz,k);gl_FragColor=vec4(c,1.0);}'});
 const m=new T3.Mesh(geo,mat);m.name='obloha_hdri';m.frustumCulled=false;m.renderOrder=-1;sc.add(m);m.userData.hz=HZ;return m})}
function barkMat(set){const m=surf(set,{chroma:.25,env:.4});m.vertexColors=false;return m}
return {init,wallMat,roofMat,barkMat,groundPatch,env,skyDome,lib:()=>LIB,GLSL_NOISE};
})();
;
/* fro-113 — náhľad v5: letecké snímky (Ortofotomozaika SR © GKÚ Bratislava, NLC, CC BY 4.0) na zem a strechy.
   Dáta: ortho_base.js (prehľad ≤ 4096 px + okolie 2,5 m/px) a dlaždice 4 × 4 ortho50/ alebo ortho25/ (data URI, ide z file://).
   ?ortho=50 (predvolené) | 25 | 0 (vypnuté = vzhľad v4). Rámec: x doprava, y dole, metre, ako data.js (pixel lineárny v lon/lat).
   Pravidlá Macu: žiadny canvas > 4096 px, pomocné canvasy po nahratí na GPU uvoľniť, kreslenie zoskupené do Path2D. */
window.RC_ORTHO=(function(){'use strict';
const QS=new URLSearchParams(location.search);
const RES=QS.get('ortho')==='0'?0:QS.get('ortho')==='25'?25:QS.get('ortho')==='100'?100:50;
let T3,C,W,H,OVD=null,ED=null,ok=false,N=4;const U=[];
const TILES={};window.ORTHO_T=(k,u)=>{TILES[k]=u};
// fro-116 (v6): ?site=1|2 načíta výrez 25 cm/px okolo miesta „bojisko zhora“ (ortho25c/s<n>.js); ?roofs=pbr = strechy vždy PBR + farba snímky
const DET=QS.get('gdet')!=null?+QS.get('gdet'):.4;
// fro-123: hra nastaví window.RC_SITE (25 cm výrez) a window.RC_ORTHO_DIR (cesta k dlaždiciam, napr. 'maps/breal_trencin/'); náhľad ich nemá
const SITE=+QS.get('site')||+window.RC_SITE||0,ROOFS=QS.get('roofs')||'ortho';let HI=null;const UH={value:null};
window.ORTHO_H=(k,r,u)=>{HI={k,r,u}};
function on(){return ok}
function img(u){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('obrázok ortofota'));i.src=u})}
function script(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=()=>{s.remove();res()};s.onerror=()=>rej(new Error('chýba '+src));document.head.appendChild(s)})}
function texOf(c){const t=new T3.CanvasTexture(c);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.anisotropy=C.MAXANI;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;return t}
// ---------- init: len mriežka 2 m/px pre priemerné farby striech (CPU, po budovách sa zahodí); textúry až po špičke stavby ----------
async function init(c){C=c;T3=c.T3;W=c.W;H=c.H;
 if(!RES||!window.ORTHO||!window.ORTHO.st)return false;
 const O=window.ORTHO;N=O.meta.n;C.ST.ortho={res:RES+' cm/px',attr:O.meta.attribution};
 for(let k=0;k<N*N;k++)U.push({value:null});
 const i1=await img(O.st),cv=C.cvs(i1.width,i1.height),g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(i1,0,0);
 const d=g.getImageData(0,0,i1.width,i1.height).data;C.free(cv);OVD=new Uint8Array(i1.width*i1.height*3);
 for(let i=0,j=0;i<d.length;i+=4,j+=3){OVD[j]=d[i];OVD[j+1]=d[i+1];OVD[j+2]=d[i+2]}
 OVD.w=i1.width;OVD.h=i1.height;delete O.st;
 // fro-131 (v9): prehľad snímky = jediná textúra pre prelínanie pri oddialení (zem aj strechy)
 if(window.V9&&window.RC_V9G)RC_V9G.far(C,i1);
 // fro-135: skúška prekreslenej snímky (&scn) — textúra a CPU kópia pred stavbou budov (farby stien)
 if(window.V9&&window.RC_SCN&&RC_SCN.want()){try{await RC_SCN.load(C)}catch(e){C.ST.errors.push('scn: '+e.message)}}
 if(SITE&&RES){try{await script((window.RC_ORTHO_DIR||'')+'ortho25c/s'+SITE+'.js');C.ST.orthoHi=HI?('25 cm/px výrez '+HI.r[2]+' × '+HI.r[3]+' m'):'chýba'}catch(e){C.ST.errors.push('ortho25c: '+e.message)}}
 ok=true;C.mem('ortho mriežka');return true}
// ---------- strechy: priama projekcia alebo tint podľa priemernej farby ----------
function ovPix(x,y){const w=OVD.w,h=OVD.h,i=Math.max(0,Math.min(w-1,Math.floor(x/W*w))),j=Math.max(0,Math.min(h-1,Math.floor(y/H*h))),k=(j*w+i)*3;return [OVD[k],OVD[k+1],OVD[k+2]]}
const ST_R={ortho:0,tint:0},SMP=[];
// P = {pts:[[x,y]...],area}; vráti null (nechať v4) alebo {rmat, hex}
function roof(P,roofType,hTot,pip,bi){if(!ok||!OVD)return null;
 // fro-131 (v9): strecha = PBR materiál podľa triedy × medián farby zo snímky (offline, v9/v9.js), žiadna projekcia fotky
 if(window.V9&&window.RC_V9G&&bi!=null){const v=RC_V9G.roofOf(bi,roofType);if(v){ST_R.tint++;return {rmat:v.rmat,hex:v.hex}}}
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 // vzorky v mriežke ~1 m vnútri pôdorysu (najviac ~400), okraj 0,6 m vynechať (fasáda/tieň na snímke)
 const st=Math.max(1,Math.sqrt(P.area/400));let n=0,s=[0,0,0],s2=0;const L=[];
 for(let y=y0+.6;y<y1-.6;y+=st)for(let x=x0+.6;x<x1-.6;x+=st){if(!pip(x,y,P.pts))continue;const c=ovPix(x,y);s[0]+=c[0];s[1]+=c[1];s[2]+=c[2];const l=(c[0]+c[1]+c[2])/3;L.push(l);s2+=l*l;n++}
 if(n<4)return null;const m=s.map(v=>v/n),ml=(m[0]+m[1]+m[2])/3,sd=Math.sqrt(Math.max(0,s2/n-ml*ml));
 // fro-117: vzorky plochých striech vysokých budov (paneláky) na overenie farby voči pôvodnej snímke
 if(!roofType&&hTot>=18&&P.area>300&&SMP.length<40){let cx=0,cy=0;for(const p of P.pts){cx+=p[0];cy+=p[1]}SMP.push({x:+(cx/P.pts.length).toFixed(1),y:+(cy/P.pts.length).toFixed(1),h:hTot,a:Math.round(P.area),rgb:m.map(v=>Math.round(v))})}
 // vysoká budova (naklonenie na snímke ~ výška × tan(uhol záberu) > ~2 m) alebo veľký rozptyl = strecha posunutá -> tint
 // v7: projekcia aj pre 4–7-podlažné domy (tint PBR vychádzal jednotne svetlooranžový); posun strechy na snímke pri ≤ 24 m je < ~2 m
 const tall=hTot>(window.V7?24:16),noisy=sd>48;
 const hex='#'+m.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
 if(!tall&&!noisy&&ROOFS!=='pbr'){ST_R.ortho++;
  // dlaždica podľa ťažiska pôdorysu (strecha cez hranicu dlaždice: okrajové pixely sa natiahnu, chyba < šírka okraja budovy)
  let cx=0,cy=0;for(const p of P.pts){cx+=p[0];cy+=p[1]}cx/=P.pts.length;cy/=P.pts.length;
  // fro-116: v 25 cm výreze projekcia z neho (budova celá vnútri, okraj 2 m)
  if(HI&&x0>HI.r[0]+2&&y0>HI.r[1]+2&&x1<HI.r[0]+HI.r[2]-2&&y1<HI.r[1]+HI.r[3]-2)return {rmat:'orthoH',hex:'#ffffff',avg:hex};
  const ti=Math.max(0,Math.min(N-1,Math.floor(cx/W*N))),tj=Math.max(0,Math.min(N-1,Math.floor(cy/H*N)));
  return {rmat:'ortho'+(tj*N+ti),hex:'#ffffff',avg:hex}}
 // materiál z farby: červenooranžová -> škridla, tmavá -> bitúmen (fólia), sivá -> plech / asfaltový pás
 const [r,g,b]=m,mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=(mx-mn)/Math.max(1,mx);let rmat;
 if(r>g*1.12&&r>b*1.2&&sat>.18)rmat=roofType?'tile':'membrane';else if(ml<70)rmat='membrane';else rmat=roofType?'metal':'gravel';
 ST_R.tint++;
 // tint: farba strechy = priemer snímky, mierne vyrovnaný na albedo materiálu (snímka má zapečené tiene a opar)
 // v7: menšie zosvetlenie (×1,35 robilo z hnedých škridiel jednotne svetlooranžové)
 const k=window.V7?Math.min(1.12,Math.max(.95,105/Math.max(30,ml))):Math.min(1.35,Math.max(.9,118/Math.max(30,ml)));const hx='#'+m.map(v=>Math.round(Math.min(255,v*k)).toString(16).padStart(2,'0')).join('');
 return {rmat,hex:hx}}
// fro-121 (v8): sedlová strecha zo snímky — OSM často nemá roof:shape a bloky so škridlou vychádzali ako ploché lososové strechy
// so strešnou technikou. Pôdorys sa rozdelí pozdĺž dlhšej osi (hrebeň); slnkom osvetlená a tienená polovica sa líšia jasom,
// plochá strecha nie. Vráti {gable, ratio, sat, red}. Volá sa len pre budovy bez tvaru strechy v OSM.
function pitch(P,pip,ang){if(!ok||!OVD||P.area<60)return null;
 let cx=0,cy=0;for(const p of P.pts){cx+=p[0];cy+=p[1]}cx/=P.pts.length;cy/=P.pts.length;const ux=Math.cos(ang),uy=Math.sin(ang);
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 const st=Math.max(.7,Math.sqrt(P.area/500)),A=[0,0,0,0],S=[0,0,0],B=[[0,0,0,0],[0,0,0,0]];let n=0;
 for(let y=y0+.8;y<y1-.8;y+=st)for(let x=x0+.8;x<x1-.8;x+=st){if(!pip(x,y,P.pts))continue;const v=-(x-cx)*uy+(y-cy)*ux;if(Math.abs(v)<.8)continue;
  const c=ovPix(x,y),l=(c[0]+c[1]+c[2])/3,k=v>0?0:1;A[k*2]+=l;A[k*2+1]++;B[k][0]+=c[0];B[k][1]+=c[1];B[k][2]+=c[2];B[k][3]++;S[0]+=c[0];S[1]+=c[1];S[2]+=c[2];n++}
 if(A[1]<4||A[3]<4)return null;const la=A[0]/A[1],lb=A[2]/A[3],ratio=Math.max(la,lb)/Math.max(1,Math.min(la,lb));
 const m=S.map(v=>v/n),mx=Math.max(...m),mn=Math.min(...m),sat=(mx-mn)/Math.max(1,mx),red=m[0]>m[1]*1.08&&m[0]>m[2]*1.15;
 const ml=(m[0]+m[1]+m[2])/3;const hi=la>lb?0:1;
 // farba škridly = svetlejšia (slnkom osvetlená) polovica — priemer celej strechy je stmavený tienenou polovicou a vychádzal bledoružový
 return {gable:(red&&sat>.2)||(ratio>1.35&&!(sat<.12&&ml>140)),ratio:+ratio.toFixed(2),sat:+sat.toFixed(2),red,hex:'#'+((c=>{const g=(c[0]+c[1]+c[2])/3;return c.map(v=>(g+(v-g)*1.35)*.82)})(B[hi]&&B[hi][3]>3?[B[hi][0],B[hi][1],B[hi][2]].map(v=>v/B[hi][3]):m)).map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('')}}
// materiál priamej projekcie: snímka v zvislej projekcii podľa svetových súradníc (aj šikmé strechy — pretiahnutie podľa sklonu je dané projekciou)
const RM={};
function roofMat(k){if(k==='H'&&HI){if(RM.H)return RM.H}else k=+k;if(RM[k])return RM[k];
 let ti=k%N,tj=Math.floor(k/N),x0=W*ti/N,y0=H*tj/N,tw=W/N,th=H/N;if(k==='H'){x0=HI.r[0];y0=HI.r[1];tw=HI.r[2];th=HI.r[3]}
 const m=new T3.MeshStandardMaterial({color:0xffffff,roughness:.82,metalness:0,envMapIntensity:.7});
 // fro-121 (v8): zblízka (< ~200 m od kamery) ostrý detail povrchu strechy z PBR textúry (jas štrku/fólie, mierka 2,5 m) — snímka dáva farbu,
 // detail ostrosť; pri 330 m a ďalej sa detail vytratí (snímka ako vo v7). ?rdet=0 vypne.
 const LB=window.RC_PBR&&RC_PBR.lib&&RC_PBR.lib(),DT=QS.get('rdet')!=='0'&&LB&&LB.roofs&&(LB.roofs.gravel||LB.roofs.membrane);
 // fro-126: zblízka (snímka zväčšená, < ~0,9 texelu na pixel obrazovky) sa snímka strechy rekonštruuje bikubicky (Keys, a = −SHA, 9 vzoriek
 // textureLod 0 + 4 na obmedzenie zvonenia) namiesto bilineárne — ostrejšie hrany škridiel, komínov a áut pri zábere 150 m bez ďalších dát; ďalej plynulo bilineárne.
 // Strechy z 50 cm dlaždíc navyše čítajú 25 cm výrez všade, kde ich časť leží vo výreze (predtým len budovy celé vnútri). ?rshp=0 vypne (bilineárne ako pred fro-126), ?rshp=1 jemnejšie, 2,5 ostrejšie.
 // Bikubicky len 25 cm snímka (výrez, v náhľade aj ?ortho=25): 50 cm/100 cm dlaždica pri 150 m (> 4 px na texel) nezíska nič viditeľné, len dlhší shader.
 const SHA=QS.get('rshp')!=null?+QS.get('rshp'):2.0,HB=!!(HI&&k!=='H'),TS=SHA>0&&(k==='H'||RES===25);
 m.onBeforeCompile=sh=>{sh.uniforms.oMap=k==='H'?UH:U[k];sh.uniforms.oRect={value:new T3.Vector4(W/2-x0,H/2-y0,tw,th)};
  if(DT){sh.uniforms.oDet={value:DT.a};sh.uniforms.oDetA={value:Math.max(.05,(DT.avg[0]+DT.avg[1]+DT.avg[2])/3)};sh.fragmentShader='#define ODET\nuniform sampler2D oDet;uniform float oDetA;\n'+sh.fragmentShader}
  if(HB){sh.uniforms.hMap=UH;sh.uniforms.hRect={value:new T3.Vector4(W/2-HI.r[0],H/2-HI.r[1],HI.r[2],HI.r[3])};sh.fragmentShader='#define OHB\nuniform sampler2D hMap;uniform vec4 hRect;\n'+sh.fragmentShader}
  sh.vertexShader='varying vec3 vWpO;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWpO=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader=`varying vec3 vWpO;uniform sampler2D oMap;uniform vec4 oRect;
vec3 oShp(sampler2D t,vec2 uv){vec3 c=texture2D(t,uv).rgb;${SHA>0?`vec2 ts=vec2(textureSize(t,0));
 vec2 sq=uv*ts;float tpp=max(length(dFdx(sq)),length(dFdy(sq))),kk=1.0-smoothstep(.45,.9,tpp);
 // pri silnom zväčšení (> ~4 px na texel, napr. 50 cm) by ostré jadro ukázalo kosoštvorcovú mriežku texelov -> len Catmull-Rom (a = −0,5)
 if(kk>0.0){float a=-mix(.5,${SHA.toFixed(3)},smoothstep(.2,.32,tpp));vec2 sp=uv*ts,tp=floor(sp-.5)+.5,f=sp-tp,f1=1.0+f,g=1.0-f,g1=2.0-f;
  vec2 w0=((a*f1-5.0*a)*f1+8.0*a)*f1-4.0*a,w1=((a+2.0)*f-(a+3.0))*f*f+1.0,w2=((a+2.0)*g-(a+3.0))*g*g+1.0,w3=((a*g1-5.0*a)*g1+8.0*a)*g1-4.0*a;
  vec2 w12=w1+w2,t0=(tp-1.0)/ts,t3=(tp+2.0)/ts,t12=(tp+w2/w12)/ts;
  vec3 r=(textureLod(t,vec2(t0.x,t0.y),0.0).rgb*w0.x+textureLod(t,vec2(t12.x,t0.y),0.0).rgb*w12.x+textureLod(t,vec2(t3.x,t0.y),0.0).rgb*w3.x)*w0.y
   +(textureLod(t,vec2(t0.x,t12.y),0.0).rgb*w0.x+textureLod(t,vec2(t12.x,t12.y),0.0).rgb*w12.x+textureLod(t,vec2(t3.x,t12.y),0.0).rgb*w3.x)*w12.y
   +(textureLod(t,vec2(t0.x,t3.y),0.0).rgb*w0.x+textureLod(t,vec2(t12.x,t3.y),0.0).rgb*w12.x+textureLod(t,vec2(t3.x,t3.y),0.0).rgb*w3.x)*w3.y;
  // proti zvoneniu (svetlé/tmavé lemy pri hranách a JPEG blokoch): výsledok len v rozsahu 4 najbližších texelov
  vec2 q0=floor(sp-.5)+.5;vec3 n0=textureLod(t,q0/ts,0.0).rgb,n1=textureLod(t,(q0+vec2(1.0,0.0))/ts,0.0).rgb,n2=textureLod(t,(q0+vec2(0.0,1.0))/ts,0.0).rgb,n3=textureLod(t,(q0+1.0)/ts,0.0).rgb;
  r=clamp(r,min(min(n0,n1),min(n2,n3)),max(max(n0,n1),max(n2,n3)));
  c=mix(c,r,kk);}`:''}
 return c;}
`+sh.fragmentShader.replace('#include <map_fragment>',
   `vec2 oUv=(vWpO.xz+oRect.xy)/oRect.zw;
 vec3 oc=${TS?'oShp(oMap,clamp(oUv,0.0,1.0))':'texture2D(oMap,clamp(oUv,0.0,1.0)).rgb'};
 #ifdef OHB
 {vec2 hUv=(vWpO.xz+hRect.xy)/hRect.zw;vec2 he=min(hUv,1.0-hUv)*hRect.zw;float hk=smoothstep(0.0,3.0,min(he.x,he.y));
  vec3 hc=oShp(hMap,clamp(hUv,0.0,1.0));oc=mix(oc,hc,hk);${QS.get('rdbg')?'oc=mix(oc,vec3(0.,0.,1.),hk*.5);':''}}
 #endif
 ${QS.get('rdbg')?(k==='H'?'oc=mix(oc,vec3(0.,1.,0.),.5);':'{float tq=float(textureSize(oMap,0).x);oc=mix(oc,tq>1000.0?vec3(1.,1.,0.):vec3(1.,0.,0.),.35);}'):''}
 // snímka má zapečené slnko; scéna svieti znova -> mierne zosvetliť, aby strecha nebola tmavšia než okolie
 diffuseColor.rgb*=oc*1.12;
 #ifdef ODET
 {float dd=distance(vWpO,cameraPosition),w=.55*(1.0-smoothstep(140.0,260.0,dd));
  vec3 dt=texture2D(oDet,vWpO.xz/2.5).rgb;float dl=dot(dt,vec3(.333));
  vec3 dt2=texture2D(oDet,vWpO.xz/9.7+.37).rgb;dl=dl*.6+dot(dt2,vec3(.333))*.4;
  diffuseColor.rgb*=mix(1.0,clamp(dl/oDetA,.55,1.5),w);}
 #endif`)};
 m.customProgramCacheKey=()=>'ortho_roof'+(HB?'h':'')+(SHA>0?'s':'')+(TS?'t':'');RM[k]=m;return m}
async function hiLoad(){if(!HI||!HI.u)return;const im=await img(HI.u);HI.u=null;
 const t=new T3.Texture(im);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.anisotropy=C.MAXANI;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.needsUpdate=true;
 try{C.R.initTexture(t);t.source.data={width:im.width,height:im.height};im.src=''}catch(e){}UH.value=t;C.ST.orthoHiPx=im.width+' × '+im.height;C.mem('ortho 25 cm výrez')}
// ---------- zem: dlaždice 4 × 4 ----------
// cMap = procedurálna mapa v4 (triedy asfalt/tráva/dlažba/les pre detail zblízka), msk = funkcia kresliaca masky do dlaždice
// fro-117 (v7): základ 100 cm/px pre celé bojisko (1,7 MB), 50 cm/px sa dočíta len pre dlaždice v zábere pri šírke záberu ≤ 900 m
// a uvoľní sa, keď z okolia záberu odíde (hysteréza 1,6 ×); 25 cm výrez miesta ostáva. Uniform dlaždice sa len prepne.
const V7=!!window.V7,BASE={},HI50={},PEND=new Set();let SQ=null,STM=null;
const NOST=QS.get('st')==='0';
function stream(x,y,fw){if(window.V9||!V7||!ok||!BASE[0]||NOST)return;SQ=[x,y,fw];clearTimeout(STM);STM=setTimeout(streamRun,120)}
async function streamRun(){if(!SQ)return;const [x,y,fw]=SQ,want=new Set(),keep=new Set(),tw=W/N,th=H/N;
 const add=(S,k1)=>{const hx=fw*.5*k1+40,hy=fw*.5*.62*k1+40;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x0=i*tw,y0=j*th;if(x0<x+hx&&x0+tw>x-hx&&y0<y+hy&&y0+th>y-hy)S.add(j*N+i)}};
 if(fw<=900){add(want,1.15);add(keep,1.6)}
 for(const k of Object.keys(HI50)){if(!keep.has(+k)){U[k].value=BASE[k];HI50[k].dispose();delete HI50[k]}}
 for(const k of want){if(HI50[k]||PEND.has(k))continue;PEND.add(k);C.ST.orthoStream={pending:PEND.size,hi:Object.keys(HI50).length};
  try{const i=k%N,j=Math.floor(k/N),key=i+'_'+j;await script((window.RC_ORTHO_DIR||'')+'ortho50/t_'+key+'.js');const im=await img(TILES[key]);delete TILES[key];
   const t=new T3.Texture(im);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(4,C.MAXANI);t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.needsUpdate=true;
   try{C.R.initTexture(t);t.source.data={width:im.width,height:im.height};im.src=''}catch(e){}
   if(SQ&&SQ[2]<=900){HI50[k]=t;U[k].value=t}else t.dispose()}catch(e){C.ST.errors.push('ortho50 stream: '+e.message)}
  PEND.delete(k)}
 C.ST.orthoStream={pending:PEND.size,hi:Object.keys(HI50).length,tiles50:Object.keys(HI50).map(Number).sort((a,b)=>a-b)}}
async function ground(cMap,mask){if(!ok)return null;
 // fro-131 (v9): zem z mapy tried + farebnej mapy (bez dlaždíc snímky); chyba -> vzhľad v8
 if(window.V9&&window.RC_V9G){try{return await RC_V9G.ground(C,script,N)}catch(e){console.warn('v9 zem',e);C.ST.errors.push('v9 zem: '+e.message);window.V9=false}}const O=window.ORTHO,dir=V7?'ortho100':'ortho'+RES;
 const meshes=[],t0=performance.now();let px=0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=i+'_'+j;
  try{await script((window.RC_ORTHO_DIR||'')+dir+'/t_'+k+'.js')}catch(e){C.ST.errors.push('ortho: '+e.message);continue}
  const im=await img(TILES[k]);delete TILES[k];const tx0=W*i/N,ty0=H*j/N;
  // priamo z obrázka na GPU (bez 2D plátna — šetrí ~5–20 MB na dlaždicu); po nahratí obrázok pustiť
  const t=new T3.Texture(im);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(4,C.MAXANI);t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.needsUpdate=true;
  px+=im.width*im.height;try{C.R.initTexture(t);t.source.data={width:im.width,height:im.height};im.src=''}catch(e){}U[j*N+i].value=t;BASE[j*N+i]=t;
  meshes.push({i,j,t,x0:tx0,y0:ty0,w:W/N,h:H/N});await C.tick()}
 await hiLoad();
 if(O.ed){const i2=await img(O.ed);const ce=C.cvs(i2.width,i2.height);ce.getContext('2d').drawImage(i2,0,0);ED=texOf(ce);try{C.R.initTexture(ED);C.free(ce)}catch(e){}delete O.ed}
 C.ST.orthoTiles=meshes.length+' × '+(V7?'100 (v7 základ, 50 cm dočítavané)':RES)+' cm ('+(px/1e6).toFixed(1)+' Mpx, '+Math.round(performance.now()-t0)+' ms)';
 return meshes}
// shader zeme v5: albedo = snímka; do ~60 m od kamery primiešať PBR detail v4 (jas + normála podľa triedy z cMap)
function groundMat(tile,cMap,lib,GLSL_NOISE,mask){if(window.V9&&window.RC_V9G&&RC_V9G.ready())return RC_V9G.mat(tile,lib,GLSL_NOISE,mask);const m=new T3.MeshStandardMaterial({color:0xffffff,roughness:.95,metalness:0});
 const G=lib&&lib.ground;
 m.onBeforeCompile=sh=>{sh.uniforms.oMap=U[tile.j*N+tile.i];sh.uniforms.oRect={value:new T3.Vector4(tile.x0,tile.y0,tile.w,tile.h)};sh.uniforms.cMap={value:cMap};sh.uniforms.mMap={value:mask};
  if(HI){sh.uniforms.hMap=UH;sh.uniforms.hRect={value:new T3.Vector4(HI.r[0],HI.r[1],HI.r[2],HI.r[3])}}
  if(G){sh.uniforms.gLum={value:G.lum};sh.uniforms.gN01={value:G.n01};sh.uniforms.gN23={value:G.n23}}
  sh.vertexShader='varying vec3 vWpO;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWpO=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vWpO;uniform sampler2D oMap,cMap,mMap;uniform vec4 oRect;'+(HI?'uniform sampler2D hMap;uniform vec4 hRect;':'')+(G?'uniform sampler2D gLum,gN01,gN23;':'')+'vec4 gW;vec2 gUv,gUv2;float gK,gNear;\n'+(GLSL_NOISE||'')+sh.fragmentShader
   .replace('#include <map_fragment>',`
 vec2 wq=vWpO.xz+vec2(${(W/2).toFixed(1)},${(H/2).toFixed(1)});
 vec2 oUv=(wq-oRect.xy)/oRect.zw;
 vec3 oc=texture2D(oMap,oUv).rgb;
 ${HI?`{vec2 hUv=(wq-hRect.xy)/hRect.zw;vec2 he=min(hUv,1.0-hUv)*hRect.zw;float hk=smoothstep(0.0,12.0,min(he.x,he.y));
  if(hk>0.0)oc=mix(oc,texture2D(hMap,clamp(hUv,0.0,1.0)).rgb,hk);}`:''}
 vec3 c=texture2D(cMap,vec2(wq.x/${W.toFixed(1)},1.0-wq.y/${H.toFixed(1)})).rgb;
 float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/max(mx,1e-3),L=dot(c,vec3(.2126,.7152,.0722));
 float green=smoothstep(.015,.11,(c.g-max(c.r,c.b))/max(mx,1e-3));
 float blue=smoothstep(.12,.3,(c.b-max(c.r,c.g))/max(mx,1e-3));
 float forest=green*(1.0-smoothstep(.035,.075,L));
 float grey=1.0-smoothstep(.12,.26,sat);
 float asph=grey*(1.0-smoothstep(.06,.12,L))*(1.0-green)*(1.0-blue);
 float pav=(1.0-green)*(1.0-asph)*(1.0-blue);
 float gr=green*(1.0-forest);
 gW=vec4(asph,gr,pav,forest);float gS=gW.x+gW.y+gW.z+gW.w;gW/=max(1e-3,gS);gW*=min(1.0,gS);
 gNear=1.0-smoothstep(45.0,80.0,distance(vWpO,cameraPosition));
 ${SITE&&!V7?`gNear=max(gNear,${DET.toFixed(2)}*(1.0-smoothstep(330.0,480.0,distance(vWpO,cameraPosition))));`:''}
 // masky OSM: vozovka = čistý asfalt (žiadne ploché autá), pod 3D stromom tráva (koruna nie dvakrát), voda farbou v4
 vec3 mk=texture2D(mMap,wq/vec2(${W.toFixed(1)},${H.toFixed(1)})).rgb;
 float ol=dot(oc,vec3(.2126,.7152,.0722));
 // fro-125: R = vzdialenostné pole vozovky (okraj pri 0,55, 0,09 / m) -> ostrý okraj s vyhladením na 1 px obrazovky;
 // asfalt neutrálne sivý (mierne studený proti teplému slnku), zo snímky len slabá zmena jasu, nie jej hnedý tón
 float rdAA=max(fwidth(mk.r)*.75,.012),road=smoothstep(.55-rdAA,.55+rdAA,mk.r);
 vec3 asp=vec3(.084,.088,.094)*(.93+.14*clamp(ol*4.0,0.0,1.0));
 oc=mix(oc,asp,road);
 // fro-121: pásmo pri príjazdoch — nezelené (autá, spevnené pásy) na asfalt, zeleň ostáva
 // len „autové“ pixely: sýta farba (lineárna sýtosť > 0,5; červené, modré autá) alebo veľmi svetlé (biele autá) — sivé chodníky a zeleň ostávajú
 {float zn=smoothstep(.12,.18,mk.r),veg=smoothstep(0.0,.012,oc.g-max(oc.r*1.02,oc.b));
  float omx=max(oc.r,max(oc.g,oc.b)),osat=(omx-min(oc.r,min(oc.g,oc.b)))/max(omx,1e-3),car=max(smoothstep(.45,.6,osat),smoothstep(.42,.55,ol))*(1.0-veg);
  oc=mix(oc,asp,zn*car*.9*(1.0-road));${QS.get('mkdbg')?'oc=mix(oc,vec3(1.,0.,1.),zn*.5);oc=mix(oc,vec3(0.,1.,1.),road*.5);':''}}
 oc=mix(oc,vec3(.058,.078,.036)*(.8+.6*clamp(ol*5.0,0.0,1.0)),smoothstep(.25,.6,mk.g)*.6);
 oc=mix(oc,vec3(.052,.12,.17),smoothstep(.3,.7,mk.b));
 // úplne zblízka (do ~30 m) je 50 cm/px rozmazané: primiešať farbu triedy z mapy v4 (dlažba, tráva, asfalt), PBR detail nižšie
 float gClose=1.0-smoothstep(10.0,32.0,distance(vWpO,cameraPosition));
 oc=mix(oc,mix(c,vec3(dot(c,vec3(.33))),.25)*1.05,gClose*.55*(1.0-smoothstep(.3,.7,mk.b)));
 diffuseColor.rgb*=oc;
 ${G?`if(gNear>0.0){
  gUv=vWpO.xz/vec2(3.2,3.2);float rot=vn2(vWpO.xz*.013)*6.283;gUv2=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*vWpO.xz/7.7+vec2(17.3,4.1);
  gK=smoothstep(.3,.7,vn2(vWpO.xz*.06+5.0));vec4 lm=mix(texture2D(gLum,gUv),texture2D(gLum,gUv2),gK*.7);
  float wS=gW.x+gW.y+gW.z+gW.w,d=dot(lm*2.0,gW)+(1.0-wS);
  diffuseColor.rgb*=mix(1.0,d,.75*gNear);}`:''}`)
   .replace('#include <opaque_fragment>',`
 // fro-116: tiene na zemi neutrálne — v tmavých tónoch (tieň zo snímky × tieň scény, svieti len modrá obloha HDRI) orezať modrú a mierne zosvetliť
 // fro-125: nie na vozovke — orezanie modrej robilo z tmavého asfaltu hnedý
 {float L=dot(outgoingLight,vec3(.2126,.7152,.0722)),k=(1.0-smoothstep(.015,.2,L))*(1.0-road),rg=(outgoingLight.r+outgoingLight.g)*.5;
  outgoingLight.b=mix(outgoingLight.b,min(outgoingLight.b,rg*.95),k);
  outgoingLight=mix(outgoingLight,vec3(L)*vec3(1.05,1.0,.9)*1.3,k*.5);}
 #include <opaque_fragment>`)
   .replace('#include <normal_fragment_maps>',G?`
 if(gNear>0.0){vec4 a=mix(texture2D(gN01,gUv),texture2D(gN01,gUv2),gK*.7),b=mix(texture2D(gN23,gUv),texture2D(gN23,gUv2),gK*.7);
  vec2 dn=(a.xy*2.0-1.0)*gW.x+(a.zw*2.0-1.0)*gW.y+(b.xy*2.0-1.0)*gW.z+(b.zw*2.0-1.0)*gW.w;
  vec3 nw=normalize(vec3(dn.x*.9,1.0,-dn.y*.9));
  normal=normalize(mix(normal,normalize((viewMatrix*vec4(nw,0.0)).xyz),.85*gNear));}`:'')};
 m.customProgramCacheKey=()=>'ortho_ground'+(G?'p':'')+(HI?'h':'')+(SITE?'s':'');return m}
// okolie: snímka 2,5 m/px do 1,5 km za okrajom, ďalej pôvodná krajina v4 a hmla
function skirtPatch(mat){if(!ok)return;const E=window.ORTHO.edge,M=E.m,prev=mat.onBeforeCompile;
 mat.onBeforeCompile=sh=>{prev&&prev(sh);sh.uniforms.eMap={value:ED||U[0].value};
  sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWpE=(modelMatrix*vec4(transformed,1.0)).xyz;').replace('void main','varying vec3 vWpE;\nvoid main');
  sh.fragmentShader='varying vec3 vWpE;uniform sampler2D eMap;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {vec2 q=(vWpE.xz+vec2(${(W/2+M).toFixed(1)},${(H/2+M).toFixed(1)}))/vec2(${(W+2*M).toFixed(1)},${(H+2*M).toFixed(1)});
  vec2 dd=min(q,1.0-q)*vec2(${(W+2*M).toFixed(1)},${(H+2*M).toFixed(1)});float ek=smoothstep(0.0,350.0,min(dd.x,dd.y));
  if(ek>0.0)diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(eMap,q).rgb,ek);}`)};
 const k=mat.customProgramCacheKey?mat.customProgramCacheKey():'';mat.customProgramCacheKey=()=>k+'_orthoE';mat.needsUpdate=true}
function done(){OVD=null;C&&C.ST&&(C.ST.orthoRoofs=ST_R.ortho+' projekcia / '+ST_R.tint+' tint',C.ST.roofSamples=SMP)}
return {init,on,roof,pitch,roofMat,ground,groundMat,skirtPatch,done,stream,res:()=>RES};
})();
;
/* fro-131 — bojisko zhora v9: zo snímky len FARBA a TRIEDA, všetko zblízka je generované a ostré.
   Dáta: v9/v9.js (window.RC_V9: farby a triedy striech, farebná mapa zeme 3 m/px) a v9/k_i_j.js (mapa tried zeme 0,5 m/px na dlaždicu).
   Zem: ostrá dlaždicová PBR textúra podľa triedy × farebný odtieň z farebnej mapy; hranice tried krátky prechod so šumom;
   cesty z geometrie OSM (maska vozovky) tou istou technikou. Strechy: PBR materiál podľa triedy × medián farby zo snímky.
   Pri oddialení (šírka záberu v mieste bodu 500 → 900 m) plynulé prelínanie na snímku (prehľad ortho_base 4096 px → 2400 × 2000)
   na zemi aj strechách. Zapína sa window.V9 (hra) — bez neho sa nič nemení (vzhľad v8). */
window.RC_V9G=(function(){'use strict';
const U={fw:{value:620},dt:{value:1500},f0:{value:500},f1:{value:900}};
let T3,C,W,H,FAR=null,COL=null,ROOF=null;const K={},KT={};
window.RC_V9K=(k,u)=>{K[k]=u};
const on=()=>!!(window.V9&&window.RC_V9);
// kamera hry: šírka záberu v cieli a vzdialenosť kamery od cieľa (fwl = fw × vzdialenosť bodu / vzdialenosť cieľa)
function setCam(fw,dt){U.fw.value=fw;U.dt.value=Math.max(1,dt)}
// prehľad snímky (už načítaný pre CPU mriežku) -> jedna textúra celej mapy pre prelínanie zeme aj striech
function far(c,im){if(!on())return;C=c;T3=c.T3;W=c.W;H=c.H;
 const cv=c.cvs(Math.round(W),Math.round(H)),g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,cv.width,cv.height);
 const t=new T3.CanvasTexture(cv);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(4,c.MAXANI);t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;
 try{c.R.initTexture(t);t.source.data={width:cv.width,height:cv.height};c.free(cv)}catch(e){}FAR=t}
// strecha budovy i: trieda materiálu a medián farby zo snímky (bez projekcie fotky)
const RMAT=['tile','tile','metal','shingle','gravel','green','metal'];
function roofOf(i,pitched){if(!on())return null;
 if(!ROOF){const s=atob(window.RC_V9.roof);ROOF=new Uint8Array(s.length);for(let k=0;k<s.length;k++)ROOF[k]=s.charCodeAt(k)}
 const o=i*4;if(o+3>=ROOF.length)return null;const r=ROOF[o],g=ROOF[o+1],b=ROOF[o+2],k=ROOF[o+3];
 let rmat=RMAT[k]||'gravel';if(!pitched&&(rmat==='tile'||rmat==='shingle'))rmat='membrane';if(pitched&&(rmat==='gravel'||rmat==='membrane'))rmat='metal';
 // snímka má zapečené slnko a opar: jemné vyrovnanie jasu k albedu materiálu (ako tint v7), sýtosť ponechať
 const ml=(r+g+b)/3,kk=Math.min(1.12,Math.max(.95,105/Math.max(30,ml)));
 const hex='#'+[r,g,b].map(v=>Math.round(Math.min(255,v*kk)).toString(16).padStart(2,'0')).join('');
 return {rmat,hex,cls:window.RC_V9.roofc[k]}}
function img(u){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('obrázok v9'));i.src=u})}
// zem: mapy tried dlaždíc (R8, najbližší bod — prechod rieši shader) + farebná mapa
async function ground(c,script,N){C=c;T3=c.T3;W=c.W;H=c.H;const meshes=[],t0=performance.now();
 const V=window.RC_V9,dir=(window.RC_ORTHO_DIR||'')+'v9/';
 {const im=await img(V.col);const t=new T3.Texture(im);t.colorSpace=T3.SRGBColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.magFilter=T3.LinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.needsUpdate=true;
  try{c.R.initTexture(t);t.source.data={width:im.width,height:im.height};im.src=''}catch(e){}COL=t;delete V.col}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=i+'_'+j;
  try{await script(dir+'k_'+k+'.js')}catch(e){c.ST.errors.push('v9: '+e.message);throw e}
  const im=await img(K[k]);delete K[k];
  const t=new T3.Texture(im);t.format=T3.RedFormat;t.colorSpace=T3.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T3.NearestFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.unpackAlignment=1;t.needsUpdate=true;
  try{c.R.initTexture(t);t.source.data={width:im.width,height:im.height};im.src=''}catch(e){}KT[j*N+i]=t;
  meshes.push({i,j,x0:W*i/N,y0:H*j/N,w:W/N,h:H/N});await c.tick()}
 c.ST.v9={ground:N*N+' dlaždíc tried '+V.kpx.join(' × ')+' px ('+V.px_m+' m/px), farby '+V.col_m+' m/px',ms:Math.round(performance.now()-t0),far:!!FAR};
 return meshes}
// farba a váhy detailu triedy (lineárne). gW = (asfalt, tráva, dlažba, lesná pôda) — kanály jasu PBR sady zeme
const GLSL=`
void v9cls(float c,vec3 tn,out vec3 a,out vec4 w){
 if(c<.5){a=tn;w=vec4(0.,1.,0.,0.);}
 else if(c<1.5){a=tn*.82;w=vec4(0.,.5,0.,.5);}
 else if(c<2.5){a=mix(vec3(.16,.115,.075),tn,.45);w=vec4(0.,0.,0.,1.);}
 else if(c<3.5){a=vec3(.084,.088,.094);w=vec4(1.,0.,0.,0.);}
 else if(c<4.5){a=mix(vec3(.30,.29,.265),tn,.35);w=vec4(0.,0.,1.,0.);}
 else if(c<5.5){a=mix(vec3(.34,.31,.26),tn,.3);w=vec4(0.,0.,.6,.4);}
 else if(c<6.5){a=vec3(.052,.12,.17);w=vec4(0.);}
 else if(c<7.5){a=tn;w=vec4(0.,.6,.4,0.);}
 else {a=vec3(.62,.62,.6);w=vec4(.4,0.,.6,0.);}
}
float v9k(sampler2D t,ivec2 p,ivec2 s){return floor(texelFetch(t,clamp(p,ivec2(0),s-1),0).r*255.0/16.0+.5);}`;
function mat(tile,lib,GLSL_NOISE,mask){const m=new T3.MeshStandardMaterial({color:0xffffff,roughness:.95,metalness:0});const G=lib&&lib.ground;
 // fro-135: skúška prekreslenej snímky (&scn=1|2) — v obdĺžniku obrázok namiesto zeme v9 (src/breal/scn.js)
 const SC=!!(window.RC_SCN&&RC_SCN.on());
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{kMap:{value:KT[tile.j*4+tile.i]},cMap:{value:COL},fMap:{value:FAR||COL},mMap:{value:mask},oRect:{value:new T3.Vector4(tile.x0,tile.y0,tile.w,tile.h)},
   uFw:U.fw,uDt:U.dt,uF0:U.f0,uF1:U.f1});
  if(G){sh.uniforms.gLum={value:G.lum};sh.uniforms.gN01={value:G.n01};sh.uniforms.gN23={value:G.n23}}
  if(SC)Object.assign(sh.uniforms,RC_SCN.groundUniforms(T3,W,H));
  sh.vertexShader='varying vec3 vWpO;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWpO=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vWpO;uniform sampler2D kMap,cMap,fMap,mMap;uniform vec4 oRect;uniform float uFw,uDt,uF0,uF1;'+(G?'uniform sampler2D gLum,gN01,gN23;':'')+'vec4 gW;vec2 gUv,gUv2;float gK,gGen,road;\n'+(SC?RC_SCN.GLSL_DECL:'')+(GLSL_NOISE||'')+GLSL+'\n'+sh.fragmentShader
  .replace('#include <map_fragment>',`
 vec2 wq=vWpO.xz+vec2(${(W/2).toFixed(1)},${(H/2).toFixed(1)});
 vec3 tn=texture2D(cMap,wq/vec2(${W.toFixed(1)},${H.toFixed(1)})).rgb;
 // trieda: ručný bilineárny prechod medzi 4 najbližšími bodmi mapy (0,5 m), poloha rozkmitaná šumom -> krátky, nepravidelný okraj
 vec2 kp=(wq-oRect.xy)*2.0;kp+=(vec2(vn2(wq*.7),vn2(wq*.7+vec2(5.3,1.7)))-.5)*1.6+(vec2(vn2(wq*3.1),vn2(wq*3.1+3.7))-.5)*.5;
 ivec2 ks=textureSize(kMap,0);vec2 kb=floor(kp-.5);vec2 kf=smoothstep(.15,.85,kp-.5-kb);ivec2 ki=ivec2(kb);
 vec3 a0,a1,a2,a3;vec4 w0,w1,w2,w3;
 v9cls(v9k(kMap,ki,ks),tn,a0,w0);v9cls(v9k(kMap,ki+ivec2(1,0),ks),tn,a1,w1);v9cls(v9k(kMap,ki+ivec2(0,1),ks),tn,a2,w2);v9cls(v9k(kMap,ki+ivec2(1,1),ks),tn,a3,w3);
 vec3 alb=mix(mix(a0,a1,kf.x),mix(a2,a3,kf.x),kf.y);gW=mix(mix(w0,w1,kf.x),mix(w2,w3,kf.x),kf.y);
 // makro variácia (proti opakovaniu): pomalý šum jasu a mierne teplejšia/studenšia tráva
 float mv=vn2(wq*.021)*.6+vn2(wq*.0063+9.1)*.4;alb*=.9+.2*mv;alb=mix(alb,alb*vec3(1.04,1.0,.92),gW.y*smoothstep(.4,.8,vn2(wq*.011+2.0))*.6);
 // masky OSM: vozovka (vzdialenostné pole, ostrý okraj) = asfalt tou istou PBR technikou; tráva pod 3D stromom; voda
 vec3 mk=texture2D(mMap,wq/vec2(${W.toFixed(1)},${H.toFixed(1)})).rgb;
 float rdAA=max(fwidth(mk.r)*.75,.012);road=smoothstep(.55-rdAA,.55+rdAA,mk.r);
 alb=mix(alb,vec3(.084,.088,.094),road);gW=mix(gW,vec4(1.,0.,0.,0.),road);
 alb=mix(alb,alb*.72,smoothstep(.25,.6,mk.g)*.5*(1.0-road));
 float wat=smoothstep(.3,.7,mk.b);alb=mix(alb,vec3(.052,.12,.17),wat);gW*=1.0-wat;
 // prelínanie na snímku podľa šírky záberu v mieste bodu
 float fwl=uFw*distance(vWpO,cameraPosition)/uDt;gGen=1.0-smoothstep(uF0,uF1,fwl);
 vec3 ph=texture2D(fMap,wq/vec2(${W.toFixed(1)},${H.toFixed(1)})).rgb;${SC?RC_SCN.GLSL_APPLY:''}
 diffuseColor.rgb*=mix(ph,alb,gGen);
 ${G?`if(gGen>0.0){
  gUv=vWpO.xz/vec2(3.2,3.2);float rot=vn2(vWpO.xz*.013)*6.283;gUv2=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*vWpO.xz/7.7+vec2(17.3,4.1);
  gK=smoothstep(.3,.7,vn2(vWpO.xz*.06+5.0));vec4 lm=mix(texture2D(gLum,gUv),texture2D(gLum,gUv2),gK*.7);
  float wS=gW.x+gW.y+gW.z+gW.w,d=dot(lm*2.0,gW)+(1.0-wS);
  diffuseColor.rgb*=mix(1.0,d,.8*gGen);}`:''}`)
  .replace('#include <normal_fragment_maps>',G?`
 if(gGen>0.0){vec4 a=mix(texture2D(gN01,gUv),texture2D(gN01,gUv2),gK*.7),b=mix(texture2D(gN23,gUv),texture2D(gN23,gUv2),gK*.7);
  vec2 dn=(a.xy*2.0-1.0)*gW.x+(a.zw*2.0-1.0)*gW.y+(b.xy*2.0-1.0)*gW.z+(b.zw*2.0-1.0)*gW.w;
  vec3 nw=normalize(vec3(dn.x*.9,1.0,-dn.y*.9));
  normal=normalize(mix(normal,normalize((viewMatrix*vec4(nw,0.0)).xyz),.85*gGen));}`:'')
  .replace('#include <opaque_fragment>',`
 // snímka (len pri oddialení) má zapečené tiene: v tmavých tónoch neutralizovať ako v8, generovaná zem nie
 {float L=dot(outgoingLight,vec3(.2126,.7152,.0722)),k=(1.0-smoothstep(.015,.2,L))*(1.0-road)*(1.0-gGen)${SC?'*(1.0-scK)':''},rg=(outgoingLight.r+outgoingLight.g)*.5;
  outgoingLight.b=mix(outgoingLight.b,min(outgoingLight.b,rg*.95),k);outgoingLight=mix(outgoingLight,vec3(L)*vec3(1.05,1.0,.9)*1.3,k*.5);}
 #include <opaque_fragment>`)};
 m.customProgramCacheKey=()=>'v9_ground'+(G?'p':'')+(SC?'_scn':'');return m}
// strechy: pri oddialení prelínanie PBR strechy na snímku (rovnaký prah ako zem)
function roofFar(m){if(!on()||!m||m.userData.v9far||!FAR)return m;m.userData.v9far=1;const prev=m.onBeforeCompile,pk=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):()=>'';
 m.onBeforeCompile=(sh,r)=>{if(prev)prev.call(m,sh,r);Object.assign(sh.uniforms,{fMap9:{value:FAR},uFw:U.fw,uDt:U.dt,uF0:U.f0,uF1:U.f1});
  sh.vertexShader='varying vec3 vWp9;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWp9=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vWp9;uniform sampler2D fMap9;uniform float uFw,uDt,uF0,uF1;\n'+sh.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
 {float fwl=uFw*distance(vWp9,cameraPosition)/uDt,kf=smoothstep(uF0,uF1,fwl);
  if(kf>0.0)diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(fMap9,(vWp9.xz+vec2(${(W/2).toFixed(1)},${(H/2).toFixed(1)}))/vec2(${W.toFixed(1)},${H.toFixed(1)})).rgb*1.12,kf);}`)};
 m.customProgramCacheKey=()=>pk()+'_v9far';m.needsUpdate=true;return m}
return {on,setCam,far,roofOf,ground,mat,roofFar,U,ready:()=>on()&&!!COL};
})();
;
/* fro-105 — budovy realistického náhľadu v2: rozmanité fasády, okná ako samostatná geometria, historické stavby bez okien.
   - Steny: materiál (omietka hladká / brizolit / tehla / kameň / lomový kameň / drevo / panel / plech / sklo / obklad) dlaždicovaný v metroch,
     farba z regionálnej palety (vertex color) + jemná odchýlka tónu.
   - Okná, dvere, výklady, strieľne, oblúkové okná kostolov = obdĺžniky z atlasu (8 × 4 bunky), rozmiestnené podľa dĺžky steny
     a variantu fasády (nie pravidelná mriežka cez celú stenu); štítové a spoločné (radová zástavba) steny bez okien.
   - Variant a farba sa vyberajú hashom z ID budovy; susedné budovy toho istého typu sa nesmú zhodovať (posun variantu).
   - Druh stavby z OSM (tags.js, build_tags.py): hrad/hradby/bašty/ruiny/veže/kostoly/komíny -> vlastné pravidlá, žiadna okenná mriežka.
   Súradnice: dáta x→, y↓ (m), svet X = x − W/2, Z = y − H/2, Y hore. */
window.RC_BUILD_BLD=function(C){
'use strict';
const {T3,G,W,H,RBLD,hAt,hash,ST,MAXANI,cvs}=C;
const TG=window.REAL_TAGS||{k:{},shop:[],mat:{},rs:{},rc:{},walls:[],parts:[],chim:[],zone:[],osm:{},why:{}};
const SHOP=new Set(TG.shop||[]);
const h2=(i,k)=>hash(i*131+k*7919);
const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))];

// ======================= textúry =======================
function noise(g,w,h,amp,seed,mono){const id=g.getImageData(0,0,w,h),d=id.data;let s=seed||1;
 for(let i=0;i<d.length;i+=4){s=(Math.imul(s,1664525)+1013904223)>>>0;const n=((s>>>8)/16777216-.5)*amp;
  if(mono!==false){d[i]=Math.max(0,Math.min(255,d[i]+n));d[i+1]=Math.max(0,Math.min(255,d[i+1]+n));d[i+2]=Math.max(0,Math.min(255,d[i+2]+n))}}
 g.putImageData(id,0,0)}
function blotch(g,S,n,a,seed,col){let s=seed;const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 for(let k=0;k<n;k++){const x=r()*S,y=r()*S,rr=4+r()*S*.12,gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,col||`rgba(0,0,0,${a})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-rr,y-rr,rr*2,rr*2)}}
function texOf(c,srgb){const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;t.anisotropy=MAXANI;if(srgb!==false)t.colorSpace=T3.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;return t}
const S=256;
// steny: [opakovanie u (m), opakovanie v (m)]
const WREP={plaster:[4,4],briz:[2.5,2.5],brick:[2,2],stone:[3,3],rubble:[3.2,3.2],wood:[3,3],panel:[6,0],clad:[4,4],glass:[3,0],tile:[2,2]};
function wallTex(k){const c=cvs(S,S),g=c.getContext('2d');
 if(k==='plaster'){g.fillStyle='#f4f4f2';g.fillRect(0,0,S,S);noise(g,S,S,10,3);blotch(g,S,10,.04,5);
  for(let x=0;x<S;x+=3){g.fillStyle=`rgba(0,0,0,${.012+((x*37)%7)/700})`;g.fillRect(x,0,1,S)}}
 else if(k==='briz'){g.fillStyle='#efefec';g.fillRect(0,0,S,S);noise(g,S,S,46,7);blotch(g,S,14,.05,9)}
 else if(k==='brick'){g.fillStyle='#cfc8c0';g.fillRect(0,0,S,S);const bh=S/26,bw=S/8;let s=11;
  for(let y=0,r=0;y<S;y+=bh,r++)for(let x=(r%2)*bw/2-bw;x<S;x+=bw){s=(Math.imul(s,1664525)+1013904223)>>>0;const v=s/4294967296;
   g.fillStyle=`rgb(${150+v*50|0},${70+v*28|0},${52+v*18|0})`;g.fillRect(x+1,y+1,bw-2,bh-2)}noise(g,S,S,22,13)}
 else if(k==='stone'){g.fillStyle='#b8b2a6';g.fillRect(0,0,S,S);let s=17;
  for(let y=0,r=0;y<S;y+=32,r++)for(let x=-(r%2)*24;x<S;){s=(Math.imul(s,1664525)+1013904223)>>>0;const w=36+(s>>>24)%40,v=(s&255)/255;
   g.fillStyle=`rgb(${196+v*36|0},${188+v*34|0},${172+v*30|0})`;g.fillRect(x+2,y+2,w-4,28);x+=w}
  noise(g,S,S,26,19);blotch(g,S,12,.07,21)}
 else if(k==='rubble'){g.fillStyle='#9a968d';g.fillRect(0,0,S,S);let s=23;
  for(let k2=0;k2<520;k2++){s=(Math.imul(s,1664525)+1013904223)>>>0;const x=(s>>>8)%S,y=(Math.imul(s,7)>>>8)%S,v=(s&255)/255,rw=7+(s>>>20)%12,rh=5+(s>>>16)%8;
   g.fillStyle=`rgb(${184+v*48|0},${181+v*46|0},${172+v*42|0})`;g.beginPath();g.ellipse(x,y,rw,rh,(v-.5)*.6,0,7);g.fill()}
  noise(g,S,S,30,29);blotch(g,S,16,.10,31)}
 else if(k==='wood'){g.fillStyle='#9a7650';g.fillRect(0,0,S,S);for(let x=0;x<S;x+=16){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,0,2,S);g.fillStyle=`rgba(255,255,255,${.04+(x%48)/900})`;g.fillRect(x+3,0,10,S)}noise(g,S,S,26,37)}
 else if(k==='panel'){g.fillStyle='#e8e6e0';g.fillRect(0,0,S,S);noise(g,S,S,20,41);blotch(g,S,8,.06,43);
  g.fillStyle='rgba(50,50,50,.45)';g.fillRect(0,0,S,3);g.fillRect(0,0,3,S);g.fillRect(S/2-1,0,2,S)}
 else if(k==='clad'){g.fillStyle='#e9eaea';g.fillRect(0,0,S,S);for(let x=0;x<S;x+=16){g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x,0,4,S);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x+5,0,3,S)}noise(g,S,S,10,47)}
 else if(k==='glass'){const gr=g.createLinearGradient(0,0,S*.3,S);gr.addColorStop(0,'#9db6c8');gr.addColorStop(.5,'#4e6577');gr.addColorStop(1,'#33434f');g.fillStyle=gr;g.fillRect(0,0,S,S);
  g.fillStyle='#c7ccd0';g.fillRect(0,0,S,6);g.fillRect(0,0,5,S);g.fillRect(S/2-2,0,4,S);g.fillStyle='rgba(30,36,40,.6)';g.fillRect(0,S*.78,S,S*.22)}
 else if(k==='tile'){g.fillStyle='#d9d6cf';g.fillRect(0,0,S,S);for(let y=0;y<S;y+=16)for(let x=0;x<S;x+=16){const v=((x*7+y*13)%11)/11;g.fillStyle=`rgb(${226+v*20|0},${224+v*20|0},${218+v*18|0})`;g.fillRect(x+1,y+1,14,14)}noise(g,S,S,8,53)}
 return texOf(c)}
// strechy: [opakovanie po hrebeni, po spáde]
const RREP={tile:[2.4,2.4],beaver:[2,2],metal:[3,3],shingle:[2.5,2.5],gravel:[4,4],membrane:[6,6],green:[4,4]};
function roofTexK(k){const c=cvs(S,S),g=c.getContext('2d');
 if(k==='tile'){g.fillStyle='#fff';g.fillRect(0,0,S,S);for(let y=0;y<S;y+=26){g.fillStyle='rgba(0,0,0,.34)';g.fillRect(0,y+21,S,5);g.fillStyle='rgba(255,255,255,.45)';g.fillRect(0,y,S,3);
   for(let x=(y/26)%2?0:13;x<S;x+=26){const gr=g.createLinearGradient(x,0,x+26,0);gr.addColorStop(0,'rgba(0,0,0,.14)');gr.addColorStop(.5,'rgba(255,255,255,.12)');gr.addColorStop(1,'rgba(0,0,0,.14)');g.fillStyle=gr;g.fillRect(x,y,26,21)}}
  noise(g,S,S,30,61);blotch(g,S,18,.12,63);blotch(g,S,6,0,65,'rgba(70,80,40,.18)')}
 else if(k==='beaver'){g.fillStyle='#fff';g.fillRect(0,0,S,S);for(let y=0,r=0;y<S;y+=20,r++)for(let x=(r%2)*10-10;x<S;x+=20){g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.ellipse(x+10,y+18,10,4,0,0,Math.PI);g.fill();g.fillStyle='rgba(0,0,0,.10)';g.fillRect(x,y,1,18)}
  noise(g,S,S,34,67);blotch(g,S,20,.14,69)}
 else if(k==='metal'){g.fillStyle='#f0f0f0';g.fillRect(0,0,S,S);for(let x=0;x<S;x+=32){g.fillStyle='rgba(0,0,0,.30)';g.fillRect(x,0,3,S);g.fillStyle='rgba(255,255,255,.45)';g.fillRect(x+3,0,2,S)}noise(g,S,S,10,71);blotch(g,S,8,.08,73)}
 else if(k==='shingle'){g.fillStyle='#e6e6e6';g.fillRect(0,0,S,S);let s=79;for(let y=0;y<S;y+=16)for(let x=-(y%32?16:0);x<S;x+=32){s=(Math.imul(s,1664525)+1013904223)>>>0;const v=(s&255)/255;g.fillStyle=`rgba(${v*60|0},${v*60|0},${v*60|0},.35)`;g.fillRect(x+1,y,30,14);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x,y+14,32,2)}noise(g,S,S,36,81)}
 else if(k==='gravel'){g.fillStyle='#d6d4ce';g.fillRect(0,0,S,S);noise(g,S,S,70,83);blotch(g,S,10,.10,85)}
 else if(k==='membrane'){g.fillStyle='#dcdcdc';g.fillRect(0,0,S,S);noise(g,S,S,16,87);for(let x=0;x<S;x+=64){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x,0,2,S)}blotch(g,S,14,.12,89)}
 else if(k==='green'){g.fillStyle='#8aa060';g.fillRect(0,0,S,S);noise(g,S,S,60,91);blotch(g,S,30,.15,93)}
 return texOf(c)}
// atlas okien: 8 × 4 buniek po 128 px
const AC=8,AR=4,AP=128;
const CELL={W_WHITE:0,W_SHUT_BR:1,W_SHUT_GR:2,W_HIST:3,W_HIST_DK:4,W_BROWN:5,W_ANTHR:6,W_PANEL:7,W_STAIR:8,SHOP_A:9,SHOP_B:10,SHOP_C:11,DOOR_WOOD:12,DOOR_GLASS:13,
 GAR1:14,GAR2:15,SLIT:16,ARCH:17,SKY:18,ATTIC:19,RIBBON:20,OFFICE:21,BELFRY:22,W_GREY:23,W_DOUBLE:24,BLIND:25};
function atlas(){const c=cvs(AC*AP,AR*AP),g=c.getContext('2d');g.fillStyle='#777';g.fillRect(0,0,c.width,c.height);
 const glass=(x,y,w,h,a,b)=>{const gr=g.createLinearGradient(x,y,x+w*.5,y+h);gr.addColorStop(0,a||'#7b90a3');gr.addColorStop(.5,b||'#2c3640');gr.addColorStop(1,'#1c2329');g.fillStyle=gr;g.fillRect(x,y,w,h);
  g.fillStyle='rgba(255,255,255,.10)';g.beginPath();g.moveTo(x,y+h*.15);g.lineTo(x+w*.45,y);g.lineTo(x+w*.7,y);g.lineTo(x,y+h*.5);g.fill()};
 const win=(ox,oy,o)=>{const m=o.m||10,x=ox+m,y=oy+m,w=AP-2*m,h=AP-2*m,f=o.f||'#ece9e2',fw=o.fw||6;
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(ox,oy,AP,AP);g.fillStyle=f;g.fillRect(x,y,w,h);glass(x+fw,y+fw,w-2*fw,h-2*fw,o.g0,o.g1);
  g.fillStyle=f;if(o.v!==0)for(let k=1;k<=(o.v||1);k++)g.fillRect(x+w*k/((o.v||1)+1)-fw/2,y,fw,h);for(let k=1;k<=(o.hz||0);k++)g.fillRect(x,y+h*k/((o.hz||0)+1)-fw/2,w,fw);
  if(o.sill!==false){g.fillStyle=o.sc||'#d8d4cc';g.fillRect(ox+4,oy+AP-8,AP-8,8)}};
 const cell=(i,f)=>{const ox=(i%AC)*AP,oy=Math.floor(i/AC)*AP;g.save();g.beginPath();g.rect(ox,oy,AP,AP);g.clip();f(ox,oy);g.restore()};
 cell(0,(x,y)=>win(x,y,{}));
 const shut=(x,y,col)=>{g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x,y,AP,AP);win(x+30,y,{m:6,fw:5});g.save();g.translate(0,0);
  for(const sx of [x,x+AP-30]){g.fillStyle=col;g.fillRect(sx,y+4,30,AP-8);g.fillStyle='rgba(0,0,0,.25)';for(let k=y+10;k<y+AP-8;k+=7)g.fillRect(sx+3,k,24,2)}g.restore()};
 cell(1,(x,y)=>shut(x,y,'#5b3a24'));cell(2,(x,y)=>shut(x,y,'#3e5e3a'));
 cell(3,(x,y)=>{g.fillStyle='#f3ede0';g.fillRect(x,y,AP,AP);g.fillStyle='rgba(0,0,0,.08)';g.fillRect(x+8,y+4,AP-16,12);win(x+12,y+18,{m:10,fw:5,hz:1,f:'#f4f1ea'});g.fillStyle='#f3ede0';g.fillRect(x,y,12,AP);g.fillRect(x+AP-12,y,12,AP)});
 cell(4,(x,y)=>win(x,y,{f:'#4a3626',fw:5,hz:2,v:1,g0:'#6f8496'}));
 cell(5,(x,y)=>win(x,y,{f:'#5a3d29',fw:7}));
 cell(6,(x,y)=>win(x,y,{f:'#34383b',fw:5,v:0,g0:'#8ea7ba'}));
 cell(7,(x,y)=>win(x,y,{v:2,fw:5,f:'#f1f1ee'}));
 cell(8,(x,y)=>{g.fillStyle='#e6e3dc';g.fillRect(x,y,AP,AP);glass(x+34,y+4,60,AP-8,'#9aaab6','#55636e');g.fillStyle='rgba(255,255,255,.5)';for(let k=y+10;k<y+AP;k+=14)g.fillRect(x+34,k,60,2)});
 const shop=(x,y,o)=>{g.fillStyle=o.f||'#2e3337';g.fillRect(x,y,AP,AP);g.fillStyle=o.sign||'#c8b46a';g.fillRect(x+4,y+4,AP-8,22);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x+14,y+10,AP-28,8);
  glass(x+6,y+32,AP-12,AP-38,'#a3b6c2','#3a4852');g.fillStyle='rgba(240,230,200,.18)';g.fillRect(x+10,y+AP-40,AP-20,30);g.fillStyle=o.f||'#2e3337';g.fillRect(x+AP/2-2,y+32,4,AP-38);
  if(o.aw){for(let k=0;k<8;k++){g.fillStyle=k%2?'#f2efe6':o.aw;g.fillRect(x+k*16,y+26,16,16)}}};
 cell(9,(x,y)=>shop(x,y,{}));cell(10,(x,y)=>shop(x,y,{aw:'#9c2b25',sign:'#e9e2cf',f:'#5b4636'}));cell(11,(x,y)=>shop(x,y,{f:'#b8bcbf',sign:'#2f4f6f'}));
 cell(12,(x,y)=>{g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x,y,AP,AP);g.fillStyle='#5d3e26';g.fillRect(x+10,y+8,AP-20,AP-8);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x+22,y+22,AP-44,38);g.fillRect(x+22,y+70,AP-44,46);g.fillStyle='#c9a64a';g.fillRect(x+AP-30,y+72,8,4)});
 cell(13,(x,y)=>{g.fillStyle='#2f3336';g.fillRect(x,y,AP,AP);glass(x+10,y+8,AP-20,AP-8,'#93a9b8','#2b3740');g.fillStyle='#2f3336';g.fillRect(x+AP/2-3,y,6,AP)});
 cell(14,(x,y)=>{g.fillStyle='#8e9295';g.fillRect(x,y,AP,AP);g.fillStyle='rgba(0,0,0,.25)';for(let k=y+6;k<y+AP;k+=16)g.fillRect(x+4,k,AP-8,3);g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x,y,AP,4)});
 cell(15,(x,y)=>{g.fillStyle='#6b5139';g.fillRect(x,y,AP,AP);g.fillStyle='rgba(0,0,0,.22)';for(let k=x+6;k<x+AP;k+=10)g.fillRect(k,y+4,3,AP-8)});
 cell(16,(x,y)=>{g.fillStyle='#a49d90';g.fillRect(x,y,AP,AP);g.fillStyle='#8a8478';g.fillRect(x+40,y+6,48,AP-12);g.fillStyle='#141618';g.fillRect(x+56,y+14,16,AP-28);g.fillRect(x+44,y+AP/2-6,40,10)});
 cell(17,(x,y)=>{g.fillStyle='#e9e4d8';g.fillRect(x,y,AP,AP);g.fillStyle='#3a4452';g.beginPath();g.moveTo(x+30,y+AP-6);g.lineTo(x+30,y+44);g.arc(x+64,y+44,34,Math.PI,0);g.lineTo(x+98,y+AP-6);g.fill();
  g.strokeStyle='rgba(200,190,160,.7)';g.lineWidth=3;for(let k=y+58;k<y+AP;k+=16){g.beginPath();g.moveTo(x+30,k);g.lineTo(x+98,k);g.stroke()}g.beginPath();g.moveTo(x+64,y+12);g.lineTo(x+64,y+AP);g.stroke()});
 cell(18,(x,y)=>{g.fillStyle='#3d3f42';g.fillRect(x,y,AP,AP);glass(x+10,y+10,AP-20,AP-20,'#9fb6c8','#3b4b58')});
 cell(19,(x,y)=>{g.fillStyle='rgba(0,0,0,0)';win(x,y,{v:0,m:14,fw:6})});
 cell(20,(x,y)=>{g.fillStyle='#5f666b';g.fillRect(x,y,AP,AP);glass(x+2,y+8,AP-4,AP-16,'#a5b4be','#47545e');g.fillStyle='#5f666b';for(let k=x;k<x+AP;k+=32)g.fillRect(k,y,4,AP);g.fillRect(x,y+AP/2-2,AP,4)});
 cell(21,(x,y)=>{g.fillStyle='#3d4a55';g.fillRect(x,y,AP,AP);glass(x,y+6,AP,AP-12,'#7f9fb8','#24323e');g.fillStyle='#3d4a55';for(let k=x;k<x+AP;k+=42)g.fillRect(k,y,3,AP)});
 cell(22,(x,y)=>{g.fillStyle='#d9d2c2';g.fillRect(x,y,AP,AP);g.fillStyle='#1d2024';g.beginPath();g.moveTo(x+34,y+AP-8);g.lineTo(x+34,y+46);g.arc(x+64,y+46,30,Math.PI,0);g.lineTo(x+94,y+AP-8);g.fill();
  g.fillStyle='rgba(120,100,70,.8)';for(let k=y+52;k<y+AP-8;k+=10)g.fillRect(x+36,k,56,4)});
 cell(23,(x,y)=>win(x,y,{f:'#8b9094',fw:6,v:1,hz:1}));
 cell(24,(x,y)=>win(x,y,{f:'#6e4b31',fw:7,v:1,hz:1,g0:'#8296a6'}));
 cell(25,(x,y)=>{g.fillStyle='#777';g.fillRect(x,y,AP,AP)});
 const t=new T3.CanvasTexture(c);t.colorSpace=T3.SRGBColorSpace;t.anisotropy=MAXANI;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;return t}
function cellUV(ci){const col=ci%AC,row=Math.floor(ci/AC),e=2/(AC*AP),f=2/(AR*AP);
 return [col/AC+e,(col+1)/AC-e,1-(row+1)/AR+f,1-row/AR-f]}

// ======================= palety (stredná Európa) =======================
const PAL={
 plaster:['#f3f0e7','#efe3c3','#e3c58c','#ecd88f','#e8bfae','#cfccc4','#c8d8b3','#bccdd9','#efc79f','#dfd0b2','#f6f1df','#d8c6a6'],
 hist:['#dcae63','#e9d07f','#dda592','#abc49c','#f1ebdf','#aac0d2','#cf9370','#e6d6b4','#c7b28b','#e0b9b4'],
 panel:['#bfbcb3','#c9c5ba','#b4b2ac','#d0c9b6','#c2c4c2'],
 insul:['#e8cb72','#a3c6a3','#e6aa80','#abc6de','#d8d3c6','#e9a6a1','#c9b8d8','#efe0a8'],
 ind:['#c3c5c4','#b5bbbf','#cfc6b3','#a7b0b6','#8e9aa1','#c9c1aa'],
 shop:['#eceae6','#e0e3e5','#d6d8da','#f2ede2','#cfd3d2']};
const RPAL={tile:['#a24b2e','#8d3d28','#b35a35','#6b3a2a','#4b403b','#7a4630','#9a5537'],beaver:['#9b4a32','#7e3b2a','#a85a3c'],metal:['#3a3c3f','#6b2c24','#4d5a4a','#5a5d61','#7a3f2d'],
 shingle:['#3b3a3a','#5a3a2e','#6e3328','#4a4e52'],gravel:['#a8a49b','#9a978f','#b2ada2'],membrane:['#4e4f52','#5d5e60','#6a6b6c'],green:['#6a844d'],copper:['#5f9079','#4f806a','#6a9a82']};
const _c=new T3.Color();
function rgbJ(hex,i,k){_c.set(hex);const m=(k==null?1:k)*(0.93+h2(i,91)*.12),hs=(h2(i,92)-.5)*.03;
 return [Math.min(1,_c.r*m*(1+hs)),Math.min(1,_c.g*m),Math.min(1,_c.b*m*(1-hs))]}
const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];

// ======================= varianty fasád =======================
// wall materiál, win bunka, ww/wh rozmer okna (m), ax os okna (m), pal paleta, shut pravdepodobnosť okeníc
const VAR={
 house:[{wall:'plaster',win:'W_WHITE',ww:1.2,wh:1.35,ax:3.2,pal:'plaster'},{wall:'briz',win:'W_SHUT_BR',ww:1.9,wh:1.3,ax:3.4,pal:'plaster'},
  {wall:'plaster',win:'W_BROWN',ww:1.4,wh:1.4,ax:3.0,pal:'plaster'},{wall:'brick',win:'W_WHITE',ww:1.2,wh:1.45,ax:3.2,pal:null},
  {wall:'briz',win:'W_DOUBLE',ww:1.5,wh:1.5,ax:3.4,pal:'plaster'},{wall:'plaster',win:'W_ANTHR',ww:1.9,wh:1.6,ax:3.8,pal:'plaster'},
  {wall:'tile',win:'W_GREY',ww:1.4,wh:1.4,ax:3.2,pal:null},{wall:'plaster',win:'W_SHUT_GR',ww:1.8,wh:1.3,ax:3.4,pal:'plaster'},{wall:'wood',win:'W_BROWN',ww:1.0,wh:1.2,ax:2.8,pal:null}],
 old:[{wall:'plaster',win:'W_HIST',ww:1.3,wh:2.0,ax:3.4,pal:'hist'},{wall:'plaster',win:'W_HIST_DK',ww:1.1,wh:1.8,ax:3.2,pal:'hist'},
  {wall:'plaster',win:'W_DOUBLE',ww:1.2,wh:1.75,ax:3.6,pal:'hist'},{wall:'brick',win:'W_HIST_DK',ww:1.1,wh:1.9,ax:3.0,pal:null},
  {wall:'stone',win:'W_HIST_DK',ww:1.0,wh:1.6,ax:3.4,pal:null},{wall:'plaster',win:'W_SHUT_BR',ww:2.0,wh:1.7,ax:3.8,pal:'hist'},
  {wall:'briz',win:'W_HIST',ww:1.2,wh:1.9,ax:3.3,pal:'hist'},{wall:'plaster',win:'W_WHITE',ww:1.2,wh:1.8,ax:3.5,pal:'hist'}],
 panel:[{wall:'panel',win:'W_PANEL',ww:2.2,wh:1.5,ax:3.0,pal:'panel',bal:'pasy'},{wall:'panel',win:'W_WHITE',ww:1.5,wh:1.5,ax:3.6,pal:'panel',bal:'raster'},
  {wall:'plaster',win:'W_PANEL',ww:2.2,wh:1.5,ax:3.0,pal:'insul',bal:'raster'},{wall:'plaster',win:'W_WHITE',ww:1.5,wh:1.5,ax:3.6,pal:'insul',bal:'pasy'},
  {wall:'briz',win:'W_GREY',ww:1.8,wh:1.5,ax:3.0,pal:'panel',bal:'pasy'}],
 shop:[{wall:'glass',win:null,pal:'shop'},{wall:'plaster',win:'OFFICE',ww:0,wh:1.5,ax:3,pal:'shop',ribbon:1},{wall:'plaster',win:'W_ANTHR',ww:1.8,wh:1.6,ax:3.0,pal:'plaster'},
  {wall:'tile',win:'W_GREY',ww:2.2,wh:1.6,ax:3.2,pal:null},{wall:'clad',win:'OFFICE',ww:0,wh:1.2,ax:3,pal:'shop',ribbon:1}],
 ind:[{wall:'clad',win:'RIBBON',ww:0,wh:1.4,ax:3,pal:'ind',ribbon:1,high:1},{wall:'brick',win:'W_HIST_DK',ww:1.6,wh:2.6,ax:4.5,pal:null},
  {wall:'panel',win:'RIBBON',ww:0,wh:1.6,ax:3,pal:'panel',ribbon:1,high:1},{wall:'plaster',win:'W_GREY',ww:1.8,wh:1.4,ax:5,pal:'ind'},{wall:'clad',win:'W_GREY',ww:2.4,wh:1.2,ax:6,pal:'ind'}],
 garage:[{wall:'plaster',pal:'plaster'},{wall:'brick',pal:null},{wall:'briz',pal:'panel'},{wall:'clad',pal:'ind'}]};
const NAM=[1100,1000];
function grp(b){const k=TG.k[b.i];if(k)return 'spec';const c=b.cls,y=b.year||0;
 if(c===0)return 'house';if(c===2)return 'old';if(c===3)return 'ind';if(c===5)return 'church';if(c===6)return 'garage';
 if(c===1)return y&&y<1946?'old':'panel';
 if(c===4)return y&&y<1946?'old':'shop';
 return y&&y<1946?'old':b.h>13?'panel':y>1990?'shop':(b.h>8?'shop':'house')}

// ======================= pomocná geometria =======================
// fro-107: rastúce Float32 polia namiesto JS polí (pamäť pri stavbe: 4 B namiesto 8+ B na číslo)
class FA{constructor(){this.a=new Float32Array(4096);this.length=0}
 push(){const n=arguments.length;if(this.length+n>this.a.length){const b=new Float32Array(Math.max(this.a.length*2,this.length+n));b.set(this.a);this.a=b}
  for(let i=0;i<n;i++)this.a[this.length++]=arguments[i]}
 out(){return this.a.slice(0,this.length)}}
const BK={};const bk=k=>BK[k]||(BK[k]={p:new FA(),u:new FA(),c:new FA()});
function tri(B,a,b,c,ua,ub,uc,ca,cb,cc,n){
 const e1x=b[0]-a[0],e1y=b[1]-a[1],e1z=b[2]-a[2],e2x=c[0]-a[0],e2y=c[1]-a[1],e2z=c[2]-a[2];
 const cx=e1y*e2z-e1z*e2y,cy=e1z*e2x-e1x*e2z,cz=e1x*e2y-e1y*e2x;
 if(Math.abs(cx)+Math.abs(cy)+Math.abs(cz)<1e-9)return;
 if(cx*n[0]+cy*n[1]+cz*n[2]<0){[b,c]=[c,b];[ub,uc]=[uc,ub];[cb,cc]=[cc,cb]}
 B.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);B.u.push(ua[0],ua[1],ub[0],ub[1],uc[0],uc[1]);
 B.c.push(ca[0],ca[1],ca[2],cb[0],cb[1],cb[2],cc[0],cc[1],cc[2])}
function quad(B,a,b,c,d,ua,ub,uc,ud,ca,cb,cc,cd,n){tri(B,a,b,c,ua,ub,uc,ca,cb,cc,n);tri(B,a,c,d,ua,uc,ud,ca,cc,cd,n)}
function quadC(B,a,b,c,d,ua,ub,uc,ud,col,n){quad(B,a,b,c,d,ua,ub,uc,ud,col,col,col,col,n)}
// kváder: stred (x,y dát), y0..y1, rozmery su (po smere ux,uy) × sv, materiál B, UV v metroch
function box(B,x,y,ux,uy,su,sv,y0,y1,col,noTop){const vx=-uy,vy=ux,P=[];
 for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])P.push([x+ux*su/2*a+vx*sv/2*b-W/2,y+uy*su/2*a+vy*sv/2*b-H/2]);
 for(let i=0;i<4;i++){const A=P[i],Cc=P[(i+1)%4],dx=Cc[0]-A[0],dz=Cc[1]-A[1],l=Math.hypot(dx,dz)||1,n=[dz/l,0,-dx/l];
  const cx=(A[0]+Cc[0])/2-(x-W/2),cz=(A[1]+Cc[1])/2-(y-H/2);if(n[0]*cx+n[2]*cz<0){n[0]=-n[0];n[2]=-n[2]}
  quadC(B,[A[0],y0,A[1]],[Cc[0],y0,Cc[1]],[Cc[0],y1,Cc[1]],[A[0],y1,A[1]],[0,y0/3],[l/3,y0/3],[l/3,y1/3],[0,y1/3],col,n)}
 if(!noTop)quadC(B,[P[0][0],y1,P[0][1]],[P[1][0],y1,P[1][1]],[P[2][0],y1,P[2][1]],[P[3][0],y1,P[3][1]],[0,0],[su/3,0],[su/3,sv/3],[0,sv/3],col,[0,1,0])}
function clip(P,nx,ny,k){const out=[],n=P.length;
 for(let i=0;i<n;i++){const A=P[i],Bv=P[(i+1)%n],da=nx*A.x+ny*A.y-k,db=nx*Bv.x+ny*Bv.y-k;
  if(da>=0&&db>=0)out.push(A);
  else if(da>=0&&db<0){const t=da/(da-db);out.push(A);out.push({x:A.x+(Bv.x-A.x)*t,y:A.y+(Bv.y-A.y)*t,b:false,e:A.e})}
  else if(da<0&&db>=0){const t=da/(da-db);out.push({x:A.x+(Bv.x-A.x)*t,y:A.y+(Bv.y-A.y)*t,b:A.b,e:A.e})}}
 const o2=[];for(const p of out){const l=o2[o2.length-1];if(!l||Math.abs(l.x-p.x)+Math.abs(l.y-p.y)>1e-4)o2.push(p)}
 if(o2.length>1){const f=o2[0],l=o2[o2.length-1];if(Math.abs(l.x-f.x)+Math.abs(l.y-f.y)<=1e-4)o2.pop()}
 return o2}
function inset(pts,d){const N=pts.length,out=[];
 for(let i=0;i<N;i++){const a=pts[(i-1+N)%N],b=pts[i],c=pts[(i+1)%N];
  let n1x=b[1]-a[1],n1y=-(b[0]-a[0]),l1=Math.hypot(n1x,n1y)||1;n1x/=l1;n1y/=l1;
  let n2x=c[1]-b[1],n2y=-(c[0]-b[0]),l2=Math.hypot(n2x,n2y)||1;n2x/=l2;n2y/=l2;
  let mx=n1x+n2x,my=n1y+n2y,lm=Math.hypot(mx,my);if(lm<1e-6){mx=n1x;my=n1y;lm=1}mx/=lm;my/=lm;
  const k=Math.max(.35,mx*n1x+my*n1y),dd=Math.min(d/k,d*2.5);out.push([b[0]-mx*dd,b[1]-my*dd])}
 return out}
// fro-223: odsadenie obrysu pre strechu roof 3 — d z priemernej šírky krídla (2·plocha/obvod), platné len ak odsadený
// obrys zachová smer hrán a nepretína sa (inak menšie d, nakoniec null = plochá strecha)
function segX(a,b,c,d){const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0}
function insetRoof(pts,tp,maxH){const N=pts.length;let A=0,L=0;for(let i=0;i<N;i++){const a=pts[i],c=pts[(i+1)%N];A+=a[0]*c[1]-c[0]*a[1];L+=Math.hypot(c[0]-a[0],c[1]-a[1])}
 A=Math.abs(A)/2;let d=Math.min(6,.46*(2*A/Math.max(L,1)),maxH/tp);
 for(let t=0;t<4&&d>=.9;t++,d*=.6){const I=inset(pts,d);let ok=true,B=0;
  for(let i=0;i<N&&ok;i++){const a=pts[i],c=pts[(i+1)%N],ia=I[i],ic=I[(i+1)%N];B+=ia[0]*ic[1]-ic[0]*ia[1];
   if((c[0]-a[0])*(ic[0]-ia[0])+(c[1]-a[1])*(ic[1]-ia[1])<=0)ok=false}
  if(!ok||B<=0)continue;
  for(let i=0;i<N&&ok;i++)for(let j=i+2;j<N;j++){if(i===0&&j===N-1)continue;if(segX(I[i],I[(i+1)%N],I[j],I[(j+1)%N])){ok=false;break}}
  if(ok)return {I,d}}
 return null}
function norm(p){let n=p.length/2;if(n>3&&Math.abs(p[0]-p[n*2-2])+Math.abs(p[1]-p[n*2-1])<.05)n--;
 let pts=[];for(let i=0;i<n;i++){const x=p[i*2],y=p[i*2+1],l=pts[pts.length-1];if(!l||Math.abs(l[0]-x)+Math.abs(l[1]-y)>.05)pts.push([x,y])}
 if(pts.length<3)return null;let A=0;for(let i=0;i<pts.length;i++){const a=pts[i],c=pts[(i+1)%pts.length];A+=a[0]*c[1]-c[0]*a[1]}
 if(Math.abs(A)<1)return null;if(A<0)pts.reverse();return {pts,area:Math.abs(A)/2}}
function pip(x,y,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}

// ======================= príprava: polygóny, mriežka susedov, varianty =======================
const POL=RBLD.map(b=>norm(b.p));
const GC=25,GW=Math.ceil(W/GC)+1,GRID=new Map();
const BB=POL.map((P,i)=>{if(!P)return null;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of P.pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}
 for(let gx=Math.floor(x0/GC);gx<=Math.floor(x1/GC);gx++)for(let gy=Math.floor(y0/GC);gy<=Math.floor(y1/GC);gy++){const k=gy*GW+gx;let a=GRID.get(k);if(!a)GRID.set(k,a=[]);a.push(i)}
 return [x0,y0,x1,y1,(x0+x1)/2,(y0+y1)/2]});
function inOther(x,y,self){const a=GRID.get(Math.floor(y/GC)*GW+Math.floor(x/GC));if(!a)return -1;
 for(const j of a){if(j===self)continue;const b=BB[j];if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;if(pip(x,y,POL[j].pts))return j}return -1}
// fro-223: podiel pôdorysu P (vzorky ~1 m, najviac ~maxN) ležiaci v iných budovách (len indexy < lim) a najvyššia z nich
function covBy(P,self,lim,maxN){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of P.pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}
 const st=Math.max(.8,Math.sqrt(P.area/(maxN||150)));let n=0,k=0,hm=0;
 for(let y=y0+st/2;y<y1;y+=st)for(let x=x0+st/2;x<x1;x+=st){if(!pip(x,y,P.pts))continue;n++;const a=GRID.get(Math.floor(y/GC)*GW+Math.floor(x/GC));if(!a)continue;
  for(const j of a){if(j===self||j>=lim)continue;const b=BB[j];if(!b||x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;if(pip(x,y,POL[j].pts)){k++;hm=Math.max(hm,RBLD[j].h||0);break}}}
 return {f:n?k/n:0,h:hm,n}}
// varianty: hash z ID, susedia (do 30 m, rovnaký typ) nesmú mať rovnaký variant ani farbu
const VARI=new Int16Array(RBLD.length).fill(-1),COLI=new Int16Array(RBLD.length).fill(-1),GRP=RBLD.map(grp);
function palOf(g,v){const V=VAR[g]&&VAR[g][v];return V&&V.pal?PAL[V.pal]:null}
for(let i=0;i<RBLD.length;i++){const g=GRP[i],L=VAR[g];if(!L||!BB[i])continue;
 let v=Math.floor(h2(i,1)*L.length);if(TG.mat[i]==='wood'&&g==='house')v=8;else if(g==='house'&&v===8)v=Math.floor(h2(i,2)*8);
 const nb=new Set();const b=BB[i];
 for(let gx=Math.floor((b[4]-30)/GC);gx<=Math.floor((b[4]+30)/GC);gx++)for(let gy=Math.floor((b[5]-30)/GC);gy<=Math.floor((b[5]+30)/GC);gy++){const a=GRID.get(gy*GW+gx);if(a)for(const j of a)if(j<i&&GRP[j]===g&&Math.hypot(BB[j][4]-b[4],BB[j][5]-b[5])<30)nb.add(j)}
 let c=0;for(let t=0;t<L.length;t++){const vv=(v+t)%L.length;if(g==='house'&&vv===8&&TG.mat[i]!=='wood')continue;
  const P=palOf(g,vv);c=P?Math.floor(h2(i,3)*P.length):0;let ok=true;
  for(const j of nb)if(VARI[j]===vv){ok=false;break}
  if(!ok&&P){for(let s=0;s<P.length;s++){const cc=(c+s)%P.length;let ok2=true;for(const j of nb)if(VARI[j]===vv&&COLI[j]===cc){ok2=false;break}if(ok2){c=cc;ok=true;break}}}
  if(ok||t===L.length-1){v=vv;break}}
 VARI[i]=v;COLI[i]=c}
window.RC_VARS={vari:VARI,coli:COLI,grp:GRP,neigh:(i,r)=>{const b=BB[i],o=[];if(!b)return o;for(let j=0;j<RBLD.length;j++)if(j!==i&&BB[j]&&GRP[j]===GRP[i]&&Math.hypot(BB[j][4]-b[4],BB[j][5]-b[5])<(r||30))o.push(j);return o}};

// ======================= fro-110: detaily fasád v bunkách LOD (160 m) =======================
// rímsy, parapety, šambrány, odkvapové rúry, presah strechy — kreslia sa len do ~240 m od kamery (realism.js lodTick)
const DCELL=160,DET=new Map();
const DSINK={p:{push(){}},u:{push(){}},c:{push(){}}};
function dbk(x,y){if(window.V7)return DSINK;const k=Math.floor(x/DCELL)+'_'+Math.floor(y/DCELL);let B=DET.get(k);if(!B)DET.set(k,B={p:new FA(),u:new FA(),c:new FA(),x:(Math.floor(x/DCELL)+.5)*DCELL,y:(Math.floor(y/DCELL)+.5)*DCELL});return B}
// pás pred stenou e (od t0 po t1, výška y0..y1, presah d od steny)
function band(B,e,t0,t1,y0,y1,d,col,noTop){const tm=(t0+t1)/2;box(B,e.ax+e.dx*tm+e.dy*d/2,e.ay+e.dy*tm-e.dx*d/2,e.dx,e.dy,t1-t0,d,y0,y1,col,noTop)}
// ======================= počítadlá do reportu =======================
const CNT={win:0,doors:0,shopw:0,slits:0,arch:0,balc:0,chim:0,sky:0,tech:0,merlon:0,sill:0,cornice:0,pipe:0,frame:0,canopy:0,spec:{},noWinSpec:[],facV:new Set(),roofV:new Set()};
ST.bld2=CNT;

// ======================= okná na stenách =======================
const WINB=bk('win');
// evidencia buniek atlasu na budovu (kontrola: historické stavby bez okennej mriežky)
let CURB=-1;const WCELL=new Map();
function winQ(ax,ay,dx,dy,t0,t1,y0,y1,cell,col){if(CURB>=0){let st=WCELL.get(CURB);if(!st)WCELL.set(CURB,st={});st[cell]=(st[cell]||0)+1}const n=[dy,0,-dx],o=.06,uv=cellUV(CELL[cell]);col=col||[1,1,1];
 const A=[ax+dx*t0+dy*o-W/2,y0,ay+dy*t0-dx*o-H/2],B=[ax+dx*t1+dy*o-W/2,y0,ay+dy*t1-dx*o-H/2];
 quadC(WINB,A,B,[B[0],y1,B[2]],[A[0],y1,A[2]],[uv[0],uv[2]],[uv[1],uv[2]],[uv[1],uv[3]],[uv[0],uv[3]],col,n)}

// ======================= hlavný stavač budovy =======================
// o: {wall, col, hTot, roof, pitch, rmat, rcol, par, merlon, noRoof, deco(edge), topJit, base}
// fro-121: smer hrebeňa ako v shell() (uhol z dát, otočený na dlhšiu os)
function longAng(b,pts){let cx=0,cy=0;for(const q of pts){cx+=q[0];cy+=q[1]}cx/=pts.length;cy/=pts.length;let an=(b.ang||0)*Math.PI/180;
 const ext=(ux,uy)=>{let a=1e9,bb=-1e9,c=1e9,d=-1e9;for(const q of pts){const du=(q[0]-cx)*ux+(q[1]-cy)*uy,dv=-(q[0]-cx)*uy+(q[1]-cy)*ux;a=Math.min(a,du);bb=Math.max(bb,du);c=Math.min(c,dv);d=Math.max(d,dv)}return [a,bb,c,d]};
 const e=ext(Math.cos(an),Math.sin(an));if((e[3]-e[2])>(e[1]-e[0])*1.05)an+=Math.PI/2;return an}
function shell(b,P,o){
 const pts=P.pts,N=pts.length;let cx=0,cy=0,gmin=1e9,gs=0;
 for(const q of pts){cx+=q[0];cy+=q[1];const g=hAt(q[0],q[1]);gmin=Math.min(gmin,g);gs+=g}
 cx/=N;cy/=N;const gmean=gs/N,base=gmin-.6;
 const hTot=Math.max(1,o.hTot);
 let an=(b.ang||0)*Math.PI/180,ux=Math.cos(an),uy=Math.sin(an);
 const ext=(ux,uy)=>{let a=1e9,bb=-1e9,c=1e9,d=-1e9;for(const q of pts){const du=(q[0]-cx)*ux+(q[1]-cy)*uy,dv=-(q[0]-cx)*uy+(q[1]-cy)*ux;a=Math.min(a,du);bb=Math.max(bb,du);c=Math.min(c,dv);d=Math.max(d,dv)}return [a,bb,c,d]};
 let e=ext(ux,uy);if((e[3]-e[2])>(e[1]-e[0])*1.05){an+=Math.PI/2;ux=Math.cos(an);uy=Math.sin(an);e=ext(ux,uy)}
 const uc=(e[0]+e[1])/2,vc=(e[2]+e[3])/2,hU=(e[1]-e[0])/2,hV=(e[3]-e[2])/2;
 let roof=o.noRoof?0:o.roof|0;if(hV<1.2&&roof!==3)roof=0;
 // fro-223: roof 3 = valba z odsadenia obrysu (dvorové bloky z OSM relácií, ľubovoľný nekonvexný tvar): obrys na odkvape,
 // obrys odsadený dovnútra o d vo výške odkvap + d·tg sklonu, plochý vrch — bez lámania podľa obdĺžnika okolo budovy
 let IN=null,d3=0;const tp3=Math.tan((o.pitch||40)*Math.PI/180);
 if(roof===3){const r3=insetRoof(pts,tp3,Math.min(o.roofMax||Math.max(hTot*.6,3),o.roofCap||16,Math.max(.6,hTot-2.4)));if(r3){IN=r3.I;d3=r3.d}else roof=0}
 let roofH=roof===3?d3*tp3:roof?hV*Math.tan((o.pitch||35)*Math.PI/180):0;roofH=Math.min(roofH,o.roofMax||Math.max(hTot*.6,3),o.roofCap||16);
 let wallH=hTot-roofH;if(wallH<2.4&&!o.noRoof){wallH=2.4;roofH=roof?Math.max(.6,hTot-2.4):0}
 const tanp=roof&&roof!==3?roofH/hV:0,eave=gmean+wallH;
 const f=(x,y)=>{if(!roof)return 0;const du=(x-cx)*ux+(y-cy)*uy-uc,dv=-(x-cx)*uy+(y-cy)*ux-vc;
  return roof===1?Math.max(0,tanp*(hV-Math.abs(dv))):Math.max(0,tanp*Math.min(hV-Math.abs(dv),hU-Math.abs(du)))};
 const Lh=(a,bv,k)=>{const nx=a*ux-bv*uy,ny=a*uy+bv*ux;return [nx,ny,k+nx*cx+ny*cy+a*uc+bv*vc]};
 const P0=pts.map((q,i)=>({x:q[0],y:q[1],b:true,e:i}));
 let regs=[];
 if(roof===1)regs=[{h:[Lh(0,1,0)],face:'v'},{h:[Lh(0,-1,0)],face:'v'}];
 else if(roof===2){const c=hV-hU;regs=[{h:[Lh(0,1,0),Lh(-1,1,c),Lh(1,1,c)],face:'v'},{h:[Lh(0,-1,0),Lh(-1,-1,c),Lh(1,-1,c)],face:'v'},
  {h:[Lh(1,0,0),Lh(1,-1,-c),Lh(1,1,-c)],face:'u'},{h:[Lh(-1,0,0),Lh(-1,-1,-c),Lh(-1,1,-c)],face:'u'}]}
 else regs=[{h:[],face:'f'}];
 const RBk=bk('r_'+(o.rmat||'membrane')),rr=RREP[o.rmat]||[4,4],rc=o.rcol,WB=bk('w_'+o.wall),wr=WREP[o.wall]||[4,4];
 const par=roof?0:(o.par!=null?o.par:(hTot>6?.55:.25));
 const wcol=o.col,dark=mul(wcol,.55),sok=o.sokel;
 const cosP=roof?Math.cos(Math.atan(tanp)):1;
 const jit=(x,y)=>o.topJit?(hash(Math.round(x*7)*31+Math.round(y*7))-.5)*o.topJit:0;
 const edges=[];let tris=0;
 for(const R of regs){
  let Pp=P0;for(const hh of R.h){Pp=clip(Pp,hh[0],hh[1],hh[2]);if(Pp.length<3)break}
  if(Pp.length<3)continue;
  if(!o.noRoof&&roof!==3){const ct=Pp.map(q=>new T3.Vector2(q.x,q.y));let tr=[];try{tr=T3.ShapeUtils.triangulateShape(ct,[])}catch(err){tr=[]}
   const V=Pp.map(q=>[q.x-W/2,eave+f(q.x,q.y)+(roof?0:.02),q.y-H/2]);
   const U=Pp.map(q=>{const du=(q.x-cx)*ux+(q.y-cy)*uy,dv=-(q.x-cx)*uy+(q.y-cy)*ux;return roof?(R.face==='v'?[du/rr[0],dv/cosP/rr[1]]:[dv/rr[0],du/cosP/rr[1]]):[q.x/rr[0],q.y/rr[1]]});
   for(const t of tr){tri(RBk,V[t[0]],V[t[1]],V[t[2]],U[t[0]],U[t[1]],U[t[2]],rc,rc,rc,[0,1,0]);tris++}}
  for(let i=0;i<Pp.length;i++){const a=Pp[i];if(!a.b)continue;const c=Pp[(i+1)%Pp.length];
   const dx=c.x-a.x,dy=c.y-a.y,len=Math.hypot(dx,dy);if(len<.05)continue;
   const nrm=[dy/len,0,-dx/len];
   const ta=eave+f(a.x,a.y)+par+jit(a.x,a.y),tc=eave+f(c.x,c.y)+par+jit(c.x,c.y);
   const sa=Math.min(ta-.05,hAt(a.x,a.y)+(sok?sok.h:.5)),sc2=Math.min(tc-.05,hAt(c.x,c.y)+(sok?sok.h:.5));
   const ox=pts[a.e][0],oy=pts[a.e][1],u0=Math.hypot(a.x-ox,a.y-oy),u1=u0+len;
   const vv=y=>wr[1]?(y-gmean)/wr[1]:(y-gmean)/(o.fh||3);
   const A0=[a.x-W/2,base,a.y-H/2],C0=[c.x-W/2,base,c.y-H/2],Am=[a.x-W/2,sa,a.y-H/2],Cm=[c.x-W/2,sc2,c.y-H/2],At=[a.x-W/2,ta,a.y-H/2],Ct=[c.x-W/2,tc,c.y-H/2];
   if(sok){const SB=bk('w_'+sok.wall),sr=WREP[sok.wall];quadC(SB,A0,C0,Cm,Am,[u0/sr[0],base/sr[1]],[u1/sr[0],base/sr[1]],[u1/sr[0],sc2/sr[1]],[u0/sr[0],sa/sr[1]],sok.col,nrm)}
   else quad(WB,A0,C0,Cm,Am,[u0/wr[0],vv(base)],[u1/wr[0],vv(base)],[u1/wr[0],vv(sc2)],[u0/wr[0],vv(sa)],dark,dark,wcol,wcol,nrm);
   quad(WB,Am,Cm,Ct,At,[u0/wr[0],vv(sa)],[u1/wr[0],vv(sc2)],[u1/wr[0],vv(tc)],[u0/wr[0],vv(ta)],wcol,wcol,wcol,wcol,nrm);tris+=4;
   // pôvodná hrana obrysu (zlúčená cez regióny strechy): dĺžka, či je štítová (vyššia ako odkvap)
   edges.push({ax:a.x,ay:a.y,cx:c.x,cy:c.y,len,dx:dx/len,dy:dy/len,gable:roof===1&&Math.max(ta,tc)>eave+par+.8,e:a.e});
  }
 }
 // fro-223: strecha z odsadenia — šikmé pásy od odkvapu k odsadenému obrysu + plochý vrch
 if(roof===3){const N3=pts.length,top=eave+roofH,sl=Math.hypot(d3,roofH);
  for(let i=0;i<N3;i++){const j=(i+1)%N3,a=pts[i],c=pts[j],ia=IN[i],ic=IN[j],ex=c[0]-a[0],ey=c[1]-a[1],L=Math.hypot(ex,ey);if(L<.05)continue;
   const dx=ex/L,dy=ey/L,nrm=[dy*.6,1,-dx*.6],pu=q=>((q[0]-a[0])*dx+(q[1]-a[1])*dy)/rr[0],v1=sl/rr[1];
   quad(RBk,[a[0]-W/2,eave,a[1]-H/2],[c[0]-W/2,eave,c[1]-H/2],[ic[0]-W/2,top,ic[1]-H/2],[ia[0]-W/2,top,ia[1]-H/2],[0,0],[L/rr[0],0],[pu(ic),v1],[pu(ia),v1],rc,rc,rc,rc,nrm);tris+=2}
  const ct=IN.map(q=>new T3.Vector2(q[0],q[1]));let tr=[];try{tr=T3.ShapeUtils.triangulateShape(ct,[])}catch(err){tr=[]}
  const V=IN.map(q=>[q[0]-W/2,top,q[1]-H/2]),U=IN.map(q=>[q[0]/rr[0],q[1]/rr[1]]);
  for(const t of tr){tri(RBk,V[t[0]],V[t[1]],V[t[2]],U[t[0]],U[t[1]],U[t[2]],rc,rc,rc,[0,1,0]);tris++}}
 // atika plochej strechy
 if(!roof&&par>0&&!o.noRoof){const I=inset(pts,.28),top=eave+par,pc=mul(wcol,.8);
  for(let i=0;i<N;i++){const j=(i+1)%N,a=pts[i],c=pts[j],ia=I[i],ic=I[j];
   const dx=c[0]-a[0],dy=c[1]-a[1],len=Math.hypot(dx,dy)||1,inw=[-dy/len,0,dx/len];
   quad(WB,[ia[0]-W/2,eave,ia[1]-H/2],[ic[0]-W/2,eave,ic[1]-H/2],[ic[0]-W/2,top,ic[1]-H/2],[ia[0]-W/2,top,ia[1]-H/2],[0,0],[1,0],[1,.1],[0,.1],pc,pc,wcol,wcol,inw);
   quadC(WB,[a[0]-W/2,top,a[1]-H/2],[c[0]-W/2,top,c[1]-H/2],[ic[0]-W/2,top,ic[1]-H/2],[ia[0]-W/2,top,ia[1]-H/2],[0,0],[1,0],[1,0],[0,0],pc,[0,1,0])}}
 return {tris,edges,eave,wallH,gmean,base,cx,cy,ux,uy,uc,vc,hU,hV,roof,roofH,f,par,pts,rc};
}

// zlúčiť rozdelené kúsky hrán (regióny strechy) do pôvodných hrán obrysu
function mergeEdges(E,pts){const M=new Map();for(const e of E){let m=M.get(e.e);if(!m){const a=pts[e.e],c=pts[(e.e+1)%pts.length],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1;
  m={ax:a[0],ay:a[1],len:l,dx:dx/l,dy:dy/l,gable:false,e:e.e};M.set(e.e,m)}if(e.gable)m.gable=true}return [...M.values()]}

// rozloženie okien: n okien na stenu (podľa dĺžky), rovnomerne s okrajmi
function slots(len,ax,ww,max,minEdge){const n=Math.max(0,Math.min(max,Math.floor((len-2*(minEdge||.8))/ax)));if(!n)return [];
 const st=len/n,o=[];for(let k=0;k<n;k++)o.push(st*(k+.5));return o}

// ======================= bežné budovy =======================
function stdBuilding(b,P,i,scnCol){
 // fro-223: skupina bez variantov fasády (spec = castle/ruins/monument v pokrytí scn) → staré mesto, variant 0
 const g=VAR[GRP[i]]||!F223?GRP[i]:'old';if(F223&&(VARI[i]<0||!VAR[g][VARI[i]]))VARI[i]=0;if(F223&&COLI[i]<0)COLI[i]=0;
 const V=VAR[g][VARI[i]],pal=V.pal?PAL[V.pal]:null;
 const wallMat=scnCol?'plaster':TG.mat[i]==='wood'?'wood':TG.mat[i]==='brick'?'brick':TG.mat[i]==='stone'?'stone':V.wall;
 const col=scnCol?scnCol:pal?rgbJ(pal[COLI[i]%pal.length],i):rgbJ(wallMat==='brick'?'#ffffff':wallMat==='wood'?'#f0e6da':'#f4f2ee',i,.97);
 CNT.facV.add(g+':'+VARI[i]);
 const hTot=Math.max(2.6,b.h||6);
 // strecha: tvar z dát / OSM, materiál a farba podľa typu a hashu
 let roof=b.roof|0;const rs=TG.rs[i];if(rs==='flat'||rs==='skillion')roof=0;else if(rs==='gabled')roof=1;else if(rs==='hipped'||rs==='pyramidal'||rs==='half-hipped')roof=2;
 // fro-223: kúsok budovy z OSM relácie (fro-212; dvorový blok, často nekonvexný) — šikmá strecha z odsadenia obrysu namiesto
 // plochej (v scn vyzerala ako hranol pod snímkou šikmej strechy) alebo sedla/valby z obdĺžnika (lámala sa); &f223=0 = po starom
 const REL=F223&&TG.rel&&TG.rel[i]&&g!=='garage'&&rs!=='flat'&&rs!=='skillion'&&(roof>0||!!rs||g==='old'||g==='house'||g==='church');
 if(REL){roof=3;RC_F223.rel3++}
 // fro-121 (v8): bez tvaru v OSM rozhodne snímka — dve polovice s rozdielnym jasom = sedlová strecha (škridla), inak plochá
 let PG=null;if(!REL&&!rs&&roof===0&&g!=='garage'&&window.RC_ORTHO&&RC_ORTHO.pitch){PG=RC_ORTHO.pitch(P,pip,longAng(b,P.pts));if(PG&&PG.gable){roof=1;CNT.gableOrtho=(CNT.gableOrtho||0)+1}}
 const pitch=roof===2?(rs==='pyramidal'?45:30+h2(i,5)*10):g==='old'?42+h2(i,5)*8:g==='house'?35+h2(i,5)*10:28;
 let rmat;const r6=h2(i,6);
 if(roof){rmat=g==='old'?(r6<.55?'tile':r6<.8?'beaver':'metal'):g==='house'?(r6<.5?'tile':r6<.72?'metal':r6<.9?'shingle':'beaver'):g==='ind'||g==='garage'?(r6<.6?'metal':'tile'):(r6<.5?'tile':'metal')}
 else rmat=g==='garage'||g==='house'?'membrane':g==='panel'?(r6<.6?'membrane':'gravel'):(r6<.45?'gravel':r6<.9?'membrane':'green');
 // farba strechy: OSM roof:colour (data.js bc), inak regionálna paleta materiálu
 let rpal=RPAL[rmat],rhex=RC_BC[i]?b.rcol:pick(rpal,h2(i,7));
 // fro-113: strecha zo snímky — nízka budova = priama zvislá projekcia, vysoká/posunutá = tint PBR materiálu priemernou farbou
 if(PG&&PG.gable&&!window.V9){rmat=PG.red||PG.sat>.15?'tile':'metal';rhex=PG.hex;CNT.orthoRoof=(CNT.orthoRoof||0)+1}
 if(scnCol){rmat='scn';rhex='#ffffff'}
 else if(window.RC_ORTHO&&window.RC_ORTHO.on()){const O=window.RC_ORTHO.roof(P,roof,hTot,pip,i);if(O){rmat=O.rmat;rhex=O.hex;CNT.orthoRoof=(CNT.orthoRoof||0)+1}}
 const rcol=rgbJ(rhex,i+5,1);CNT.roofV.add(rmat+':'+rhex);
 const sokel=g==='garage'?null:{wall:g==='panel'||g==='shop'||g==='ind'?'panel':'stone',h:g==='old'?.9:.55,col:g==='panel'||g==='ind'?rgbJ('#8f8d88',i):rgbJ(g==='old'?'#b9b0a0':'#8e877c',i)};
 // výška z EUBUCCO/GHSL je po hrebeň: strecha najviac ~40 % (domy 50 %), inak by zjedla podlažia
 const S_=shell(b,P,{wall:wallMat,col,hTot,roof,pitch,rmat,rcol,sokel,fh:3,roofMax:Math.max(1.5,hTot*(g==='house'?.5:.38))});
 const E=mergeEdges(S_.edges,S_.pts);
 const floors=Math.max(1,Math.round(S_.wallH/(g==='old'?3.6:g==='ind'?4.5:3))),fh=S_.wallH/floors;
 // spoločné steny (radová zástavba): bod 0,7 m pred stenou leží v inej budove -> slepá stena
 for(const e of E){const mx=e.ax+e.dx*e.len/2+e.dy*.7,my=e.ay+e.dy*e.len/2-e.dx*.7;e.blind=inOther(mx,my,i)>=0;
  if(!e.blind&&e.len>6){const m2=inOther(e.ax+e.dx*e.len*.2+e.dy*.7,e.ay+e.dy*e.len*.2-e.dx*.7,i)>=0&&inOther(e.ax+e.dx*e.len*.8+e.dy*.7,e.ay+e.dy*e.len*.8-e.dx*.7,i)>=0;if(m2)e.blind=true}}
 const open=E.filter(e=>!e.blind&&e.len>=2.2);
 if(g==='garage'){const L=open.sort((a,b)=>b.len-a.len)[0];if(L&&L.len>2.4){const n=Math.max(1,Math.floor(L.len/3));for(let k=0;k<n;k++){const t=L.len/n*(k+.5);winQ(L.ax,L.ay,L.dx,L.dy,t-1.2,t+1.2,S_.gmean+.02,S_.gmean+Math.min(2.2,S_.wallH-.2),VARI[i]%2?'GAR2':'GAR1');CNT.doors++}}return S_}
 const shopGF=g!=='house'&&g!=='panel'&&(SHOP.has(i)||((g==='old'||g==='shop')&&Math.hypot(BB[i][4]-NAM[0],BB[i][5]-NAM[1])<330&&h2(i,8)<.75));
 // vchod: najdlhšia otvorená stena (u domov), stredná os
 const main=open.slice().sort((a,b)=>b.len-a.len)[0];
 const y0=S_.gmean;
 for(const e of open){
  const isMain=e===main;
  // fro-223: kostol v pokrytí scn (ako stará budova) bez mriežky okien podlaží — hladké steny lodí
  if(V.win===null||F223&&(TG.k[i]==='church'||GRP[i]==='church')){continue}
  // rodinné domy a staré mesto: 1–3 okná na stenu podľa dĺžky; štítové steny 1 okno v podkroví, bez mriežky
  const maxW=g==='house'?(e.len<5?1:e.len<9?2:3):g==='old'?99:99;
  for(let fl=0;fl<floors;fl++){
   const fy=y0+fl*fh;
   if(fl===0&&shopGF&&e.len>4.5){const n=Math.max(1,Math.floor((e.len-1.5)/4));const cell=pick(['SHOP_A','SHOP_B','SHOP_C'],h2(i,9+e.e));
    for(let k=0;k<n;k++){const t=e.len/n*(k+.5),w=Math.min(3.2,e.len/n-.7);if(k===Math.floor(n/2)&&isMain){winQ(e.ax,e.ay,e.dx,e.dy,t-.6,t+.6,fy+.02,fy+2.3,'DOOR_GLASS');CNT.doors++}else{winQ(e.ax,e.ay,e.dx,e.dy,t-w/2,t+w/2,fy+.15,fy+Math.min(fh-.25,3.0),cell);CNT.shopw++}}continue}
   if(V.ribbon){if(e.len<4)continue;const yb=V.high?fy+fh-V.wh-.4:fy+fh*.32;winQ(e.ax,e.ay,e.dx,e.dy,.6,e.len-.6,yb,yb+V.wh,V.win);CNT.win++;continue}
   const ax=V.ax*(.9+h2(i,11)*.25);
   let sl=slots(e.len,ax,V.ww,maxW,g==='house'?.9:.7);
   if(g==='house'&&e.gable&&fl>0)sl=sl.slice(0,1);
   const dIdx=isMain&&fl===0?Math.floor(sl.length/2):-1;
   for(let k=0;k<sl.length;k++){const t=sl[k];
    if(k===dIdx){const dc=g==='panel'||g==='shop'?'DOOR_GLASS':(h2(i,12)<.5?'DOOR_WOOD':'DOOR_GLASS');winQ(e.ax,e.ay,e.dx,e.dy,t-.55,t+.55,fy+.02,fy+2.15,dc);CNT.doors++;
     // fro-110: strieška nad vchodom (panelák/obchod betónová 2,6 × 1,4 m, rodinný dom 1,6 × 0,9 m), schodík pred dverami
     {const big=g==='panel'||g==='shop',cw=big?2.6:1.6,cd=big?1.4:.9,cb=bk('w_panel');band(cb,e,t-cw/2,t+cw/2,fy+2.38,fy+2.54,cd,big?[.72,.71,.68]:mul(col,.85));
      band(cb,e,t-.9,t+.9,fy-.3,fy+.02,.9,[.66,.65,.62]);CNT.canopy++}continue}
    // rodinné domy: nie každá os má okno (vynechanie podľa hashu) — žiadna pravidelná mriežka
    if(g==='house'&&sl.length>1&&h2(i*7+e.e,k+fl*5)<.18)continue;
    let cell=V.win,ww=V.ww,wh=V.wh;
    if(g==='panel'&&e===E.find(x=>x.len===Math.max(...open.map(o=>o.len)))&&k%5===2&&fl>0){cell='W_STAIR';ww=1.1;wh=fh*.9;winQ(e.ax,e.ay,e.dx,e.dy,t-ww/2,t+ww/2,fy-fh*.5+.05,fy-fh*.5+wh,cell);CNT.win++;continue}
    const wb=fy+(fl===0&&g==='old'?1.1:Math.max(.75,(fh-wh)*.55)),wt=Math.min(fy+fh-.25,wb+wh);
    winQ(e.ax,e.ay,e.dx,e.dy,t-ww/2,t+ww/2,wb,wt,cell);CNT.win++;
    // fro-110: parapet (plech/kameň, presah 12 cm), pri starých domoch šambrána (svetlejší rám okolo okna) a nadokenná rímsa
    // pamäť (rozpočet 1,5 GB): parapety len rodinné a staré domy; paneláky/obchody majú tenký plech, z diaľky neviditeľný
    if(g==='house'||g==='old'){const DB=dbk(e.ax+e.dx*t,e.ay+e.dy*t),sc_=g==='old'?mul(col,1.08):[.8,.79,.76];
     band(DB,e,t-ww/2-.06,t+ww/2+.06,wb-.07,wb-.01,.13,sc_,true);CNT.sill++;
     if(g==='old'){const fc=[Math.min(1,col[0]*1.12+.04),Math.min(1,col[1]*1.12+.04),Math.min(1,col[2]*1.12+.04)];
      band(DB,e,t-ww/2-.16,t-ww/2,wb-.01,wt+.05,.04,fc,true);band(DB,e,t+ww/2,t+ww/2+.16,wb-.01,wt+.05,.04,fc,true);
      band(DB,e,t-ww/2-.24,t+ww/2+.24,wt+.05,wt+.2,.1,fc);CNT.frame++}}}
  }
  // fro-110: korunná rímsa a kordónová rímsa (staré mestské domy), presah strechy + odkvapové rúry (domy so šikmou strechou)
  {const DB=dbk(e.ax+e.dx*e.len/2,e.ay+e.dy*e.len/2),rc2=mul(col,1.06);
   if(g==='old'&&!e.gable){band(DB,e,-.12,e.len+.12,S_.eave-.5,S_.eave-.06,.32,rc2);band(DB,e,-.06,e.len+.06,S_.eave-.66,S_.eave-.5,.16,rc2);
    if(floors>1)band(DB,e,0,e.len,y0+fh-.12,y0+fh+.1,.14,rc2);CNT.cornice++}
   if(S_.roof&&(g==='house'||g==='old')&&!e.gable&&e.len>3){
    if(g==='house'){band(DB,e,-.35,e.len+.35,S_.eave-.14,S_.eave,.5,mul(S_.rc||[.5,.3,.25],.75))}
    // žľab a 1–2 zvodové rúry
    const pc=g==='house'&&h2(i,51)<.5?[.36,.24,.17]:[.5,.5,.49];band(DB,e,-.2,e.len+.2,S_.eave-.02,S_.eave+.1,.16,pc);
    for(const tt of e.len>9?[.25,e.len-.25]:[h2(i,52+e.e)<.5?.25:e.len-.25]){band(DB,e,tt-.05,tt+.05,y0-.1,S_.eave,.14,pc,true);CNT.pipe++}}}
  // štít: jedno okno v podkroví (len niekedy)
  if(e.gable&&S_.roofH>2.6&&(g==='house'||g==='old')&&h2(i,13+e.e)<.6){const t=e.len/2,yb=S_.eave+.5;winQ(e.ax,e.ay,e.dx,e.dy,t-.45,t+.45,yb,yb+Math.min(1.1,S_.roofH*.4),'ATTIC');CNT.win++}
 }
 // paneláky: balkóny / lodžie (pásy alebo raster) na dlhých stenách
 if(g==='panel'&&floors>=3){const balB=bk('w_panel'),bcol=pick([[.92,.9,.86],[.8,.82,.84],rgbJ(pick(PAL.insul,h2(i,14)),i)],h2(i,15));
  const longs=open.filter(e=>e.len>12).sort((a,b)=>b.len-a.len).slice(0,1+(h2(i,16)<.5?1:0));
  for(const e of longs){const nx=e.dy,ny=-e.dx;
   for(let fl=1;fl<floors;fl++){const fy=y0+fl*fh;
    if(V.bal==='pasy'){const segs=Math.max(1,Math.floor(e.len/14));for(let s=0;s<segs;s++){const t0=e.len/segs*s+1.2,t1=e.len/segs*(s+1)-1.2;if(t1-t0<3)continue;const tm=(t0+t1)/2,L=t1-t0;
      box(balB,e.ax+e.dx*tm+nx*.65,e.ay+e.dy*tm+ny*.65,e.dx,e.dy,L,1.3,fy-.05,fy+.12,bcol);box(balB,e.ax+e.dx*tm+nx*1.28,e.ay+e.dy*tm+ny*1.28,e.dx,e.dy,L,.08,fy+.12,fy+1.05,bcol,false);CNT.balc++}}
    else{const sl=slots(e.len,V.ax*2,2,99,1.2);for(let k=0;k<sl.length;k++){if((k+fl)%2)continue;const t=sl[k];box(balB,e.ax+e.dx*t+nx*.6,e.ay+e.dy*t+ny*.6,e.dx,e.dy,3.0,1.2,fy-.05,fy+.12,bcol);
      box(balB,e.ax+e.dx*t+nx*1.16,e.ay+e.dy*t+ny*1.16,e.dx,e.dy,3.0,.08,fy+.12,fy+1.05,bcol);CNT.balc++}}}}}
 // strešná výbava: komíny (rodinné domy), strešné okná (náhodne), technika na plochých strechách
 if(S_.roof&&(g==='house'||g==='old')){const nC=g==='house'?1+(h2(i,17)<.35?1:0):1+(h2(i,17)<.5?1:0);
  for(let k=0;k<nC;k++){const du=S_.uc+(h2(i,18+k)-.5)*S_.hU*1.2,dv=S_.vc+(h2(i,20+k)-.5)*S_.hV*.5,x=S_.cx+S_.ux*du-S_.uy*dv,y=S_.cy+S_.uy*du+S_.ux*dv;
   const top=S_.eave+S_.f(x,y);box(bk('w_'+(h2(i,22)<.5?'brick':'plaster')),x,y,S_.ux,S_.uy,.55,.55,top-1,S_.eave+S_.roofH+.7,h2(i,22)<.5?[1,1,1]:mul(col,.9));CNT.chim++}
  if(S_.roof===1&&h2(i,23)<.45&&S_.hU>3){const side=h2(i,24)<.5?1:-1,dv=side*S_.hV*.45,n2=1+(h2(i,25)<.4?1:0);
   for(let k=0;k<n2;k++){const du=S_.uc+(k-(n2-1)/2)*2.2,pt=(a,c)=>{const x=S_.cx+S_.ux*a-S_.uy*c,y=S_.cy+S_.uy*a+S_.ux*c;return [x-W/2,S_.eave+S_.f(x,y)+.04,y-H/2]};
    const uv=cellUV(CELL.SKY),q0=pt(du-.4,S_.vc+dv-.55*side),q1=pt(du+.4,S_.vc+dv-.55*side),q2=pt(du+.4,S_.vc+dv+.55*side),q3=pt(du-.4,S_.vc+dv+.55*side);
    quadC(WINB,q0,q1,q2,q3,[uv[0],uv[2]],[uv[1],uv[2]],[uv[1],uv[3]],[uv[0],uv[3]],[1,1,1],[0,1,0]);CNT.sky++}}}
 if(!S_.roof&&(g==='panel'||g==='shop'||g==='ind')&&P.area>150){const tb=bk('w_panel'),tc=[.6,.6,.58],top=S_.eave+.02;
  if(g==='panel'){const n=Math.max(1,Math.round(S_.hU*2/16));for(let k=0;k<n;k++){const du=S_.uc+(k-(n-1)/2)*16,x=S_.cx+S_.ux*du-S_.uy*S_.vc,y=S_.cy+S_.uy*du+S_.ux*S_.vc;box(tb,x,y,S_.ux,S_.uy,3.4,2.8,top,top+2.6,tc);CNT.tech++}}
  const nA=2+Math.floor(h2(i,26)*4);for(let k=0;k<nA;k++){const du=S_.uc+(h2(i,27+k)-.5)*S_.hU*1.4,dv=S_.vc+(h2(i,33+k)-.5)*S_.hV*1.2,x=S_.cx+S_.ux*du-S_.uy*dv,y=S_.cy+S_.uy*du+S_.ux*dv;
   if(pip(x,y,P.pts)){box(tb,x,y,S_.ux,S_.uy,1+h2(i,40+k),.8,top,top+.9,[.7,.71,.7]);CNT.tech++}}}
 return S_}
const RC_BC=(C.RC&&C.RC.bc)||{};

// ======================= historické a špeciálne stavby (bez okennej mriežky) =======================
// svetlý vápenec (Trenčiansky hrad), omietnutý kameň
// fro-110: teplý sivookrový vápenec/pieskovec (nie sivomodrá tehla)
const STONE=['#cdbf9f','#c3b392','#d4c7a9','#bcad8d','#c9b896'],CASTLE_PL=['#eadfc6','#efe4cc','#e0d3b6'];
function addMerlons(ax,ay,cx2,cy2,yA,yC,nIn,th){const dx=cx2-ax,dy=cy2-ay,len=Math.hypot(dx,dy);if(len<1.6)return;const ux=dx/len,uy=dy/len,n=Math.floor(len/1.8);
 const B=bk('w_rubble'),col=rgbJ('#b9aa8a',Math.round(ax*13+ay));
 for(let k=0;k<n;k++){const t=(k+.5)*len/n,x=ax+ux*t+(nIn?nIn[0]:0)*th/2,y=ay+uy*t+(nIn?nIn[1]:0)*th/2,yb=yA+(yC-yA)*t/len;box(B,x,y,ux,uy,.95,th,yb-.05,yb+1.0,col);CNT.merlon++}}
function special(b,P,i,k){
 CNT.spec[k]=(CNT.spec[k]||0)+1;CNT.noWinSpec.push(i);
 const r=h2(i,1),rs=TG.rs[i]||'';
 if(k==='church'){
  // loď: nižšie steny, strmá strecha; veža na západnom konci (kratší obrys -> bez veže)
  const big=P.area>160&&RBLD[i].h>12;
  const naveH=big?Math.min(16,Math.max(9,(b.h||14)*.55)):Math.max(5,Math.min(10,b.h||7));
  const rhex=b.rcol&&RC_BC[i]?b.rcol:pick(['#8d3d28','#4b403b','#5f9079','#6b3a2a'],r);
  const S_=shell(b,P,{wall:h2(i,2)<.3?'stone':'plaster',col:rgbJ(pick(['#f3eee2','#efe5cc','#e9dfc6'],h2(i,3)),i),hTot:naveH+(P.area>160?9:5),roof:1,pitch:52,rmat:rhex==='#5f9079'?'metal':'tile',rcol:rgbJ(rhex,i),roofCap:14,roofMax:12,
   sokel:{wall:'stone',h:1.0,col:rgbJ('#b9b0a0',i)}});
  const E=mergeEdges(S_.edges,S_.pts);
  // vysoké úzke oblúkové okná na dlhých stenách (nie mriežka)
  for(const e of E){if(e.gable||e.len<6)continue;const n=Math.max(1,Math.floor((e.len-3)/5.5));for(let q=0;q<n;q++){const t=e.len/n*(q+.5);winQ(e.ax,e.ay,e.dx,e.dy,t-.75,t+.75,S_.gmean+S_.wallH*.32,S_.gmean+S_.wallH*.85,'ARCH');CNT.arch++}}
  if(big){const west=S_.ux>0?-1:1,ts=Math.min(9,S_.hV*1.6,S_.hU*.6),du=S_.uc+west*(S_.hU-ts/2),x=S_.cx+S_.ux*du-S_.uy*S_.vc,y=S_.cy+S_.uy*du+S_.ux*S_.vc;
   const th=Math.max(b.h||0,S_.wallH+S_.roofH+12,30);tower(x,y,S_.ux,S_.uy,ts,ts,S_.base,S_.gmean+th*.74,S_.gmean+th,h2(i,4)<.5?'onion':'spire',rgbJ(rhex==='#5f9079'?rhex:pick(['#5f9079','#3f3f42','#6b3a2a'],h2(i,5)),i),i)}
  return S_}
 if(k==='chimney'){const S_=shell(b,P,{wall:'brick',col:[1,1,1],hTot:b.h||25,roof:0,rmat:'membrane',rcol:[.3,.3,.3],par:.3});return S_}
 if(k==='tower'){
  const tall=(b.h||8)>9||rs==='pyramidal';const pyr=rs==='pyramidal'||(rs!=='round'&&rs!=='flat'&&h2(i,6)<.5&&tall);
  const plast=TG.why[i]==='historic=city_gate'||TG.why[i]==='building=transformer_tower';
  const S_=shell(b,P,{wall:plast?'plaster':'rubble',col:plast?rgbJ('#efe6d2',i):rgbJ(pick(STONE,r),i),hTot:Math.max(6,b.h||10)+(pyr?Math.min(10,Math.sqrt(P.area)*1.1):0),roof:pyr?2:0,pitch:62,
   rmat:'tile',rcol:rgbJ(b.rcol&&RC_BC[i]?b.rcol:'#5e3a2a',i),roofCap:18,roofMax:14,par:pyr?0:1.0,sokel:null});
  const E=mergeEdges(S_.edges,S_.pts);
  // len strieľne (úzke okná) — 1 na stenu na podlažie, ob podlažie; pri building=tower malé okno navrchu
  const fl=Math.max(1,Math.floor(S_.wallH/3.2));
  for(const e of E){if(e.len<2.5)continue;for(let q=1;q<fl;q+=2){const yb=S_.gmean+q*3.2+.6;winQ(e.ax,e.ay,e.dx,e.dy,e.len/2-.22,e.len/2+.22,yb,yb+1.3,'SLIT');CNT.slits++}}
  if(!pyr){for(const e of E)addMerlons(e.ax,e.ay,e.ax+e.dx*e.len,e.ay+e.dy*e.len,S_.eave+1.0,S_.eave+1.0,[-e.dy,e.dx],.6)}
  if(!plast&&S_.wallH>=12)towerDetail(S_,E,pyr,i);
  return S_}
 if(k==='ruins'){
  const hh=Math.max(.5,Math.min(7,b.h||4));const S_=shell(b,P,{wall:'rubble',col:rgbJ(pick(STONE,r),i,.92),hTot:hh,roof:0,noRoof:P.area>50,par:0,topJit:hh>1.5?Math.min(2.4,hh*.5):0,rmat:'gravel',rcol:rgbJ('#9e9688',i)});
  if(P.area>50){// dutá ruina: vnútorné steny + koruna muriva
   const I=inset(P.pts,1.1),top=S_.eave,B=bk('w_rubble'),cc=rgbJ(pick(STONE,r),i,.82);const N=P.pts.length;
   for(let q=0;q<N;q++){const a=I[q],c=I[(q+1)%N],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1;const ja=(hash(Math.round(P.pts[q][0]*7)*31+Math.round(P.pts[q][1]*7))-.5)*S_.par,jc=0;
    const ta=top+(S_.par?0:0)+jit2(P.pts[q],hh),tc=top+jit2(P.pts[(q+1)%N],hh);
    quadC(B,[a[0]-W/2,S_.gmean-.3,a[1]-H/2],[c[0]-W/2,S_.gmean-.3,c[1]-H/2],[c[0]-W/2,tc,c[1]-H/2],[a[0]-W/2,ta,a[1]-H/2],[0,0],[l/3,0],[l/3,tc/3],[0,ta/3],cc,[-dy/l,0,dx/l]);
    const o=P.pts[q],o2=P.pts[(q+1)%N];quadC(B,[o[0]-W/2,ta,o[1]-H/2],[o2[0]-W/2,tc,o2[1]-H/2],[c[0]-W/2,tc,c[1]-H/2],[a[0]-W/2,ta,a[1]-H/2],[0,0],[l/3,0],[l/3,.3],[0,.3],cc,[0,1,0])}}
  return S_}
 if(k==='wall'){const S_=wallPoly(P.pts,b.h&&b.h<15?b.h:7,i);return S_}
 if(k==='monument'){return shell(b,P,{wall:'stone',col:rgbJ('#cfc8ba',i),hTot:b.h||3,roof:0,rmat:'gravel',rcol:[.6,.6,.6],par:0})}
 // castle: hradný palác / stavba v areáli hradu — kamenné murivo alebo omietnutý kameň, žiadne okná (len strieľne)
 // fro-107: bez building:part — kompaktný (≤ 260 m²) a vysoký (≥ 15 m) pôdorys v areáli hradu sa stavia ako veža
 if((b.h||0)>=15&&P.area<=260){CNT.spec.castle--;return special(b,P,i,'tower')}
 const plast=h2(i,7)<.25;
 const S_=shell(b,P,{wall:plast?'plaster':'rubble',col:plast?rgbJ(pick(CASTLE_PL,r),i):rgbJ(pick(STONE,r),i),hTot:Math.max(4,b.h||9),roof:b.roof?(b.roof|0):(P.area<400?2:0),pitch:44,rmat:'tile',
  rcol:rgbJ(b.rcol&&RC_BC[i]?b.rcol:pick(['#6b3a2a','#8d3d28','#5e3a2a'],h2(i,8)),i),par:1.0,sokel:{wall:'rubble',h:1.4,col:rgbJ('#a69e8e',i)}});
 const E=mergeEdges(S_.edges,S_.pts);
 for(const e of E){if(e.len<7)continue;const n=Math.floor(e.len/8);for(let q=0;q<n;q++){const t=e.len/n*(q+.5),yb=S_.gmean+Math.min(S_.wallH-1.8,2.6+(q%2)*2.2);winQ(e.ax,e.ay,e.dx,e.dy,t-.2,t+.2,yb,yb+1.2,'SLIT');CNT.slits++}}
 if(!S_.roof)for(const e of E)addMerlons(e.ax,e.ay,e.ax+e.dx*e.len,e.ay+e.dy*e.len,S_.eave+1.0,S_.eave+1.0,[-e.dy,e.dx],.6);
 return S_}
// fro-107: univerzálne prvky stredovekej veže (z pôdorysu a výšky, nie ručne pre jedno mesto):
// šikmá pätka (talus) pri zemi, kamenné nárožné kvádre (striedavé), krakorcový veniec pod korunou,
// pri ihlanovej/valbovej streche drevená ochodza pod odkvapom, nepravidelné malé otvory na horných podlažiach
function towerDetail(S_,E,pyr,i){const B=bk('w_rubble'),Bw=bk('w_wood'),col=rgbJ(pick(STONE,h2(i,31)),i,1.02),cq=rgbJ('#ddd0b2',i),cw=rgbJ('#6e5a44',i);
 const out=(e,t,o)=>[e.ax+e.dx*t+e.dy*o,e.ay+e.dy*t-e.dx*o];
 for(const e of E){if(e.len<2)continue;
  // talus: šikmá plocha od 0,9 m pred stenou pri zemi po stenu vo výške 3,5 m
  const g0=S_.base,ta=S_.gmean+3.5,A=out(e,0,.9),Cc=out(e,e.len,.9),A1=out(e,0,0),C1=out(e,e.len,0),n=[e.dy*.97,.26,-e.dx*.97];
  quadC(B,[A[0]-W/2,g0,A[1]-H/2],[Cc[0]-W/2,g0,Cc[1]-H/2],[C1[0]-W/2,ta,C1[1]-H/2],[A1[0]-W/2,ta,A1[1]-H/2],[0,g0/3],[e.len/3,g0/3],[e.len/3,ta/3],[0,ta/3],mul(col,.92),n);
  // krakorcový veniec 1,8 m pod korunou (presah 0,45 m) + krakorce
  const yv=S_.eave-1.8,cm=out(e,e.len/2,.22);box(B,cm[0],cm[1],e.dx,e.dy,e.len+.9,.45,yv,yv+.55,mul(col,.95));
  const nk=Math.floor(e.len/1.2);for(let q=0;q<nk;q++){const p=out(e,(q+.5)*e.len/nk,.2);box(B,p[0],p[1],e.dx,e.dy,.35,.4,yv-.7,yv,mul(col,.85))}
  // nárožné kvádre: striedavo dlhší a kratší kváder na začiatku hrany
  for(let y=S_.gmean+3.5,k=0;y<S_.eave-2.4;y+=.62,k++){const L=k%2?.9:.55,p=out(e,L/2,.04);box(B,p[0],p[1],e.dx,e.dy,L,.12,y,y+.56,cq,true)}
  // nepravidelné malé otvory (nie raster): 0–2 na stenu v horných podlažiach, výška podľa hashu
  const no=e.len>4?1+Math.floor(h2(i+e.e,41)*2):0;for(let q=0;q<no;q++){const t=e.len*(.25+.5*h2(i+e.e*7+q,43)),yb=S_.gmean+S_.wallH*(.55+.3*h2(i+e.e*5+q,47));
   winQ(e.ax,e.ay,e.dx,e.dy,t-.3,t+.3,yb,yb+.9,'SLIT');CNT.slits++}
  // drevená ochodza pod strechou
  if(pyr){const gm=out(e,e.len/2,.55);box(Bw,gm[0],gm[1],e.dx,e.dy,e.len+1.6,.9,S_.eave-.1,S_.eave+1.6,cw)}}
 CNT.towerDetail=(CNT.towerDetail||0)+1}
function jit2(q,hh){return hh>1.5?(hash(Math.round(q[0]*7)*31+Math.round(q[1]*7))-.5)*Math.min(2.4,hh*.5):0}
// veža (kostol, building:part): telo + prilba (ihlan alebo cibuľa)
function tower(x,y,ux,uy,su,sv,y0,y1,ytop,helm,rcol,i){
 const B=bk('w_plaster'),col=rgbJ('#f1ebdd',i);box(B,x,y,ux,uy,su,sv,y0,y1,col,true);
 // ríms a zvonové okná
 box(B,x,y,ux,uy,su+.5,sv+.5,y1-.4,y1,mul(col,.9));
 // 4 strany: smer hrany d, von = (d.y, −d.x) ako v shell(); začiatok hrany o
 const vx=-uy,vy=ux,hs=su/2,hv=sv/2;
 const SIDES=[[x-vx*hv-ux*hs,y-vy*hv-uy*hs,ux,uy,su],[x+vx*hv+ux*hs,y+vy*hv+uy*hs,-ux,-uy,su],[x+ux*hs-vx*hv,y+uy*hs-vy*hv,vx,vy,sv],[x-ux*hs+vx*hv,y-uy*hs+vy*hv,-vx,-vy,sv]];
 for(const [ox,oy,ex,ey,len] of SIDES){
  winQ(ox,oy,ex,ey,len/2-.8,len/2+.8,y1-4.2,y1-1.2,'BELFRY');winQ(ox,oy,ex,ey,len/2-.35,len/2+.35,y0+(y1-y0)*.45,y0+(y1-y0)*.45+1.8,'SLIT');CNT.arch++}
 const R=bk('r_metal');const hh=ytop-y1,c=[x-W/2,y1,y-H/2];
 if(helm==='spire'){const P=[],r=su*.55;for(let k=0;k<8;k++){const a=k*Math.PI/4+Math.atan2(uy,ux);P.push([c[0]+Math.cos(a)*r,c[2]+Math.sin(a)*r])}
  for(let k=0;k<8;k++){const a=P[k],b2=P[(k+1)%8],mx=(a[0]+b2[0])/2-c[0],mz=(a[1]+b2[1])/2-c[2],l=Math.hypot(mx,mz)||1;tri(R,[a[0],y1,a[1]],[b2[0],y1,b2[1]],[c[0],ytop,c[2]],[0,0],[1,0],[.5,hh/3],rcol,rcol,rcol,[mx/l,.3,mz/l])}}
 else{// cibuľa: profil otáčaný okolo osi
  const prof=[[.55,0],[.62,.12],[.5,.3],[.22,.42],[.3,.52],[.24,.64],[.08,.78],[.05,1]];const seg=10;
  for(let s=0;s<seg;s++){const a0=s/seg*Math.PI*2,a1=(s+1)/seg*Math.PI*2;for(let k=0;k<prof.length-1;k++){const p0=prof[k],p1=prof[k+1];
   const v=(p,a)=>[c[0]+Math.cos(a)*p[0]*su,y1+p[1]*hh,c[2]+Math.sin(a)*p[0]*su];const am=(a0+a1)/2,dr=p0[0]-p1[0],dy=(p1[1]-p0[1])*hh/su;const n=[Math.cos(am)*dy,dr,Math.sin(am)*dy];
   quadC(R,v(p0,a0),v(p0,a1),v(p1,a1),v(p1,a0),[a0,p0[1]*3],[a1,p0[1]*3],[a1,p1[1]*3],[a0,p1[1]*3],rcol,n)}}}}
// hradba z plochy: koruna sleduje terén (strmý hradný kopec), cimburie na vonkajšej strane
const ZC=(()=>{const z=TG.zone&&TG.zone[0];if(!z)return null;let x=0,y=0;const n=z.length/2;for(let k=0;k<n;k++){x+=z[k*2];y+=z[k*2+1]}return [x/n,y/n]})();
function wallPoly(pts,hgt,id){const B=bk('w_rubble'),col=rgbJ(pick(STONE,h2(id,1)),id,.95),N=pts.length;
 const top=pts.map(q=>hAt(q[0],q[1])+hgt),bot=pts.map(q=>hAt(q[0],q[1])-1.5);let u=0;
 for(let k=0;k<N;k++){const a=pts[k],c=pts[(k+1)%N],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy);if(l<.05)continue;const n=[dy/l,0,-dx/l];
  quadC(B,[a[0]-W/2,bot[k],a[1]-H/2],[c[0]-W/2,bot[(k+1)%N],c[1]-H/2],[c[0]-W/2,top[(k+1)%N],c[1]-H/2],[a[0]-W/2,top[k],a[1]-H/2],[u/3.2,bot[k]/3.2],[(u+l)/3.2,bot[(k+1)%N]/3.2],[(u+l)/3.2,top[(k+1)%N]/3.2],[u/3.2,top[k]/3.2],col,n);u+=l;
  // cimburie: len dlhšie hrany smerujúce von z areálu hradu
  const mx=(a[0]+c[0])/2,my=(a[1]+c[1])/2,out=ZC?(n[0]*(mx-ZC[0])+n[2]*(my-ZC[1]))>0:true;
  if(l>2.5&&out)addMerlons(a[0]-n[0]*.35,a[1]-n[2]*.35,c[0]-n[0]*.35,c[1]-n[2]*.35,top[k],top[(k+1)%N],null,.55)}
 const ct=pts.map(q=>new T3.Vector2(q[0],q[1]));let tr=[];try{tr=T3.ShapeUtils.triangulateShape(ct,[])}catch(e){}
 const V=pts.map((q,k)=>[q[0]-W/2,top[k],q[1]-H/2]),cc=mul(col,.85);for(const t of tr)tri(B,V[t[0]],V[t[1]],V[t[2]],[0,0],[1,0],[0,1],cc,cc,cc,[0,1,0]);
 return {tris:1}}

// ======================= stavba všetkých budov =======================
let ok=0;
// fro-135: skúška prekreslenej snímky (&scn=1|2) — budovy v obdĺžniku (src/breal/scn.js)
const SCN=window.RC_SCN&&RC_SCN.on()?RC_SCN:null;
// fro-223: v pokrytí scn padali všetky špeciálne budovy (VAR['spec'] neexistuje → chyba, budova chýbala; BA 116, aj kostoly):
// veža/komín/hradba idú cez special() ako bez scn; kostol, castle/ruins/monument ako bežná stará budova so strechou zo snímky
// (special() kostola má vlastné PBR strechy — medená zelená/bridlica nesedia so snímkou; veže kostolov sú v parts a ostávajú)
const F223=!/[?&]f223=0(&|$)/.test(location.search);window.RC_F223={on:F223,rel3:0,spec:0,relSkip:0,partSkip:0};
function scnBuilding(b,P,i){if(F223){const k=TG.k[i];if(k==='tower'||k==='chimney'||k==='wall'){RC_F223.spec++;return special(b,P,i,k||'church')}}const rgb=SCN.colOf(P,pip),col=SCN.wallCol(rgb);SCN.ST().bld++;
 if(SCN.MODE===2)return shell(b,P,{wall:'plaster',col,hTot:Math.max(2,Math.min(4,(b.h||6)*.3)),roof:0,rmat:'scn',rcol:[1,1,1],par:0,sokel:null});
 return stdBuilding(b,P,i,col)}
// fro-225: 3D len vo výseku bojiska (+ okraj) — hra nastaví window.RC_KEEP(x, y) podľa ťažiska; mimo neho plochá snímka s oparom.
//  Bez RC_KEEP (náhľad, &f225=0) sa stavia všetko ako predtým. Budova na hranici sa kreslí celá, ak jej ťažisko je vnútri.
const KEEP=typeof window.RC_KEEP==='function'?window.RC_KEEP:null;ST.f225Skip=0;
function keepP(P){if(!KEEP)return true;let x=0,y=0;for(const q of P.pts){x+=q[0];y+=q[1]}const k=KEEP(x/P.pts.length,y/P.pts.length);if(!k)ST.f225Skip++;return k}
for(const b of RBLD){const i=b.i,P=POL[i];if(!P)continue;if(!keepP(P))continue;let r=null;CURB=i;
 // fro-223: kúsok relácie, ktorého väčšina leží v inej (skoršej) budove, sa nekreslí druhýkrát
 if(F223&&TG.rel&&TG.rel[i]&&covBy(P,i,i,120).f>=.5){RC_F223.relSkip++;continue}
 try{const k=TG.k[i];r=SCN&&SCN.bldIn(P)?scnBuilding(b,P,i):k?special(b,P,i,k):(GRP[i]==='church'?special(b,P,i,'church'):stdBuilding(b,P,i))}catch(e){r=null;if(ST.errors.length<5)ST.errors.push('budova '+i+': '+e.message)}
 if(r&&r.tris>0)ok++}
ST.nBldScene=ok;CURB=-1;
window.RC_VARS.wcell=WCELL;
// hradby bez tagu building, časti budov (building:part) vyššie ako 12 m, komíny
for(const w of TG.walls||[]){const P=norm(w.p);if(P&&keepP(P))try{wallPoly(P.pts,w.h||7,Math.round(P.pts[0][0]*31+P.pts[0][1]));CNT.spec.hradba=(CNT.spec.hradba||0)+1}catch(e){ST.errors.push('hradba: '+e.message)}}
// fro-224: building:part ≥ 12 m podľa nadradenej budovy (geometricky: budova, v ktorej leží väčšina pôdorysu časti):
//  - kostol/katedrála/kaplnka, hrad, veža, ruina, pamätník (TG.k alebo trieda kostol) → pôvodný podrobný štýl (special … 'tower'),
//    rovnako kompaktná (≤ 260 m²) časť starej budovy vyššia o ≥ 6 m ako budova (veža radnice, kostolná veža bez tagu);
//  - ostatné (moderné) → bežná budova tým istým kódom ako ostatné domy (stdBuilding: strecha zo snímky scn/ortho/v9, steny,
//    okná podľa skupiny nadradenej budovy); tvar strechy z časti (roof:shape);
//  - časť mimo budov → hranol z fro-215. &f224=0 = stav po fro-215.
const F224=!/[?&]f224=0(&|$)/.test(location.search);window.RC_F224={on:F224,std:0,old:0,prism:0};
function partPar(P){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of P.pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}
 const st=Math.max(.7,Math.sqrt(P.area/100)),cnt=new Map();let n=0;
 for(let y=y0+st/2;y<y1;y+=st)for(let x=x0+st/2;x<x1;x+=st){if(!pip(x,y,P.pts))continue;n++;const j=inOther(x,y,-1);if(j>=0)cnt.set(j,(cnt.get(j)||0)+1)}
 let pj=-1,pc=0;for(const [j,c] of cnt)if(c>pc){pc=c;pj=j}return n&&pc>=.3*n?pj:-1}
function partOld(j,P,p){const k=TG.k[j];if(k&&k!=='chimney')return true;if(GRP[j]==='church')return true;
 return GRP[j]==='old'&&P.area<=260&&p.h>=(RBLD[j].h||0)+6}
function partStd(p,P,j){const B=RBLD[j],fb={i:j,cls:B.cls,h:p.h,roof:0,ang:B.ang,rcol:B.rcol,year:B.year};
 const col=SCN&&SCN.bldIn(P)?SCN.wallCol(SCN.colOf(P,pip)):null;
 // tvar strechy z časti, nie z nadradenej budovy (stdBuilding číta TG.rs[i])
 const rs0=TG.rs[j];TG.rs[j]=p.rs||undefined;try{return stdBuilding(fb,P,j,col)}finally{TG.rs[j]=rs0}}
// fro-215: building:part (k='part', ≥ 12 m) je časť bežnej (modernej) budovy — kreslí sa ako jednoduchý hranol s plochou strechou.
// Predtým išla cez special(…,'tower') = stredoveká kamenná veža s cimburím každých 1,8 m (v Bratislave 503 častí, 51 km obvodu,
// ~1,3 mil. trojuholníkov → sekanie pri posúvaní). Časti hradu/kostola/veže (k castle/church/tower) ostávajú po starom.
// &f215=0 = stav pred fro-215.
const F215=!/[?&]f215=0(&|$)/.test(location.search),F215C=['#dcd8cf','#d2d4d4','#e3ddd0','#c9cdd0','#d8d0c2'];
window.RC_F215={on:F215,parts:0,old:0};
for(const p of TG.parts||[]){if(p.k==='part'&&p.h<12)continue;const P=norm(p.p);if(!P||!keepP(P))continue;
 // fro-223: časť (building:part) väčšinou vnútri budovy, ktorá už má vlastnú strechu, a nie o > 4 m vyššia = dvojitá geometria
 // (plochý hranol trčal zo šikmej strechy) → nekreslí sa; vyššie časti (veže, kupoly) ostávajú
 if(F223&&p.k==='part'){const c=covBy(P,-1,1e9,150);if(c.f>=.5&&p.h<=c.h+4){RC_F223.partSkip++;continue}}const fake={i:100000+Math.round(P.pts[0][0]*7),h:p.h,ang:0,roof:p.rs==='pyramidal'?2:0};
 if(F224&&p.k==='part'){const pj=partPar(P);
  if(pj>=0&&!partOld(pj,P,p)){try{partStd(p,P,pj);RC_F224.std++}catch(e){ST.errors.push('časť: '+e.message)}continue}
  if(pj>=0){RC_F224.old++;try{special(fake,P,fake.i,'tower')}catch(e){ST.errors.push('časť: '+e.message)}continue}
  RC_F224.prism++}
 if(F215&&p.k==='part'){try{const hi=p.h>=40;shell(fake,P,{wall:hi?'glass':'plaster',col:rgbJ(hi?'#aeb8c0':pick(F215C,h2(fake.i,3)),fake.i),hTot:p.h,roof:0,rmat:'gravel',rcol:rgbJ('#8f8d88',fake.i),par:.4,sokel:null});RC_F215.parts++}catch(e){ST.errors.push('časť: '+e.message)}continue}
 RC_F215.old++;
 try{special(fake,P,fake.i,p.k==='church'?'church':p.k==='castle'?'castle':'tower')}catch(e){ST.errors.push('časť: '+e.message)}}
for(const c of TG.chim||[]){if(KEEP&&!KEEP(c.x,c.y))continue;const g=new T3.CylinderGeometry(c.r*.55,c.r,c.h,18,1,true);g.translate(c.x-W/2,hAt(c.x,c.y)+c.h/2-.5,c.y-H/2);
 const m=new T3.Mesh(g,new T3.MeshStandardMaterial({color:c.k==='chimney'?0x9a948c:0xc8c4bc,roughness:.9}));m.castShadow=m.receiveShadow=true;m.name='komin';G.real.add(m);CNT.chim++}

// ======================= zlúčenie do meshov podľa materiálu =======================
function flush(name,B,mat){if(!B||!B.p.length)return null;const g=new T3.BufferGeometry();
 g.setAttribute('position',new T3.BufferAttribute(B.p.out(),3));g.setAttribute('uv',new T3.BufferAttribute(B.u.out(),2));g.setAttribute('color',new T3.BufferAttribute(B.c.out(),3));B.p=B.u=B.c={length:0};
 g.computeVertexNormals();g.computeBoundingSphere();const m=new T3.Mesh(g,mat);m.name='bld_'+name;m.castShadow=name!=='win';m.receiveShadow=true;G.real.add(m);return m}
let tris=0;
for(const k of Object.keys(BK)){const B=BK[k];if(!B)continue;tris+=B.p.length/9;
 if(k==='win'){flush('win',B,new T3.MeshStandardMaterial({map:atlas(),vertexColors:true,roughness:.35,metalness:.05,envMapIntensity:1.2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));continue}
 const [kind,mat]=k.split('_');
 if(k.startsWith('r_ortho')&&window.RC_ORTHO){flush(k,B,window.RC_ORTHO.roofMat(k.slice(7)));BK[k]=null;continue}
 if(k==='r_scn'&&window.RC_SCN){flush(k,B,RC_SCN.roofMat(T3,W,H));BK[k]=null;continue}
 // fro-107: fotografické PBR materiály (Poly Haven CC0) tam, kde sú; inak procedurálne z v2
 const PB=window.RC_PBR&&window.RC_PBR.lib()?(kind==='w'?window.RC_PBR.wallMat(mat):window.RC_PBR.roofMat(mat)):null;
 if(PB){flush(k,B,kind==='r'&&window.V9&&window.RC_V9G?RC_V9G.roofFar(PB):PB);BK[k]=null;continue}
 if(kind==='w')flush(k,B,new T3.MeshStandardMaterial({map:wallTex(mat),vertexColors:true,roughness:mat==='glass'?.2:mat==='clad'?.55:.9,metalness:mat==='glass'?.25:mat==='clad'?.15:0,envMapIntensity:mat==='glass'?1.4:.6}));
 else flush(k,B,new T3.MeshStandardMaterial({map:roofTexK(mat),vertexColors:true,roughness:mat==='metal'?.5:.85,metalness:mat==='metal'?.2:0}));
 BK[k]=null}
// fro-110: detailné bunky -> meshe (zdieľaný materiál omietky, bez vrhania tieňa), register pre LOD
window.RC_LOD=[];let dTris=0;const DM=(window.RC_PBR&&window.RC_PBR.lib()&&window.RC_PBR.wallMat('plaster'))||new T3.MeshStandardMaterial({vertexColors:true,roughness:.85});
// fro-117 (v7): rímsy, parapety, žľaby a rúry (LOD do 240 m) sa pri kamere 240+ m nad bojiskom nikdy nezobrazia -> nestavať
if(window.V7){ST.detV7='vynechané';DET.clear()}
for(const [k,B] of DET){if(!B.p.length)continue;dTris+=B.p.length/9;const cx=B.x,cy=B.y;const m=flush('det_'+k,B,DM);if(m){m.castShadow=false;window.RC_LOD.push({m,x:cx-W/2,z:cy-H/2,y:hAt(cx,cy)})}}
DET.clear();ST.detTris=Math.round(dTris);ST.detCells=window.RC_LOD.length;
ST.bldTris=Math.round(tris);
CNT.facVariants=CNT.facV.size;CNT.roofVariants=CNT.roofV.size;
CNT.facByGrp={};for(const s of CNT.facV){const g=s.split(':')[0];CNT.facByGrp[g]=(CNT.facByGrp[g]||0)+1}
CNT.roofMats=[...new Set([...CNT.roofV].map(s=>s.split(':')[0]))];
delete CNT.facV;delete CNT.roofV;
};
;
/* fro-098 — realistický režim náhľadu Trenčína: budovy, zem, stromy, obloha.
   Textúry sú procedurálne (canvas) — balík textúr fro-097 v čase behu chýbal (pozri ASSUMPTIONS.md).
   Fasády: UV v metroch, dlaždica = 1 os okna × 1 podlažie (~3 × 3 m). Budovy zlúčené podľa materiálu. */
window.RC_BUILD_REAL=async function(C){
'use strict';
const {T3,G,W,H,RBLD,hAt,hash,ST,REAL,MAXANI,timed,tick,mem,cvs,free,R}=C;

// ---------------- procedurálne textúry ----------------
function noise(g,w,h,amp,alpha,seed){const id=g.getImageData(0,0,w,h),d=id.data;let s=seed||1;
 for(let i=0;i<d.length;i+=4){s=(Math.imul(s,1664525)+1013904223)>>>0;const n=((s>>>8)/16777216-.5)*amp;d[i]=Math.max(0,Math.min(255,d[i]+n));d[i+1]=Math.max(0,Math.min(255,d[i+1]+n));d[i+2]=Math.max(0,Math.min(255,d[i+2]+n))}
 g.putImageData(id,0,0)}
function tex(c,srgb){const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;t.anisotropy=MAXANI;if(srgb!==false)t.colorSpace=T3.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;return t}
// fro-107: CC0 PBR textúry a HDRI (Poly Haven) — načítať pred stavbou budov
if(window.RC_PBR){const t=performance.now();try{await window.RC_PBR.init(C)}catch(e){console.error('pbr',e);ST.errors.push('pbr: '+e.message)}ST.buildMs.pbr=Math.round(performance.now()-t);mem('pbr textúry');await tick()}
// fro-113: letecké snímky (ortofoto) — prehľad pre strechy musí byť pred budovami
if(window.RC_ORTHO){const t=performance.now();try{await window.RC_ORTHO.init(C)}catch(e){console.error('ortho',e);ST.errors.push('ortho: '+e.message)}ST.buildMs.ortho_init=Math.round(performance.now()-t);await tick()}
// fro-105: budovy (fasády, okná, historické stavby, hradby) sú v real_bld.js
timed('real_budovy',()=>window.RC_BUILD_BLD(C));mem('budovy');if(window.RC_ORTHO)window.RC_ORTHO.done();await tick();

// ---------------- zem: splat WorldCover + OSM plochy, cesty, železnica, kontaktný tieň budov ----------------
// fro-102: žiadny ctx.filter/setLineDash v slučke cez tisíce prvkov. Všetko sa zoskupí do Path2D v metroch
// (jedno fill/stroke na štýl), canvas kreslí s transformáciou × TS. Pomocné canvasy sa po použití uvoľnia.
const {D,RLU,RRD,sc}=C;
function addP(P,p,close){P.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)P.lineTo(p[i],p[i+1]);if(close)P.closePath()}
// zoskupenie ťahov podľa kľúča (farba|šírka) → jedna cesta na kľúč
function bucket(){const M=new Map();return {add(k,p,close){let P=M.get(k);if(!P){P=new Path2D();M.set(k,P)}addP(P,p,close)},M}}
async function ground(){
 // fro-107: s PBR detailom zeme stačí mapa 2048 px (detail do 1 m dávajú textúry) — šetrí ~150 MB
 // fro-113: v5 — procedurálna mapa je len maska tried pre detail zblízka, stačí 1024 px (šetrí pamäť pre snímku)
 const GPX=Math.max(1024,Math.min(4096,+(new URLSearchParams(location.search).get('gpx'))||(window.RC_ORTHO&&window.RC_ORTHO.on()?1024:window.PBR?2048:4096)));
 const TS=GPX/Math.max(W,H),gc=cvs(Math.round(W*TS),Math.round(H*TS)),g=gc.getContext('2d');
 const px=v=>v/TS;
 const MT=()=>g.setTransform(TS,0,0,TS,0,0),ID=()=>g.setTransform(1,0,0,1,0,0);
 ST.groundPx=gc.width+'×'+gc.height;
 // 1) WorldCover (10 m): rozmazanie na malom canvase (4 px / bunka), potom jedno zväčšenie
 // fro-104: lesná pôda tmavšia (medzery medzi korunami nesvietia ako bodky)
 const LCC={10:[44,58,34],20:[104,112,70],30:[124,140,84],40:[168,158,108],50:[132,128,118],60:[150,138,116],80:[64,92,108],90:[90,110,84],95:[76,104,76],100:[150,150,120]};
 const sm=cvs(D.lcW,D.lcH),sx=sm.getContext('2d'),id=sx.createImageData(D.lcW,D.lcH);
 for(let i=0;i<D.lc.length;i++){const c=LCC[D.lc[i]]||[120,126,80],k=D.um&&D.um[i]?(window.PBR?.22:.45):0;id.data[i*4]=c[0]*(1-k)+138*k;id.data[i*4+1]=c[1]*(1-k)+134*k;id.data[i*4+2]=c[2]*(1-k)+122*k;id.data[i*4+3]=255}
 sx.putImageData(id,0,0);
 const bc=cvs(D.lcW*4,D.lcH*4),bx=bc.getContext('2d');bx.imageSmoothingEnabled=true;
 if('filter' in bx)bx.filter='blur(1.3px)';bx.drawImage(sm,-2,-2,bc.width+4,bc.height+4);if('filter' in bx)bx.filter='none';
 g.imageSmoothingEnabled=true;g.drawImage(bc,0,0,gc.width,gc.height);free(sm);free(bc);
 // šum trávy/polí (jeden vzor, jedno fillRect)
 const nt=cvs(256,256),nx=nt.getContext('2d');nx.fillStyle='#808080';nx.fillRect(0,0,256,256);noise(nx,256,256,70,1,31);
 g.globalAlpha=.16;g.globalCompositeOperation='overlay';g.fillStyle=g.createPattern(nt,'repeat');g.fillRect(0,0,gc.width,gc.height);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';free(nt);
 mem('zem/WorldCover');await tick();
 // 2) plochy OSM (trieda LU z build_realism.py): jedna cesta na triedu
 const LUC={1:'#7f9c55',2:'#6f9a4c',3:'#7d9653',4:'#b4a878',5:'#33482a',6:'#9d988f',7:'#a7a198',8:'#8f9a72',9:'#646361',10:'#78905c',11:'#5d9a48',12:'#b49a72',13:'#a68f72',14:'#4a6b7d',15:'#7c9a4c',16:'#a29d8f',17:'#b9b1a3'};
 const order=[8,6,7,16,13,1,2,3,4,15,10,5,12,11,17,9,14];
 const LP={},ST9=new Path2D();
 for(const a of RLU){if(!LP[a.c])LP[a.c]=new Path2D();addP(LP[a.c],a.p,true);
  if(a.c===9){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<a.p.length;i+=2){x0=Math.min(x0,a.p[i]);x1=Math.max(x1,a.p[i]);y0=Math.min(y0,a.p[i+1]);y1=Math.max(y1,a.p[i+1])}
   for(let x=x0;x<x1;x+=2.5){ST9.moveTo(x,y0);ST9.lineTo(x,y1)}}}
 MT();g.lineCap='butt';
 for(const cl of order){const P=LP[cl];if(!P)continue;g.fillStyle=LUC[cl];g.globalAlpha=cl===8?.55:.92;g.fill(P);g.globalAlpha=1;
  // parkovisko: vodorovné značenie státí (orezané všetkými parkoviskami naraz)
  if(cl===9){g.save();g.clip(P);g.strokeStyle='rgba(235,235,230,.55)';g.lineWidth=Math.max(px(1),.12);g.stroke(ST9);g.restore()}
  if(cl===11){g.strokeStyle='rgba(240,240,235,.6)';g.lineWidth=Math.max(px(1),.12);g.stroke(P)}}
 mem('zem/plochy');await tick();
 // 3) voda
 const WP=new Path2D();D.wp.forEach(p=>addP(WP,p,true));g.fillStyle='#3f6274';g.fill(WP);
 g.lineCap='round';g.lineJoin='round';
 const WL=bucket();D.wl.forEach(l=>WL.add(Math.max(3,l.w).toFixed(1),l.p));
 g.strokeStyle='#3f6274';for(const [k,P] of WL.M){g.lineWidth=+k;g.stroke(P)}
 mem('zem/voda');await tick();
 // 4) kontaktný tieň (AO) pri budovách: všetky obrysy jednou cestou na malý canvas (1024 px), jedno rozmazanie, jedno vloženie
 const PB=new Path2D();for(const b of RBLD)addP(PB,b.p,true);
 {const AS=1024/Math.max(W,H),aw=Math.round(W*AS),ah=Math.round(H*AS);
  const ac=cvs(aw,ah),ax=ac.getContext('2d');ax.setTransform(AS,0,0,AS,0,0);ax.fillStyle='rgb(20,18,14)';ax.fill(PB);
  const ab=cvs(aw,ah),abx=ab.getContext('2d');if('filter' in abx)abx.filter='blur(1.4px)';abx.drawImage(ac,0,0);if('filter' in abx)abx.filter='none';
  ID();g.globalAlpha=.5;g.imageSmoothingEnabled=true;g.drawImage(ab,0,0,gc.width,gc.height);g.globalAlpha=1;free(ac);free(ab)}
 mem('zem/tieň budov');await tick();
 // 5) železnica (z bojiska hry, trieda rail): štrkové lôžko, podvaly, koľajnice — 4 ťahy celkom
 MT();const PR=new Path2D();let nr=0;for(const r of D.roads)if(r.c===2){addP(PR,r.p);nr++}
 if(nr){g.strokeStyle='#8a8276';g.lineWidth=5;g.stroke(PR);
  g.setLineDash([.25,.4]);g.strokeStyle='#4e4034';g.lineWidth=2.6;g.stroke(PR);g.setLineDash([]);
  g.strokeStyle='#9da1a5';g.lineWidth=1.6;g.stroke(PR);g.strokeStyle='#5b5146';g.lineWidth=1.25;g.stroke(PR)}
 mem('zem/železnica');await tick();
 // 6) cesty OSM: obrubník + chodník, asfalt, vodorovné značenie — zoskupené podľa (farba, šírka)
 const W2=r=>Math.max(1.5,r.w||4),asph=r=>r.br?'#6e6c69':r.c<=2?'#4f4e4c':r.c===5?'#62615e':'#585755';
 const curb=bucket(),gut=bucket(),foot=bucket(),car=bucket(),edge=bucket(),edgeIn=bucket(),dash=new Path2D();
 for(const r of RRD){const w=W2(r);
  if(r.c>=1&&r.c<=4){curb.add((w+4.4).toFixed(2),r.p);gut.add((w+.5).toFixed(2),r.p)}
  if(r.c===6||r.c===7||r.c===8)foot.add((r.c===6?'#b8ae9e':r.c===7?'#8f6a5c':'#9b8a68')+'|'+w.toFixed(2),r.p);
  if(r.c<=5)car.add(asph(r)+'|'+w.toFixed(2),r.p);
  if(r.c>=0&&r.c<=3)addP(dash,r.p);
  if(r.c<=1&&w/2-.35>=1){edge.add((w-.7).toFixed(2),r.p);edgeIn.add(asph(r)+'|'+(w-.95).toFixed(2),r.p)}}
 const strokeB=(B,col)=>{for(const [k,P] of B.M){const i=k.indexOf('|');g.strokeStyle=col||k.slice(0,i);g.lineWidth=+(col?k:k.slice(i+1));g.stroke(P)}};
 g.lineCap='round';
 strokeB(curb,'#b4afa6');strokeB(gut,'#7d7a74');strokeB(foot);strokeB(car);
 // fro-110: s PBR je značenie geometriou v rovine vozovky (street()) — v textúre zeme (~0,6 m/px) by bolo rozmazané a dvojité
 if(!(window.RC_PBR&&window.RC_PBR.lib())){g.lineCap='butt';strokeB(edge,'rgba(235,235,228,.7)');strokeB(edgeIn);
 g.strokeStyle='rgba(238,238,232,.85)';g.lineWidth=Math.max(px(1),.15);g.setLineDash([3,6]);g.stroke(dash);g.setLineDash([])}
 g.lineCap='round';
 ST.nRoadStyles=curb.M.size+gut.M.size+foot.M.size+car.M.size+edge.M.size+edgeIn.M.size+1;
 mem('zem/cesty');await tick();
 // 7) päta budov (pod stenou)
 g.fillStyle='rgba(40,36,30,.8)';g.fill(PB);ID();
 // fro-104: rozmazaná malá kópia zeme (10 m/px) — farba okrajového pásu a prechod pri okraji výrezu
 {const bw=Math.round(W/10),bh=Math.round(H/10),s1=cvs(bw,bh),s1x=s1.getContext('2d');s1x.imageSmoothingEnabled=true;s1x.drawImage(gc,0,0,bw,bh);
  const s2=cvs(bw,bh),s2x=s2.getContext('2d');if('filter' in s2x)s2x.filter='blur(4px)';s2x.drawImage(s1,0,0);if('filter' in s2x)s2x.filter='none';
  // okraj blur-u by tmavol do priehľadna: dokresliť ostrú kópiu pod rozmazanú
  const s3=cvs(bw,bh),s3x=s3.getContext('2d');s3x.drawImage(s1,0,0);s3x.drawImage(s2,0,0);
  const s4=cvs(bw,bh),s4x=s4.getContext('2d');s4x.drawImage(s1,0,0);if('filter' in s4x)s4x.filter='blur(24px)';s4x.drawImage(s1,0,0);if('filter' in s4x)s4x.filter='none';
  EDGE={w:bw,h:bh,d:s3x.getImageData(0,0,bw,bh).data,d2:s4x.getImageData(0,0,bw,bh).data,tex:null};free(s4);
  const et=new T3.CanvasTexture(s3);et.colorSpace=T3.SRGBColorSpace;et.minFilter=T3.LinearFilter;et.generateMipmaps=false;
  try{R.initTexture(et);free(s3)}catch(e){}EDGE.tex=et;free(s1);free(s2)}
 const tx=new T3.CanvasTexture(gc);tx.colorSpace=T3.SRGBColorSpace;tx.anisotropy=MAXANI;tx.generateMipmaps=true;tx.minFilter=T3.LinearMipmapLinearFilter;
 // nahrať na GPU hneď a uvoľniť 2D canvas (inak drží ďalších ~56 MB)
 try{R.initTexture(tx);free(gc);ST.groundPx+=' (2D canvas uvoľnený po nahratí)'}catch(e){}
 // detailná textúra (zrnitosť asfaltu/trávy pri zemi), opakovanie ~1,6 m
 const dc=cvs(256,256),dg=dc.getContext('2d');dg.fillStyle='#808080';dg.fillRect(0,0,256,256);noise(dg,256,256,90,1,41);
 for(let k=0;k<500;k++){dg.fillStyle=k%2?'rgba(255,255,255,.10)':'rgba(0,0,0,.12)';dg.fillRect((k*97)%256,(k*57)%256,1+(k%3),1+(k%2))}
 const dt=tex(dc,false);
 // fro-113: v5 — zem = letecká snímka v dlaždiciach 4 × 4; procedurálna mapa v4 (tx) slúži len ako maska tried pre detail zblízka
 if(window.RC_ORTHO&&window.RC_ORTHO.on()){
  // masky z OSM do jednej textúry 1 px/m (R = vozovka -> čistý asfalt bez áut, G = tráva pod 3D stromom, B = voda); mimo pôdorysov budov
  // v7: maska 0,5 px/m (4× menej pamäte; okraj asfaltu ±1 m je zhora z 240+ m nepoznať)
  const MK=window.V7?.5:1,mc=cvs(Math.ceil(W*MK),Math.ceil(H*MK)),g=mc.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,mc.width,mc.height);g.setTransform(MK,0,0,MK,0,0);
  const OUTB=new Path2D();OUTB.rect(-10,-10,W+20,H+20);for(const b of RBLD)addP(OUTB,b.p,true);g.save();g.clip(OUTB,'evenodd');
  g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
  const TRP=new Path2D(),TRC=new Path2D();for(const t of C.RTR){const d=Math.max(2,t.s)*.5;TRP.moveTo(t.x+d*.95,t.y);TRP.arc(t.x,t.y,d*.95,0,6.2832);TRC.moveTo(t.x+d*.6,t.y);TRC.arc(t.x,t.y,d*.6,0,6.2832)}
  g.fillStyle='rgb(0,120,0)';g.fill(TRP);g.fillStyle='rgb(0,135,0)';g.fill(TRC);
  // fro-121 (v8): šírka masky = OSM width / predvolená šírka typu + rezerva (auto pri okraji, nepresnosť osi ~1 m); service (príjazdy medzi
  // panelákmi) +3 m — autá stoja pozdĺž príjazdu aj bez parkoviska v OSM. Parkoviská (amenity=parking) nie sú v RRD -> ostávajú so snímkou.
  const CAR=bucket();for(const r of RRD)if(r.c<=5&&!r.br)CAR.add((Math.max(1.5,r.w||4)+(r.c===5?3:r.c===4?2:1.5)).toFixed(2),r.p);
  // fro-121 (v8): pásmo pri príjazdoch (service ±11 m od okraja osi, residential/living_street ±7 m; os OSM býva posunutá o 2–4 m) — R ≈ 0,24: shader nahradí asfaltom len nezelené pixely
  // snímky (autá na parkovacích pásoch, ktoré OSM nemá), tráva a stromy ostávajú. Max (lighten), aby sa pásma nesčítali do „vozovky“.
  g.globalCompositeOperation='lighten';const ZN=bucket();for(const r of RRD)if((r.c===5||r.c===4)&&!r.br)ZN.add((Math.max(1.5,r.w||4)+(r.c===5?22:14)).toFixed(2),r.p);
  g.strokeStyle='rgb(60,0,0)';for(const [k,P] of ZN.M){g.lineWidth=+k;g.stroke(P)}
  // fro-125: vozovka ako vzdialenostné pole (R = 0,55 − 0,09 × odstup od okraja v m, −3 … +3 m; max cez lighten = zjednotenie ciest);
  // bilineárne čítanie dá ostrý okraj presne podľa geometrie cesty aj pri 0,5 px/m (predtým okraj = 1 pixel masky = 2 m šmuha)
  for(let o=3;o>=-3;o--){g.strokeStyle='rgb('+Math.round((.55-.09*o)*255)+',0,0)';for(const [k,P] of CAR.M){g.lineWidth=Math.max(.5,+k+2*o);g.stroke(P)}}
  g.globalCompositeOperation='lighter';
  const PW=new Path2D();D.wp.forEach(p=>addP(PW,p,true));g.fillStyle='rgb(0,0,255)';g.fill(PW);
  const WLo=bucket();D.wl.forEach(l=>WLo.add(Math.max(3,l.w).toFixed(1),l.p));g.strokeStyle='rgb(0,0,255)';for(const [k,P] of WLo.M){g.lineWidth=+k;g.stroke(P)}
  g.restore();const mt=new T3.CanvasTexture(mc);mt.flipY=false;mt.generateMipmaps=false;mt.minFilter=T3.LinearFilter;try{R.initTexture(mt);free(mc)}catch(e){}
  const tiles=await window.RC_ORTHO.ground(tx,mt);const lib=window.RC_PBR&&window.RC_PBR.lib();
  for(const tl of tiles){const nx=Math.round(tl.w/8),nz=Math.round(tl.h/8),geo=new T3.PlaneGeometry(tl.w,tl.h,nx,nz);geo.rotateX(-Math.PI/2);
   geo.translate(tl.x0+tl.w/2-W/2,0,tl.y0+tl.h/2-H/2);const pa=geo.attributes.position;for(let i=0;i<pa.count;i++)pa.setY(i,hAt(pa.getX(i)+W/2,pa.getZ(i)+H/2));geo.computeVertexNormals();
   const m=new T3.Mesh(geo,window.RC_ORTHO.groundMat(tl,tx,lib,window.RC_PBR&&window.RC_PBR.GLSL_NOISE,mt));m.receiveShadow=true;m.name='zem_ortho_'+tl.i+'_'+tl.j;G.real.add(m)}
  mem('zem/ortofoto hotové');return}
 const mat=new T3.MeshStandardMaterial({map:tx,roughness:.96,metalness:0});
 // fro-104: posledných ~160 m výrezu plynulo prechádza do rozmazanej zeme (žiadna ostrá hrana ciest/budov na okraji)
 mat.onBeforeCompile=sh=>{sh.uniforms.dMap={value:dt};sh.uniforms.bMap={value:EDGE&&EDGE.tex};
  sh.fragmentShader='uniform sampler2D dMap;uniform sampler2D bMap;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=mix(1.0,texture2D(dMap,vMapUv*vec2('+(W/1.6).toFixed(1)+','+(H/1.6).toFixed(1)+')).r*2.0,'+(window.RC_PBR&&window.RC_PBR.lib()?'0.0':'0.35')+');'+
   (EDGE&&EDGE.tex?'\n {float eU=min(vMapUv.x,1.0-vMapUv.x)*'+W.toFixed(1)+',eV=min(vMapUv.y,1.0-vMapUv.y)*'+H.toFixed(1)+';float ek=1.0-smoothstep(0.0,160.0,min(eU,eV));'+
    'diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(bMap,vMapUv).rgb,ek*0.9);}':''))};
 const geo=new T3.PlaneGeometry(W,H,Math.round(W/8),Math.round(H/8));geo.rotateX(-Math.PI/2);
 const pa=geo.attributes.position;for(let i=0;i<pa.count;i++)pa.setY(i,hAt(pa.getX(i)+W/2,pa.getZ(i)+H/2));geo.computeVertexNormals();
 if(window.RC_PBR)window.RC_PBR.groundPatch(mat,W,H);
 const m=new T3.Mesh(geo,mat);m.receiveShadow=true;m.name='zem';G.real.add(m);
 mem('zem/textúra hotová');
}
// ---------------- fro-104: okolie výrezu — pás terénu do ~6 km, farba z okraja → krajina → farba hmly/oblohy ----------------
// Mimo výrezu nie sú dáta (DEM, OSM): výška = výška okraja + mierne procedurálne vlnenie, farba = rozmazaný okraj
// prechádzajúci do polí/lúk/lesa a ďalej do farby hmly (vyblednutie k horizontu). Vnútorný okraj pásu má presne
// rovnaké vrcholy ako zem výrezu (krok W/nx), takže medzi nimi nie je škára.
let EDGE=null;
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),tx=x-xi,ty=y-yi,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
 const h=(a,b)=>hash((a*73856093^b*19349663)>>>0);
 return (h(xi,yi)*(1-sx)+h(xi+1,yi)*sx)*(1-sy)+(h(xi,yi+1)*(1-sx)+h(xi+1,yi+1)*sx)*sy}
function skirt(){
 // riadky pásu: krok rastie od 10 m po max. 260 m (dlhé úzke bunky by robili pruhy)
 const nx=Math.round(W/8),nz=Math.round(H/8),OUT=[];for(let o=10,st=10;o<=4800;){OUT.push(o);st=Math.min(260,st*1.22);o=Math.round(o+st)}
 const xs=[],zs=[];
 for(let k=OUT.length-1;k>=0;k--)xs.push(-W/2-OUT[k]);for(let i=0;i<=nx;i++)xs.push(-W/2+i*W/nx);for(const o of OUT)xs.push(W/2+o);
 for(let k=OUT.length-1;k>=0;k--)zs.push(-H/2-OUT[k]);for(let i=0;i<=nz;i++)zs.push(-H/2+i*H/nz);for(const o of OUT)zs.push(H/2+o);
 const i0=OUT.length,i1=OUT.length+nx,j0=OUT.length,j1=OUT.length+nz;
 const VI=new Map(),pos=[],col=[],fad=[],idx=[],cc=new T3.Color();
 const LAND=[[74,98,50],[112,116,70],[40,60,32],[84,104,56]];
 const edgeCol=(x,y,dd)=>{if(!EDGE)return [104,112,70];const fx=Math.max(1,Math.min(EDGE.w-2,x/10)),fy=Math.max(1,Math.min(EDGE.h-2,y/10)),t=Math.min(1,dd/30);
  let r=0,g=0,b=0,n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const k=((Math.round(fy)+dy)*EDGE.w+Math.round(fx)+dx)*4;r+=EDGE.d[k]*(1-t)+EDGE.d2[k]*t;g+=EDGE.d[k+1]*(1-t)+EDGE.d2[k+1]*t;b+=EDGE.d[k+2]*(1-t)+EDGE.d2[k+2]*t;n++}
  return [r/n,g/n,b/n]};
 const vtx=(i,j)=>{const key=i*4096+j;let v=VI.get(key);if(v!==undefined)return v;v=pos.length/3;VI.set(key,v);
  const X=xs[i],Z=zs[j],x=X+W/2,y=Z+H/2,cx=Math.max(0,Math.min(W,x)),cy=Math.max(0,Math.min(H,y)),d=Math.hypot(x-cx,y-cy);
  // výška: okraj (hAt orezáva na výrez) + vlnenie rastúce so vzdialenosťou, mierny pokles k horizontu
  // údolie Váhu (os SV–JZ): mimo osi terén stúpa k okolitým pahorkatinám (Považský Inovec / Strážovské vrchy) — len náznak
  const wv=(vnoise(x/1500,y/1500)-.5)*80,ramp=Math.min(1,Math.max(0,(d-150)/1800)),pr=Math.abs((x-W/2)*.7+(y-H/2)*.7),rise=Math.max(0,Math.min(1,(pr-1600)/3400));
  // výška okraja sa so vzdialenosťou vyhladí (priemer okolia ±450 m), inak by sa kopce z okraja ťahali do diaľky ako rebrá
  const h0=hAt(cx,cy);let hs=h0;if(d>0){let sm=0,n=0;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++){sm+=hAt(Math.max(0,Math.min(W,cx+a*225)),Math.max(0,Math.min(H,cy+c*225)));n++}hs=sm/n}
  const ts=Math.min(1,d/900),hb=h0+(hs-h0)*ts*ts*(3-2*ts);
  const Y=hb+wv*ramp*ramp+rise*rise*160-d*.003;pos.push(X,d>0?Y:h0,Z);
  // farba: rozmazaný okraj → mozaika polí/lúk/lesa (sRGB bajty → lineárne)
  // krajina: plynulé miešanie lúka / pole / les podľa dvoch nízkofrekvenčných šumov (žiadne ostré bloky)
  const n1=vnoise(x/900+31,y/900+17),n2=vnoise(x/1300+5,y/1300+11),wF=Math.max(0,Math.min(1,(n1-.38)*3)),wL=Math.max(0,Math.min(1,(n2-.55)*3));
  // fro-105: kratší prechod okrajovej farby (pri redšej hmle by ťahy z okraja tvorili radiálne pruhy)
  const L=[0,1,2].map(k=>(LAND[0][k]*(1-wF)+LAND[1][k]*wF)*(1-wL)+LAND[2][k]*wL),m2=0,t=Math.min(1,Math.max(0,(d-5)/70));
  // fro-105: ďalej od okraja priemer rozmazaného okraja v okne ±400 m (mení sa pomaly pozdĺž okraja -> žiadne radiálne pruhy)
  let e=edgeCol(cx,cy,d);
  if(d>0&&EDGE){const k2=Math.min(1,d/90),ks=k2*k2*(3-2*k2);if(ks>0){let r=0,g2=0,b2=0,n=0;
   for(let a=-4;a<=4;a++)for(let c=-4;c<=4;c++){const sx=Math.max(0,Math.min(EDGE.w-1,Math.round((cx+a*100)/10))),sy=Math.max(0,Math.min(EDGE.h-1,Math.round((cy+c*100)/10))),q=(sy*EDGE.w+sx)*4;r+=EDGE.d2[q];g2+=EDGE.d2[q+1];b2+=EDGE.d2[q+2];n++}
   e=[e[0]*(1-ks)+r/n*ks,e[1]*(1-ks)+g2/n*ks,e[2]*(1-ks)+b2/n*ks]}}
  const s=t*t*(3-2*t);cc.setRGB((e[0]*(1-s)+L[0]*(1-m2*.5)*s)/255,(e[1]*(1-s)+L[1]*(1-m2*.5)*s)/255,(e[2]*(1-s)+L[2]*(1-m2*.5)*s)/255,T3.SRGBColorSpace);
  col.push(cc.r,cc.g,cc.b);
  // vyblednutie k farbe hmly: od ~0,4 km za okrajom po plné na konci pásu
  const f=Math.min(1,Math.max(0,(d-200)/2600));fad.push(f*f*(3-2*f));return v};
 for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){if(i>=i0&&i<i1&&j>=j0&&j<j1)continue;
  const a=vtx(i,j),b=vtx(i+1,j),c=vtx(i+1,j+1),d=vtx(i,j+1);idx.push(a,d,b,b,d,c)}
 const geo=new T3.BufferGeometry();geo.setAttribute('position',new T3.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T3.Float32BufferAttribute(col,3));
 geo.setAttribute('fade',new T3.Float32BufferAttribute(fad,1));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
 const mat=new T3.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:0});
 mat.onBeforeCompile=sh=>{sh.vertexShader='attribute float fade;varying float vFade;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFade=fade;');
  sh.fragmentShader='varying float vFade;\n'+sh.fragmentShader.replace('#include <fog_fragment>','#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,vFade);\n#endif')};
 if(window.RC_PBR)window.RC_PBR.groundPatch(mat,W,H,'_okolie');
 if(window.RC_ORTHO)window.RC_ORTHO.skirtPatch(mat);
 const m=new T3.Mesh(geo,mat);m.receiveShadow=true;m.name='okolie';G.real.add(m);ST.skirtTris=idx.length/3;
}
{const t=performance.now();try{await ground()}catch(e){console.error('real_zem',e);ST.errors.push('real_zem: '+e.message)}ST.buildMs.real_zem=Math.round(performance.now()-t)}
await tick();
timed('real_okolie',skirt);mem('okolie');await tick();
// ---------------- fro-107: obrubníky (geometria 12 cm) a pouličné lampy — len na okraji, vozovka ostáva voľná ----------------
// Maska vozovky 1 px/m (všetky cesty pre autá): kúsok obrubníka ani lampa sa nepoložia tam, kde je vozovka inej cesty (križovatky).
// fro-117 (v7): obrubníky, lampy a značenie sa pri pohľade zhora 70–90° nestavajú (nie sú vidieť, stoja pamäť)
function street(){if(window.V7){ST.street='v7: vynechané';return}if(!window.RC_PBR||!window.RC_PBR.lib())return;
 const mw=Math.ceil(W),mh=Math.ceil(H),mc=cvs(mw,mh),mg=mc.getContext('2d');mg.lineCap='round';mg.lineJoin='round';mg.strokeStyle='#fff';
 const WB=new Map();for(const r of RRD){if(r.c>5)continue;const w=Math.max(1.5,r.w||4).toFixed(1);if(!WB.has(w))WB.set(w,new Path2D());addP(WB.get(w),r.p)}
 for(const [w,P] of WB){mg.lineWidth=+w;mg.stroke(P)}
 const md=mg.getImageData(0,0,mw,mh).data,mask=new Uint8Array(mw*mh);for(let i=0;i<mask.length;i++)mask[i]=md[i*4+3]>100?1:0;free(mc);
 const onRoad=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);return i<0||j<0||i>=mw||j>=mh?0:mask[j*mw+i]};
 // fro-110: výška presne ako sieť zeme (vrcholy každých W/nx m, bilineárne) — obrubník ani značenie nelietajú ani sa nezaboria
 const gnx=Math.round(W/8),gnz=Math.round(H/8),gsx=W/gnx,gsz=H/gnz,GHC=new Map();
 const gv=(i,j)=>{const k=i*8192+j;let v=GHC.get(k);if(v===undefined){v=hAt(i*gsx,j*gsz);GHC.set(k,v)}return v};
 const gH=(x,y)=>{const fx=Math.max(0,Math.min(gnx-1e-4,x/gsx)),fy=Math.max(0,Math.min(gnz-1e-4,y/gsz)),i=Math.floor(fx),j=Math.floor(fy),tx=fx-i,ty=fy-j;
  return (gv(i,j)*(1-tx)+gv(i+1,j)*tx)*(1-ty)+(gv(i,j+1)*(1-tx)+gv(i+1,j+1)*tx)*ty};
 let cap=1<<20,P=new Float32Array(cap),N=new Float32Array(cap),U=new Float32Array(cap/3*2),np=0,nu=0;
 const quad=(a,b,c,d,n,ua,ub)=>{if(np+18>cap){cap*=2;const P2=new Float32Array(cap),N2=new Float32Array(cap),U2=new Float32Array(cap/3*2);P2.set(P);N2.set(N);U2.set(U);P=P2;N=N2;U=U2}
  const uu=[ua||0,ub||0,ub||0,ua||0];for(const k of [0,1,2,0,2,3]){const v=[a,b,c,d][k];P[np]=v[0]-W/2;P[np+1]=v[1];P[np+2]=v[2]-H/2;N[np]=n[0];N[np+1]=n[1];N[np+2]=n[2];np+=3;U[nu++]=uu[k];U[nu++]=k===2||k===3?1:0}};
const RUN={'-1':[],'1':[]};
 const piece=(sd,ax,ay,bx,by,nx,ny,o0,o1,uA,uB)=>{
     const A0=[ax+nx*sd*o0,ay+ny*sd*o0],B0=[bx+nx*sd*o0,by+ny*sd*o0],A1=[ax+nx*sd*o1,ay+ny*sd*o1],B1=[bx+nx*sd*o1,by+ny*sd*o1];
     // fro-110: betónový obrubník 12 cm nad vozovkou, 15 cm široký, zrazená (zaoblená) hrana 3 cm; škáry každý 1 m v shaderi (u = metre)
     const ha=gH(A0[0],A0[1]),hb=gH(B0[0],B0[1]),hh=.12,ch=.03,ua=uA,ub=uB;
     const v=(q,h)=>[q[0],h,q[1]],Ac=[ax+nx*sd*(o0+ch),ay+ny*sd*(o0+ch)],Bc=[bx+nx*sd*(o0+ch),by+ny*sd*(o0+ch)];
     quad(v(A0,ha-.04),v(B0,hb-.04),v(B0,hb+hh-ch),v(A0,ha+hh-ch),[-nx*sd,0,-ny*sd],ua,ub);
     quad(v(A0,ha+hh-ch),v(B0,hb+hh-ch),v(Bc,hb+hh),v(Ac,ha+hh),[-nx*sd*.7,.7,-ny*sd*.7],ua,ub);
     quad(v(Ac,ha+hh),v(Bc,hb+hh),v(B1,hb+hh),v(A1,ha+hh),[0,1,0],ua,ub);
     quad(v(B1,hb-.04),v(A1,ha-.04),v(A1,ha+hh),v(B1,hb+hh),[nx*sd,0,ny*sd],ub,ua);nC++};
 const runEnd=sd=>{const R_=RUN[sd];if(R_.length>=3)for(const q of R_)piece(sd,...q);R_.length=0};
 const LAMPS=[];let nC=0;
 for(const r of RRD){if(r.c<1||r.c>4||r.br)continue;const w=Math.max(1.5,r.w||4),p=r.p;let acc=0,side=1,accU=0;
  for(let i=0;i+3<p.length;i+=2){const x0=p[i],y0=p[i+1],x1=p[i+2],y1=p[i+3],L=Math.hypot(x1-x0,y1-y0);if(L<.3)continue;const tx=(x1-x0)/L,ty=(y1-y0)/L,nx=-ty,ny=tx;
   const n=Math.max(1,Math.ceil(L/4)),acc0=accU;accU+=L;
   for(let k=0;k<n;k++){const a=k/n*L,b=(k+1)/n*L,ax=x0+tx*a,ay=y0+ty*a,bx=x0+tx*b,by=y0+ty*b;
    for(const sd of [-1,1]){const o0=w/2,o1=w/2+.15,cx=(ax+bx)/2+nx*sd*(o1+.25),cy=(ay+by)/2+ny*sd*(o1+.25);
     // fro-110: kúsok obrubníka sa len odloží; kreslí sa celý súvislý úsek >= 3 kúsky (~12 m) — žiadne osamelé „tyčky“
     if(onRoad(cx,cy)){runEnd(sd);continue}
     RUN[sd].push([ax,ay,bx,by,nx,ny,o0,o1,acc0+a,acc0+b]);}
    }}
  runEnd(-1);runEnd(1);
  for(let i=0;i+3<p.length;i+=2){const x0=p[i],y0=p[i+1],x1=p[i+2],y1=p[i+3],L=Math.hypot(x1-x0,y1-y0);if(L<.3)continue;const tx=(x1-x0)/L,ty=(y1-y0)/L,nx=-ty,ny=tx;
   const n=Math.max(1,Math.ceil(L/4));
   for(let k=0;k<n;k++){const a=k/n*L,b=(k+1)/n*L,ax=x0+tx*a,ay=y0+ty*a,bx=x0+tx*b,by=y0+ty*b;
    if(0){
}
    // lampy každých ~32 m striedavo na stranách, 0,8 m za obrubníkom (na chodníku)
    acc+=b-a;if(acc>32){acc=0;side=-side;const lx=(ax+bx)/2+nx*side*(w/2+.95),ly=(ay+by)/2+ny*side*(w/2+.95);if(!onRoad(lx,ly)&&!onRoad(lx+nx*side*.6,ly+ny*side*.6))LAMPS.push([lx,ly,Math.atan2(ny*side,-nx*side)])}}}}
 const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(P.slice(0,np),3));g.setAttribute('normal',new T3.BufferAttribute(N.slice(0,np),3));g.setAttribute('cu',new T3.BufferAttribute(U.slice(0,nu),2));g.computeBoundingSphere();P=N=U=null;
 const NZ=window.RC_PBR.GLSL_NOISE;
 const cmat=new T3.MeshStandardMaterial({color:0xbdb8ae,roughness:.88,metalness:0,side:T3.DoubleSide});
 cmat.onBeforeCompile=sh=>{sh.vertexShader='attribute vec2 cu;varying vec2 vCu;varying vec3 vWq;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCu=cu;vWq=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec2 vCu;varying vec3 vWq;\n'+NZ+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {float j=abs(fract(vCu.x)-.5);float jt=smoothstep(.488,.496,j);float pc=floor(vCu.x);
   diffuseColor.rgb*=(1.0-.55*jt)*(.9+.16*h21(vec2(pc,3.1)))*(.86+.22*fbm2(vWq.xz*3.1+vWq.y*5.0));
   diffuseColor.rgb*=1.0-.25*(1.0-smoothstep(.0,.35,vCu.y))*fbm2(vWq.xz*.7);}`)};
 cmat.customProgramCacheKey=()=>'obrubnik_v4';
 const cm=new T3.Mesh(g,cmat);cm.name='obrubniky';cm.receiveShadow=true;cm.castShadow=false;G.real.add(cm);
 // fro-110: vodorovné značenie — plochý pás 12 cm v rovine vozovky (2 cm nad zemou + polygonOffset), biela s opotrebením (šum -> diery)
 // stredová prerušovaná čiara 3 m / 6 m (cesty pre 2 pruhy, šírka >= 5,5 m), krajné súvislé čiary pri hlavných cestách (trieda <= 2);
 // vynechané pri koncoch úsekov (križovatky) a tam, kde sú obe strany vozovkou inej cesty
 let MP=[],MU=[];const mq=(x0,y0,x1,y1,hw,u0,u1)=>{const L=Math.hypot(x1-x0,y1-y0);if(L<.2)return;const tx=(x1-x0)/L,ty=(y1-y0)/L,nx=-ty*hw,ny=tx*hw;
  const A=[x0+nx,y0+ny],B=[x1+nx,y1+ny],Cq=[x1-nx,y1-ny],Dq=[x0-nx,y0-ny],h=q=>gH(q[0],q[1])+.02;
  for(const q of [A,B,Cq,A,Cq,Dq]){MP.push(q[0]-W/2,h(q),q[1]-H/2)}MU.push(u0,0,u1,0,u1,1,u0,0,u1,1,u0,1)};
 let nM=0;
 for(const r of RRD){if(r.c<1||r.c>4||r.br)continue;const w=r.w||4,p=r.p;if(w<5.5)continue;
  let tot=0;for(let i=0;i+3<p.length;i+=2)tot+=Math.hypot(p[i+2]-p[i],p[i+3]-p[i+1]);if(tot<24)continue;
  const lines=[[0,'d']];if(r.c<=2&&w>=7)lines.push([w/2-.35,'s'],[-(w/2-.35),'s']);
  let acc=0;
  for(let i=0;i+3<p.length;i+=2){const x0=p[i],y0=p[i+1],x1=p[i+2],y1=p[i+3],L=Math.hypot(x1-x0,y1-y0);if(L<.3){continue}
   const tx=(x1-x0)/L,ty=(y1-y0)/L,nx=-ty,ny=tx,st=1.5;
   for(let a=0;a<L-1e-3;a+=st){const b=Math.min(L,a+st),da=acc+a,db=acc+b;if(da<10||db>tot-10)continue;
    const mx=x0+tx*(a+b)/2,my=y0+ty*(a+b)/2;if(onRoad(mx+nx*(w/2+1.6),my+ny*(w/2+1.6))&&onRoad(mx-nx*(w/2+1.6),my-ny*(w/2+1.6)))continue;
    for(const [off,k] of lines){if(k==='d'&&(da%9)>=3)continue;
     mq(x0+tx*a+nx*off,y0+ty*a+ny*off,x0+tx*b+nx*off,y0+ty*b+ny*off,.06,da,db);nM++}}
   acc+=L}}
 if(MP.length){const mg2=new T3.BufferGeometry();mg2.setAttribute('position',new T3.Float32BufferAttribute(MP,3));mg2.setAttribute('cu',new T3.Float32BufferAttribute(MU,2));
  mg2.computeVertexNormals();MP=MU=null;
  const mm=new T3.MeshStandardMaterial({color:0xe2dfd6,roughness:.72,metalness:0,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  mm.onBeforeCompile=sh=>{sh.vertexShader='attribute vec2 cu;varying vec2 vCu;varying vec3 vWq;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCu=cu;vWq=(modelMatrix*vec4(transformed,1.0)).xyz;');
   sh.fragmentShader='varying vec2 vCu;varying vec3 vWq;\n'+NZ+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   {float wr=fbm2(vWq.xz*1.9)*.7+vn2(vWq.xz*14.0)*.3;if(wr<.3)discard;diffuseColor.rgb*=.78+.22*smoothstep(.3,.6,wr);
    diffuseColor.rgb*=.9+.1*vn2(vec2(vCu.x*.7,vCu.y*3.0));}`)};
  mm.customProgramCacheKey=()=>'znacenie_v4';
  const mk=new T3.Mesh(mg2,mm);mk.name='znacenie';mk.receiveShadow=true;G.real.add(mk);ST.markTris=MP?0:Math.round(mg2.attributes.position.count/3)}
 ST.marks=nM;
 // lampa: stĺp 8 m + rameno + svietidlo (InstancedMesh)
 const parts=[];const pole=new T3.CylinderGeometry(.06,.1,8,8,1,true);pole.translate(0,4,0);parts.push(pole);
 const arm=new T3.CylinderGeometry(.04,.04,1.4,6,1,true);arm.rotateZ(Math.PI/2);arm.translate(.65,7.9,0);parts.push(arm);
 const head=new T3.BoxGeometry(.7,.16,.3);head.translate(1.3,7.85,0);parts.push(head);
 const LP=[],LN=[];for(const q of parts){const n=q.index?q.toNonIndexed():q;LP.push(...n.attributes.position.array);LN.push(...n.attributes.normal.array);q.dispose()}
 const lg=new T3.BufferGeometry();lg.setAttribute('position',new T3.Float32BufferAttribute(LP,3));lg.setAttribute('normal',new T3.Float32BufferAttribute(LN,3));
 const lm=new T3.InstancedMesh(lg,new T3.MeshStandardMaterial({color:0x5b5f62,roughness:.45,metalness:.7}),Math.max(1,LAMPS.length));lm.count=LAMPS.length;
 const o=new T3.Object3D();LAMPS.forEach((q,i)=>{o.position.set(q[0]-W/2,gH(q[0],q[1]),q[1]-H/2);o.rotation.set(0,q[2],0);o.updateMatrix();lm.setMatrixAt(i,o.matrix)});
 lm.castShadow=true;lm.receiveShadow=true;lm.name='lampy';lm.computeBoundingSphere();G.real.add(lm);
 ST.curbs=nC;ST.curbTris=Math.round(g.attributes.position.count/3);ST.lamps=LAMPS.length}
timed('real_ulice',street);mem('obrubníky a lampy');await tick();

// ---------------- stromy (fro-105): 6 druhov + topoľ, alfa listy/ihličie, kríky na okraji lesa, sezóna z ?sezona= ----------------
async function trees(){
 // fro-105: 6 druhov + topoľ z dát; koruna = zhluk gúľ s alfa-textúrou listov (rozstrapkaný obrys, mäkké normály),
 // smrek = vrstvené kužele s ihličím, borovica = plochá koruna vysoko na kmeni, breza = úzka svetlá koruna s bielym kmeňom,
 // kríky na okraji lesa a v podraste. Farby z jednej premennej SEZONA (?sezona=leto|jar|jesen), predvolené leto.
 const RTR=C.RTR,LC=D.lc,UM=D.um,lcAt=(x,y)=>{const i=Math.floor(x/10),j=Math.floor(y/10);if(i<0||j<0||i>=D.lcW||j>=D.lcH)return 0;return LC[j*D.lcW+i]},
  isForest=t=>{const i=Math.floor(t.x/10),j=Math.floor(t.y/10),q=j*D.lcW+i;return LC[q]===10&&!(UM&&UM[q])};
 const SEZ=(new URLSearchParams(location.search).get('sezona')||'leto');
 // [odtieň, sýtosť, svetlosť] pre: les listnatý, mesto listnatý, breza, ihličnatý, krík
 const SP={leto:{fl:[.25,.52,.15],cl:[.24,.46,.24],bz:[.22,.5,.3],co:[.36,.36,.11],bu:[.23,.5,.2]},
  jar:{fl:[.23,.6,.22],cl:[.22,.55,.3],bz:[.2,.6,.38],co:[.35,.38,.13],bu:[.21,.58,.26]},
  jesen:{fl:[.09,.6,.24],cl:[.11,.62,.32],bz:[.13,.7,.4],co:[.36,.34,.11],bu:[.08,.5,.24]}}[SEZ]||null;
 ST.sezona=SEZ;
 // --- textúry listov a ihličia (alfa) ---
 function leafTex(conifer){const S=256,c=cvs(S,S),g=c.getContext('2d');let s=conifer?77:55;const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
  if(!conifer){for(let k=0;k<1500;k++){const x=r()*S,y=r()*S,v=150+r()*105|0,a=r()*6.3,l=5+r()*6;
    for(const [ox,oy] of [[0,0],[S,0],[-S,0],[0,S],[0,-S]]){g.fillStyle=`rgb(${v},${v},${v*.92|0})`;g.beginPath();g.ellipse(x+ox,y+oy,l,l*.55,a,0,7);g.fill()}}}
  else{g.fillStyle='rgb(200,200,190)';g.fillRect(0,0,S,S*.72);
   for(let k=0;k<900;k++){const x=r()*S,y=r()*S*.95,v=120+r()*120|0;g.strokeStyle=`rgb(${v},${v},${v*.9|0})`;g.lineWidth=1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*10,y+6+r()*12);g.stroke()}}
  const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;t.colorSpace=T3.SRGBColorSpace;t.anisotropy=MAXANI;return t}
 // --- geometria koruny: zhluk gúľ, normály zmiešané so smerom od stredu koruny (mäkké tienenie), UV sférické ---
 function crown(blobs,det,cy,uvk){const P=[],N=[],U=[],Cc=[];let y0=1e9,y1=-1e9;
  for(const [bx,by,bz,br,sy] of blobs){const g=new T3.IcosahedronGeometry(br,det),g2=g.toNonIndexed(),p=g2.attributes.position;
   for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=1+.18*Math.sin(x*13+z*7+bx*5)*Math.cos(y*11+bz*3);x*=k;y*=k*(sy||1);z*=k;
    const X=x+bx,Y=y+by,Z=z+bz;P.push(X,Y,Z);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
    let nx=X,ny=(Y-cy)*.8,nz=Z;const l=Math.hypot(nx,ny,nz)||1,bl=Math.hypot(x,y,z)||1;N.push(nx/l*.65+x/bl*.35,ny/l*.65+y/bl*.35,nz/l*.65+z/bl*.35);
    U.push((Math.atan2(Z,X)/6.283+.5)*uvk,Y*uvk*1.4)}g.dispose();g2.dispose()}
  for(let i=1;i<P.length;i+=3){const t=(P[i]-y0)/Math.max(1e-6,y1-y0),k=.45+.55*Math.pow(t,.7);Cc.push(k,k,k)}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));
  b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));b.setAttribute('color',new T3.Float32BufferAttribute(Cc,3));return b}
 function mergeC(gs){const out=new T3.BufferGeometry();for(const n of ['position','normal','uv','color']){const arrs=gs.map(g=>g.attributes[n].array),L=arrs.reduce((a,b)=>a+b.length,0),A=new Float32Array(L);let o=0;for(const a of arrs){A.set(a,o);o+=a.length}out.setAttribute(n,new T3.BufferAttribute(A,gs[0].attributes[n].itemSize))}gs.forEach(g=>g.dispose());return out}
 // smrek: 5 vrstiev kužeľov, UV v = výška vo vrstve (ihličie s rozstrapkaným spodným okrajom)
 function spruce(){const P=[],N=[],U=[],Cc=[],L=5,seg=8;
  for(let l=0;l<L;l++){const yb=.06+l*.17,yt=yb+.34,rb=.5*(1-l/L*.82),a0=l*.7;
   for(let s=0;s<seg;s++){const a=a0+s/seg*6.283,b=a0+(s+1)/seg*6.283,am=(a+b)/2;
    const v=[[Math.cos(a)*rb,yb,Math.sin(a)*rb],[Math.cos(b)*rb,yb,Math.sin(b)*rb],[0,yt,0]];P.push(...v[0],...v[1],...v[2]);
    const nn=[Math.cos(am)*.8,.55,Math.sin(am)*.8];N.push(...nn,...nn,...nn);U.push(s/seg*2,0,(s+1)/seg*2,0,(s+.5)/seg*2,1);
    const k0=.4+.6*(yb),k1=.45+.55*yt;Cc.push(k0,k0,k0,k0,k0,k0,k1,k1,k1)}}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));
  b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));b.setAttribute('color',new T3.Float32BufferAttribute(Cc,3));return b}
 // jednotková koruna: výška 0..1, šírka ~1
 // fro-107: koruna z kariet s fotografickými listami (Poly Haven CC0, alfa) — 18–40 kariet na strom, normály od stredu koruny
 // (mäkké tienenie), farba vertexov = vnútorné zatienenie; s fotografiou listov žiadna „lízanka“ ani hladká guľa
 const PBRL=window.RC_PBR&&window.RC_PBR.lib()&&window.PBR&&window.PBR.leaves;
 function cards(n,seed,shape,cs,vert){let s=seed;const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};const P=[],N=[],U=[],Cc=[];
  for(let k=0;k<n;k++){const q=shape(r);const x=q[0],y=q[1],z=q[2],sz=cs*(.75+r()*.5);
   const a=r()*6.283,t=(vert?.15:.6)*(r()-.5)+(vert?0:(r()-.5)*.8),ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(t),st=Math.sin(t);
   const ux=ca*sz/2,uz=sa*sz/2,vx=-sa*st*sz/2,vy=ct*sz/2,vz=ca*st*sz/2;
   const V=[[x-ux-vx,y-vy,z-uz-vz],[x+ux-vx,y-vy,z+uz-vz],[x+ux+vx,y+vy,z+uz+vz],[x-ux+vx,y+vy,z-uz+vz]],UV=[[0,0],[1,0],[1,1],[0,1]];
   const rot=Math.floor(r()*4);
   for(const t3 of [[0,1,2],[0,2,3]])for(const m of t3){const v=V[m];P.push(v[0],v[1],v[2]);
    let nx=v[0],ny=(v[1]-.55)*.9+.25,nz=v[2];const l=Math.hypot(nx,ny,nz)||1;N.push(nx/l,ny/l,nz/l);const uv=UV[(m+rot)%4];U.push(uv[0],uv[1]);
    const dd=Math.min(1,Math.hypot(v[0],(v[1]-.55)*1.2,v[2])/.5),k2=.5+.5*dd*(.6+.4*v[1]);Cc.push(k2,k2,k2)}}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));
  b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));b.setAttribute('color',new T3.Float32BufferAttribute(Cc,3));return b}
 const ell=(cx,cy,rx,ry)=>r=>{let x,y,z;do{x=r()*2-1;y=r()*2-1;z=r()*2-1}while(x*x+y*y+z*z>1);const k=.55+.45*Math.cbrt(r());return [x*rx*k+cx,y*ry*k+cy,z*rx*k]};
 const multi=(L)=>r=>{const e=L[Math.floor(r()*L.length)];return ell(...e)(r)};
 const cone=(h0,h1,r0)=>r=>{const y=h0+(h1-h0)*Math.pow(r(),.8),rr=r0*(1-(y-h0)/(h1-h0))*(.6+.4*r()),a=r()*6.283;return [Math.cos(a)*rr,y,Math.sin(a)*rr]};
 const GEO=PBRL?[
  cards(34,11,multi([[0,.55,.5,.4],[.2,.45,.32,.3],[-.22,.5,.32,.32],[.05,.78,.3,.22]]),.52),  // 0 lipa/dub — nepravidelná koruna z laloku
  cards(30,23,multi([[0,.55,.48,.42],[.15,.7,.3,.25],[-.18,.4,.3,.25]]),.5),                    // 1 javor/ovocný
  cards(22,37,multi([[0,.5,.26,.45],[.08,.75,.18,.22],[-.06,.3,.2,.2]]),.32,true),             // 2 breza — riedka, previsnutá
  cards(34,41,cone(.04,1,.5),.48,true),                                                          // 3 smrek — kužeľ ihličia
  cards(24,53,multi([[0,.62,.5,.22],[.25,.55,.3,.18],[-.25,.7,.3,.18]]),.42),                    // 4 borovica — plochá koruna
  cards(12,61,ell(0,.42,.5,.4),.58),                                                              // 5 krík
  cards(26,71,ell(0,.5,.22,.5),.4,true)]:[                                                       // 6 topoľ — stĺpovitý
  (()=>{const a=crown([[0,.52,0,.38]],1,.5,1.6),b=crown([[.22,.4,.12,.28],[-.2,.44,-.12,.28],[.04,.74,-.1,.24]],0,.5,1.6);return mergeC([a,b])})(),
  crown([[0,.5,0,.42]],1,.5,1.4),crown([[0,.42,0,.3,1.5],[.06,.72,.04,.2,1.4]],0,.5,1.8),spruce(),
  crown([[0,.5,0,.42,.45],[.22,.42,.1,.28,.5],[-.2,.55,-.08,.3,.45]],0,.5,1.4),crown([[0,.4,0,.42,.8],[.25,.32,.1,.3,.8]],0,.4,1.6),
  crown([[0,.32,0,.2,2.2],[0,.62,0,.17,2.0]],0,.5,1.8)];
 const NM=['lipa_dub','javor_ovocny','breza','smrek','borovica','kriky','topol'];
 const LT=leafTex(false),NT=leafTex(true);
 // fotografické karty: lipa/dub/krík = tree_small_02, javor/breza/topoľ = island_tree_02, smrek/borovica = fir_tree_01
 const LTX={};if(PBRL){for(const k of Object.keys(PBRL)){const im=new Image();im.src=PBRL[k];await im.decode();const t=new T3.Texture(im);t.colorSpace=T3.SRGBColorSpace;t.anisotropy=Math.min(8,MAXANI);t.needsUpdate=true;LTX[k]=t}}
 const WIND={value:0};
 const mk=k=>{const map=PBRL?LTX[[ 'broad','broad2','broad2','conifer','pine','broad','broad2'][k]]:(k===3?NT:LT);
  const m=new T3.MeshStandardMaterial({color:0xffffff,map,vertexColors:true,alphaTest:PBRL?.5:.42,side:T3.DoubleSide,roughness:.85,metalness:0,envMapIntensity:.5});
  // jemné hojdanie vo vetre (vertex shader): výchylka rastie s výškou v korune, fáza z polohy stromu
  // pokrytie alfy pri oddialení: v menších mipmapách alfa klesá pod prah a koruny by sa rozpadli -> zvýšiť podľa úrovne mipmapy
  if(PBRL)m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>','{vec2 q=vMapUv*512.0;float lod=max(0.0,0.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.0+lod*0.45;}\n#include <alphatest_fragment>');
   sh.uniforms.uWind=WIND;sh.vertexShader='uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n {float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;float a=position.y*position.y*.035;transformed.x+=sin(uWind*1.7+ph)*a;transformed.z+=cos(uWind*1.3+ph*1.3)*a*.7;}\n#endif')};
  return m};
 // --- rozmiestnenie: druh podľa typu z dát (listnatý/ihličnatý/topoľ), polohy (les/mesto) a hashu ---
 const items=[];let nF=0;
 for(let i=0;i<RTR.length;i++){const t=RTR[i],ty=t.t>2?0:t.t,fo=isForest(t),r=hash(i*7+3);if(fo)nF++;
  let sp=ty===2?6:ty===1?(hash(i*11+5)<.4?4:3):fo?(r<.78?0:r<.95?1:2):(r<.4?0:r<.85?1:2);
  items.push({x:t.x,y:t.y,s:t.s,sp,fo,i});
  // okraj lesa: kríky smerom von; podrast vnútri
  if(fo){const ox=lcAt(t.x+10,t.y)!==10?1:lcAt(t.x-10,t.y)!==10?-1:0,oy=lcAt(t.x,t.y+10)!==10?1:lcAt(t.x,t.y-10)!==10?-1:0;
   if((ox||oy)&&hash(i*19+1)<.7)items.push({x:t.x+ox*(3+hash(i*23)*3),y:t.y+oy*(3+hash(i*29)*3),s:2.5+hash(i*31)*2.5,sp:5,fo:false,i:i+900000});
   else if(hash(i*37+2)<(PBRL?.18:.12))items.push({x:t.x+(hash(i*41)-.5)*6,y:t.y+(hash(i*43)-.5)*6,s:1.8+hash(i*47)*1.6,sp:5,fo:true,i:i+1900000})}}
 const N=[0,0,0,0,0,0,0];for(const it of items)N[it.sp]++;
 const IM=GEO.map((g,k)=>{const m=new T3.InstancedMesh(g,mk(k),Math.max(1,N[k]));m.count=N[k];m.name='stromy_'+NM[k];return m});
 // fro-107: kmeň + 3 vetvy smerujúce do koruny (nie palička pod guľou), kôra PBR (Poly Haven bark_brown_02)
 const trunk=(()=>{const parts=[];const c0=new T3.CylinderGeometry(.06,.13,1,8,1,true);c0.translate(0,.5,0);parts.push(c0);
  if(PBRL)for(let k=0;k<3;k++){const a=k*2.1+.4,c=new T3.CylinderGeometry(.025,.05,.42,5,1,true);c.translate(0,.21,0);c.rotateZ(.75);c.rotateY(a);c.translate(0,.62+k*.07,0);parts.push(c)}
  const P=[],N=[],U=[];for(const g of parts){const n=g.index?g.toNonIndexed():g;P.push(...n.attributes.position.array);N.push(...n.attributes.normal.array);U.push(...n.attributes.uv.array);g.dispose()}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));return b})();
 const nT=items.filter(t=>t.sp!==5).length;
 const BARK=PBRL&&window.RC_PBR.lib().extra.bark;if(BARK){BARK.a.repeat.set(2,3);BARK.n.repeat.set(2,3);BARK.r.repeat.set(2,3)}
 const mT=new T3.InstancedMesh(trunk,BARK?window.RC_PBR.barkMat(BARK):new T3.MeshStandardMaterial({color:0xffffff,roughness:1}),Math.max(1,nT));mT.name='stromy_kmene';
 const o=new T3.Object3D(),cc=new T3.Color(),K=[0,0,0,0,0,0,0];let kt=0;
 const hsl=(b,r,r2,dl)=>cc.setHSL(b[0]+(r-.5)*.035,Math.min(1,b[1]+(r2-.5)*.16),Math.max(.04,b[2]*(.78+r*.44)+(dl||0)));
 for(const it of items){const i=it.i,sp=it.sp,r=hash(i*3+1),r2=hash(i*5+2),r3=hash(i*13+7);
  // les: väčší rozptyl a mierne väčšie koruny -> súvislý, hustý porast
  const d=Math.max(sp===5?1.4:2,it.s)*(it.fo?.95+r*.5:.9+r*.25);
  const hgt=sp===0?d*(1.5+r2*.4):sp===1?d*(1.25+r2*.3):sp===2?d*(2.2+r2*.5):sp===3?d*(2.5+r2*.6):sp===4?d*(2.0+r2*.5):sp===5?d*(.6+r2*.3):d*(3.4+r2*.6);
  // výška kmeňa pod korunou, výška koruny
  const trH=sp===3?hgt*.12:sp===4?hgt*.55:sp===2?hgt*.3:sp===5?0:sp===6?hgt*.15:hgt*.32,crH=hgt-trH*.85,cw=sp===2?d*.75:sp===6?d*.55:sp===4?d*1.05:d;
  const y=hAt(it.x,it.y)-.2,sq=.86+r3*.28;
  o.position.set(it.x-W/2,y+trH*.85,it.y-H/2);o.rotation.set(it.fo?(r3-.5)*.08:0,r*6.283,it.fo?(r2-.5)*.08:0);o.scale.set(cw*sq,crH,cw/sq);o.updateMatrix();
  IM[sp].setMatrixAt(K[sp],o.matrix);
  if(SP){if(sp===3||sp===4)hsl(SP.co,r,r2,sp===4?.02:0);else if(sp===2)hsl(SP.bz,r,r2,it.fo?-.08:0);else if(sp===5)hsl(SP.bu,r,r2,it.fo?-.03:0);else hsl(it.fo?SP.fl:SP.cl,r,r2,sp===1?.02:0)}
  if(PBRL){const mx=Math.max(cc.r,cc.g,cc.b,1e-3);cc.setRGB(cc.r/mx,cc.g/mx,cc.b/mx).lerp(new T3.Color(1,1,1),.72).multiplyScalar((it.fo?.9:1.0)*(.85+r3*.3))}
  IM[sp].setColorAt(K[sp]++,cc);
  if(sp!==5){const tw=Math.max(.9,d*.85)*(sp===4?.9:sp===2?.7:1);o.rotation.set(0,r*6.283,0);o.position.set(it.x-W/2,y,it.y-H/2);o.scale.set(tw,trH+crH*.3,tw);o.updateMatrix();mT.setMatrixAt(kt,o.matrix);
   mT.setColorAt(kt++,PBRL?cc.setHex(sp===2?0xcfcac0:sp===4?0x9a6a4a:0x6a5a4a):cc.setHex(sp===2?0xd9d6cc:sp===4?0x8a5a3a:0x4a3d30))}}
 for(const m of IM){m.castShadow=true;m.receiveShadow=true;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();
  m.customDepthMaterial=new T3.MeshDepthMaterial({depthPacking:T3.RGBADepthPacking,map:m.material.map,alphaTest:.42});G.real.add(m)}
 if(PBRL&&IM[0])IM[0].onBeforeRender=()=>{WIND.value=performance.now()/1000};
 mT.count=kt;mT.castShadow=true;mT.receiveShadow=true;if(mT.instanceColor)mT.instanceColor.needsUpdate=true;mT.computeBoundingSphere();G.real.add(mT);
 ST.nTrees=items.length;ST.nTreesTyp=Object.fromEntries(NM.map((n,k)=>[n,N[k]]));ST.nTreesLes=nF;ST.nTreesData=RTR.length;
 let tt=0;IM.forEach((m,k)=>{const g=GEO[k];tt+=(g.index?g.index.count:g.attributes.position.count)/3*m.count});tt+=12*kt;ST.treeTris=Math.round(tt);
}

// ---------------- fro-117 (v7): stromy pre pohľad zhora — zaoblená koruna zo 3–4 nízkopolygónových zhlukov, textúra lístia,
// 4 tvary + krík, bunky 300 m (frustum culling po bunkách aj v tieni), vzdialené bunky jedna guľa na strom (LOD),
// nad jednotkou sa koruna rozpustí do polovice (šachovnicové vynechanie pixelov) — jednotka pod stromom ostane vidieť ----------------
async function trees7(){
 const RTR=C.RTR,LC=D.lc,UM=D.um,lcAt=(x,y)=>{const i=Math.floor(x/10),j=Math.floor(y/10);if(i<0||j<0||i>=D.lcW||j>=D.lcH)return 0;return LC[j*D.lcW+i]},
  isForest=t=>{const i=Math.floor(t.x/10),j=Math.floor(t.y/10),q=j*D.lcW+i;return LC[q]===10&&!(UM&&UM[q])};
 const SP={fl:[.25,.5,.16],cl:[.24,.46,.24],bz:[.22,.5,.3],co:[.36,.36,.12],bu:[.23,.5,.2]};
 function crown(blobs,cy,d0){const P=[],N=[],U=[],Cc=[];let y0=1e9,y1=-1e9;
  // fro-121 (v8): hlavný zhluk detail 1 (80 trojuholníkov), ostatné detail 0 (20) — zhora pri 150–330 m bez viditeľného rozdielu, ~2× menej trojuholníkov
  let bi=0;for(const [bx,by,bz,br,sy] of blobs){const g=new T3.IcosahedronGeometry(br,(bi++===0&&!d0)?1:0),g2=g.toNonIndexed(),p=g2.attributes.position;
   for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=1+.14*Math.sin(x*13+z*7+bx*5)*Math.cos(y*11+bz*3);x*=k;y*=k*(sy||1);z*=k;
    const X=x+bx,Y=y+by,Z=z+bz;P.push(X,Y,Z);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
    let nx=X,ny=(Y-cy)*.8,nz=Z;const l=Math.hypot(nx,ny,nz)||1,bl=Math.hypot(x,y,z)||1;N.push(nx/l*.6+x/bl*.4,ny/l*.6+y/bl*.4,nz/l*.6+z/bl*.4);
    U.push(X*1.7+bx,Z*1.7+bz)}g.dispose();g2.dispose()}
  for(let i=1;i<P.length;i+=3){const t=(P[i]-y0)/Math.max(1e-6,y1-y0),k=.5+.5*Math.pow(t,.6);Cc.push(k,k,k)}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));
  b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));b.setAttribute('color',new T3.Float32BufferAttribute(Cc,3));return b}
 // ihličnan: 3 vrstvy kužeľa (7 strán) so zošikmenými okrajmi — zhora tmavý hrot s plynulým obrysom, nie hviezdica z kartičiek
 function conifer(){const P=[],N=[],U=[],Cc=[],L=3,seg=7;
  for(let l=0;l<L;l++){const yb=.05+l*.28,yt=Math.min(1,yb+.5),rb=.5*(1-l/L*.55),a0=l*.45;
   for(let s=0;s<seg;s++){const a=a0+s/seg*6.283,b=a0+(s+1)/seg*6.283,am=(a+b)/2;
    const v=[[Math.cos(a)*rb,yb,Math.sin(a)*rb],[Math.cos(b)*rb,yb,Math.sin(b)*rb],[0,yt,0]];P.push(...v[0],...v[1],...v[2]);
    const nn=[Math.cos(am)*.75,.62,Math.sin(am)*.75];N.push(...nn,...nn,...nn);U.push(v[0][0]*2,v[0][2]*2,v[1][0]*2,v[1][2]*2,0,0);
    const k0=.5+.4*yb,k1=.6+.4*yt;Cc.push(k0,k0,k0,k0,k0,k0,k1,k1,k1)}}
  const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(P,3));b.setAttribute('normal',new T3.Float32BufferAttribute(N,3));
  b.setAttribute('uv',new T3.Float32BufferAttribute(U,2));b.setAttribute('color',new T3.Float32BufferAttribute(Cc,3));return b}
 // 0 listnatý guľatý (lipa, dub), 1 listnatý široký plochší (javor, borovica zhora), 2 ihličnan, 3 stĺpovitý (topoľ, breza), 4 krík
 const GEO=[crown([[0,.56,0,.38],[.24,.46,.12,.27],[-.22,.5,-.13,.27],[.03,.74,-.06,.22]],.5),
  crown([[0,.52,0,.42,.7],[.27,.47,.1,.28,.75],[-.25,.52,-.12,.28,.75]],.5),conifer(),
  crown([[0,.36,0,.22,1.9],[0,.66,0,.18,1.7]],.5),crown([[0,.42,0,.42,.8],[.24,.34,.1,.3,.8]],.4)];
 // fro-121 (v8): vzdialená LOD (bunky > 900 m, celé bojisko) — 1 zhluk detail 0 (20 trojuholníkov) namiesto 80; pri 2 km/1600 px je strom 3–6 px
 const FAR=crown([[0,.52,0,.47,.85]],.5,true);
 // fro-121 (v8): ?tshp=0 vráti tieň z plných korún (meranie)
 const SHPROXY=new URLSearchParams(location.search).get('tshp')!=='0',SHG=new T3.IcosahedronGeometry(.47,0);SHG.scale(1,.85,1);SHG.translate(0,.52,0);
 // textúra lístia bez alfy (koruna je plná, šum listov len v jase)
 const lt=(()=>{const S=256,c=cvs(S,S),g=c.getContext('2d');g.fillStyle='rgb(150,150,140)';g.fillRect(0,0,S,S);let s=55;const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
  for(let k=0;k<2200;k++){const x=r()*S,y=r()*S,v=110+r()*145|0,a=r()*6.3,l=4+r()*6;for(const [ox,oy] of [[0,0],[S,0],[-S,0],[0,S],[0,-S]]){g.fillStyle=`rgb(${v},${v},${v*.92|0})`;g.beginPath();g.ellipse(x+ox,y+oy,l,l*.55,a,0,7);g.fill()}}
  const t=new T3.CanvasTexture(c);t.wrapS=t.wrapT=T3.RepeatWrapping;t.colorSpace=T3.SRGBColorSpace;t.anisotropy=Math.min(4,MAXANI);try{R.initTexture(t);free(c)}catch(e){}return t})();
 const UU=window.RC_TREEFADE={value:Array.from({length:8},()=>new T3.Vector4(0,0,0,0))};
 const mat=new T3.MeshStandardMaterial({color:0xffffff,map:lt,vertexColors:true,roughness:.9,metalness:0,envMapIntensity:.5});
 mat.onBeforeCompile=sh=>{sh.uniforms.uU=UU;
  sh.vertexShader='varying vec3 vWpT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n {vec4 wq=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWpT=(modelMatrix*wq).xyz;}');
  sh.fragmentShader='varying vec3 vWpT;uniform vec4 uU[8];\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n {bool cut=false;for(int i=0;i<8;i++){if(uU[i].z>0.0&&distance(vWpT.xz,uU[i].xy)<uU[i].z)cut=true;}\n  if(cut&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0)<1.0)discard;}')};
 mat.customProgramCacheKey=()=>'strom_v7';
 // discard v shaderi vypína na GPU Apple skoré vyraďovanie podľa hĺbky (HSR) -> priesvitný materiál len v bunkách pri jednotkách
 const matF=mat,matP=new T3.MeshStandardMaterial({color:0xffffff,map:lt,vertexColors:true,roughness:.9,metalness:0,envMapIntensity:.5});
 const CELL=300,cells=new Map(),cell=(x,y)=>{const k=Math.floor(x/CELL)+'_'+Math.floor(y/CELL);let c=cells.get(k);if(!c)cells.set(k,c={x:(Math.floor(x/CELL)+.5)*CELL,y:(Math.floor(y/CELL)+.5)*CELL,it:[]});return c};
 let nF=0,nSkip=0;const trunks=[];
 for(let i=0;i<RTR.length;i++){const t=RTR[i],ty=t.t>2?0:t.t,fo=isForest(t),r=hash(i*7+3);
  // fro-135: v obdĺžniku prekreslenej snímky (&scn) sú stromy už v obrázku
  if(window.RC_SCN&&RC_SCN.skipTree(t.x,t.y))continue;
  // fro-225: mimo výseku bojiska (window.RC_KEEP z hry) žiadne 3D stromy — sú v plochej snímke
  if(typeof window.RC_KEEP==='function'&&!window.RC_KEEP(t.x,t.y)){ST.f225TreeSkip=(ST.f225TreeSkip||0)+1;continue}
  if(fo)nF++;
  const sp=ty===2?3:ty===1?(hash(i*11+5)<.4?1:2):fo?(r<.62?0:r<.92?1:3):(r<.45?0:r<.85?1:3);
  cell(t.x,t.y).it.push({x:t.x,y:t.y,s:t.s,sp,fo,i,co:ty===1,bz:ty!==2&&sp===3});
  // okraj lesa: krík smerom von (podrast vo vnútri lesa zhora nevidno -> vynechaný)
  if(fo){const ox=lcAt(t.x+10,t.y)!==10?1:lcAt(t.x-10,t.y)!==10?-1:0,oy=lcAt(t.x,t.y+10)!==10?1:lcAt(t.x,t.y-10)!==10?-1:0;
   if((ox||oy)&&hash(i*19+1)<.5){const x=t.x+ox*(3+hash(i*23)*3),y=t.y+oy*(3+hash(i*29)*3);cell(x,y).it.push({x,y,s:2.5+hash(i*31)*2.5,sp:4,fo:false,i:i+900000})}else nSkip++}}
 const o=new T3.Object3D(),cc=new T3.Color(),LOD=[];let nI=0,tt=0,nTilt=0;
 const hsl=(b,r,r2,dl)=>cc.setHSL(b[0]+(r-.5)*.04,Math.min(1,b[1]+(r2-.5)*.16),Math.max(.04,b[2]*(.78+r*.44)+(dl||0)));
 for(const c of cells.values()){const N=[0,0,0,0,0];for(const it of c.it)N[it.sp]++;
  const near=GEO.map((g,k)=>N[k]?new T3.InstancedMesh(g,matP,N[k]):null),far=new T3.InstancedMesh(FAR,matP,c.it.length),K=[0,0,0,0,0];let kf=0;
  for(const it of c.it){const i=it.i,sp=it.sp,r=hash(i*3+1),r2=hash(i*5+2),r3=hash(i*13+7);
   const d=Math.max(sp===4?1.4:2,it.s)*(it.fo?.95+r*.45:.9+r*.3);
   const hgt=sp===0?d*(1.45+r2*.4):sp===1?d*(1.2+r2*.3):sp===2?d*(2.3+r2*.6):sp===3?d*(2.6+r2*.6):d*(.6+r2*.3);
   const trH=sp===2?hgt*.1:sp===4?0:sp===3?hgt*.18:hgt*.3,crH=hgt-trH*.85,cw=sp===3?d*.9:sp===1?d*1.05:d;
   const y=hAt(it.x,it.y)-.2,sq=.86+r3*.28;
   o.position.set(it.x-W/2,y+trH*.85,it.y-H/2);o.rotation.set(0,r*6.283,0);o.scale.set(cw*sq,crH,cw/sq);o.updateMatrix();
   if(sp===2)hsl(SP.co,r,r2,it.co&&hash(i*17)<.3?.02:0);else if(sp===3&&it.bz)hsl(SP.bz,r,r2,it.fo?-.08:0);else if(sp===4)hsl(SP.bu,r,r2,0);else hsl(it.fo?SP.fl:SP.cl,r,r2,sp===1?.02:0);
   // fro-121: kontrola osi — os Y inštancie musí byť zvislá (ležiace stromy)
   {const e=o.matrix.elements,ly=Math.hypot(e[4],e[5],e[6]);if(ly>0&&e[5]/ly<.999)nTilt++}
   near[sp].setMatrixAt(K[sp],o.matrix);near[sp].setColorAt(K[sp]++,cc);far.setMatrixAt(kf,o.matrix);far.setColorAt(kf++,cc);nI++;
   if(!it.fo&&sp!==4){o.position.set(it.x-W/2,y,it.y-H/2);const tw=Math.max(.8,d*.8);o.scale.set(tw,trH+crH*.3,tw);o.updateMatrix();trunks.push(o.matrix.clone())}}
  const ms=near.filter(Boolean);for(const m of ms){m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();m.name='stromy7';G.real.add(m);tt+=m.count*(m.geometry.attributes.position.count/3)}
  far.castShadow=false;far.receiveShadow=true;far.computeBoundingSphere();far.name='stromy7_dial';far.visible=false;G.real.add(far);
  // fro-121 (v8): tieň stromov kreslí len zástupné teleso (1 zhluk, 20 trojuholníkov) na vrstve 1 — hlavná kamera ho nevidí, tieňová áno;
  // matice zdieľa s LOD „far“ (bez pamäte navyše). Koruny samé tieň nevrhajú (predtým 250–320 trojuholníkov na strom aj v tieni).
  if(SHPROXY){const sp=new T3.InstancedMesh(SHG,matP,c.it.length);sp.instanceMatrix=far.instanceMatrix;sp.castShadow=true;sp.receiveShadow=false;sp.layers.set(1);sp.boundingSphere=far.boundingSphere;sp.name='stromy7_tien';G.real.add(sp);for(const m of ms)m.castShadow=false}
  LOD.push({near:ms,far,x:c.x-W/2,z:c.y-H/2,y:hAt(c.x,c.y)})}
 // kmene len pri stromoch v meste (pri 70° ich vidno pod okrajom koruny), v lese nie
 if(trunks.length){const tg=new T3.CylinderGeometry(.06,.13,1,5,1,true);tg.translate(0,.5,0);const mT=new T3.InstancedMesh(tg,new T3.MeshStandardMaterial({color:0x5a4a3a,roughness:1}),trunks.length);
  trunks.forEach((m,i)=>mT.setMatrixAt(i,m));mT.castShadow=false;mT.computeBoundingSphere();mT.name='stromy7_kmene';G.real.add(mT)}
 window.RC_TREEFADE_APPLY=()=>{let n=0;for(const c of LOD){const near=UU.value.some(u=>u.z>0&&Math.abs(u.x-c.x)<CELL/2+u.z&&Math.abs(u.y-c.z)<CELL/2+u.z);for(const m of c.near)m.material=near?matF:matP;if(near)n++}ST.treeFadeCells=n};
 // fro-123: v hre sa jednotky hýbu — bunky bez jednotky sa vracajú na nepriehľadný materiál (matP)
 const LR=+(new URLSearchParams(location.search).get('tlod'))||900;
 // fro-122: polomer LOD × CAMF.k (užší objektív = kamera ďalej, rovnaká veľkosť stromu na obrazovke pri prepnutí)
 window.RC_TLOD=cam=>{const p=cam.position,lr=LR*((window.RC_CAMF&&RC_CAMF.k)||1);let n=0;for(const c of LOD){const dx=c.x-p.x,dz=c.z-p.z,dy=c.y-p.y,nr=dx*dx+dz*dz+dy*dy<lr*lr;if(nr)n++;for(const m of c.near)m.visible=nr;c.far.visible=!nr}ST.treeCellsNear=n};
 ST.nTrees=nI;ST.treeTilted=nTilt;ST.nTreesLes=nF;ST.nTreesData=RTR.length;ST.treeCells=LOD.length;ST.treeTrisNear=Math.round(tt);ST.treeTrunks=trunks.length;ST.treesV7='koruny zhora, bunky '+CELL+' m, LOD '+LR+' m';
}
// fro-225: hra pri inom výseku v tom istom meste prestaví len budovy a stromy (src/breal/game.js)
if(window.V7)window.RC_TREES7=trees7;
{const t=performance.now();try{await (window.V7?trees7():trees())}catch(e){console.error('real_stromy',e);ST.errors.push('real_stromy: '+e.message)}ST.buildMs.real_stromy=Math.round(performance.now()-t)}mem('stromy');await tick();

// ---------------- obloha a svetlo: gradientová kupola (zenit → horizont → opar) so slnečným kotúčom ----------------
function sky(){
 const geo=new T3.SphereGeometry(8000,32,16);
 const mat=new T3.ShaderMaterial({side:T3.BackSide,depthWrite:false,fog:false,
  uniforms:{zen:{value:new T3.Color(0x4f7fb8)},hor:{value:new T3.Color(0xb3c8dd)},haze:{value:new T3.Color(0xcfd8de)},sunDir:{value:new T3.Vector3(-.55,.62,-.56).normalize()}},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}',
  fragmentShader:'uniform vec3 zen,hor,haze,sunDir;varying vec3 vD;void main(){float h=max(vD.y,0.0);vec3 c=mix(hor,zen,pow(h,0.55));c=mix(haze,c,smoothstep(0.0,0.08,h));'+
   'float s=max(dot(normalize(vD),sunDir),0.0);c+=vec3(1.0,0.93,0.8)*(pow(s,600.0)*1.4+pow(s,12.0)*0.18);if(vD.y<0.0)c=haze*0.92;gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 const m=new T3.Mesh(geo,mat);m.name='obloha';m.frustumCulled=false;m.renderOrder=-1;sc.add(m);
 C.setSky(new T3.Color(0xb3c8dd),m);
}
// fro-107: HDRI z Poly Haven — osvetlenie (PMREM), obloha, smer slnka a farba hmly; bez neho obloha z v2
{let E=null;try{E=window.RC_PBR&&window.RC_PBR.env(C)}catch(e){console.error('hdri',e);ST.errors.push('hdri: '+e.message)}
 if(E&&window.V7){C.setEnv(E);C.setSky(E.hz.clone().convertLinearToSRGB(),null);ST.sky='v7: bez kupoly (pri 70–90° obloha nie je vidieť), HDRI len na osvetlenie'}
 else if(E){try{const m=await window.RC_PBR.skyDome(C,E.hz);E.hz=m.userData.hz;C.setEnv(E);C.setSky(E.hz.clone().convertLinearToSRGB(),m);
  // okolie výrezu dobieha do farby horizontu (rovnaká ako hmla)
  const ok=G.real.getObjectByName('okolie');if(ok){ok.material.userData.fadeCol=E.hz}}catch(e){console.error('sky',e);timed('real_obloha',sky)}}
 else timed('real_obloha',sky)}
mem('obloha');
};
;
// =====================================================================
//  fro-135/136 — prekreslená letecká snímka (Scenario, štýl hry) ako zem a strechy bojiska. Len kresba.
//  Zapína URL &scn=1 | &scn=2 (len vzhľad v9 = ?breal predvolené). Bez parametra sa nič nemení — okrem rýchlej bitky
//  ?boj=trencin, kde je scn=1 predvolené (fro-165, celé mesto 2 400 × 2 000 m); &scn=0 vypne.
//  Dáta formát v2 (tools/battlemap/realism/build_scn.py): maps/breal_<slug>/scn/scn.js → RC_SCN_DATA({v:2, cells, lo, mask, …})
//   + bunky maps/breal_<slug>/scn/c_<i>_<j>.js → RC_SCN_T('i_j', data URI) a stredné m_<i>_<j>.js (fro-187, polovičné px)
//   — dočítavajú sa podľa kamery do dvoch polí textúr (NF plných + NM stredných najbližších), vzdialené sa uvoľnia; inde prehľad lo. &scnset=test číta scn_test/ (umelé dlaždice testu).
//  scn=1: 3D budovy ako vo v9, strecha = zvislá projekcia snímky, steny zafarbené podľa strechy.
//  scn=2: v pokrytí bez 3D budov — nízky hranol pôdorysu (2–4 m), tmavšie steny, strecha priamo z obrázka.
//  Stromy v pokrytí sa nestavajú (sú v obrázku); &scntr=1 ich nechá. Kolízie, pohyb, krytie a dostrely sa nemenia.
//  Okraj pokrytia: maska vzdialeností → prelínanie FE m do zeme v9 (&scnfe=, predvolene z dát 80 m);
//  voliteľné doladenie okolia v9 v páse FO m (&scnfo=, 120 m): sýtosť &scnsat= a jas &scnlum= (1 = bez zmeny).
// =====================================================================
window.RC_SCN=(function(){'use strict';
const QS=new URLSearchParams(location.search);
// fro-165: rýchla bitka ?boj=trencin má snímku predvolene (scn=1, celé mesto); &scn=0 ju vypne
// fro-205: to isté pre 7 krajských miest vlny 1 (bez balíka scn ostane ticho v9)
// fro-211: Bratislava bez predvoleného scn — špička pamäte prehliadača 2,9–3,3 GB (limit 2,6, Košice 2,5–2,6); &scn=1 zapne
const QBT=['trencin','trnava','nitra','zilina','banska_bystrica','presov','kosice'].includes((QS.get('boj')||'').toLowerCase().trim());
const MODE=(q=>q==='1'||q==='2'?+q:(q==null&&QBT?1:0))(QS.get('scn')),KEEPTR=QS.get('scntr')==='1',SET=QS.get('scnset')==='test'?'scn_test':'scn';
const num=(k,d)=>{const v=parseFloat(QS.get(k));return isFinite(v)?v:d};
// fro-187: bunky v dvoch poliach textúr (sampler2DArray — 2 samplery namiesto 4, počet vrstiev neviaže limit 16 textúr):
//  NF vrstiev plného rozlíšenia (6,8 px/m) pre najbližšie bunky, NM vrstiev strednej úrovne m_*.js (3,4 px/m) pre ďalšie v zábere;
//  prehľad lo (≤ 0,85 px/m) len mimo nich. Telefón 4 + 10 (~164 MB GPU), desktop 6 + 12 (~220 MB); &scnf= &scnm= prepíše.
const PHONE=(()=>{try{return matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<=600}catch(e){return false}})();
const NF=Math.max(1,Math.min(16,Math.round(num('scnf',PHONE?4:6)))),NM=Math.max(0,Math.min(32,Math.round(num('scnm',PHONE?10:12))));
// &scndbg=1: farba podľa zdroja (zem: plná zelená, stredná modrá, prehľad červená; strecha: azúrová, fialová, žltá) — meranie
const DBG=QS.get('scndbg')==='1';
const SLOTS=NF;
let D=null,LO=null,MK=null,CPU=null,MCPU=null,ST={},C0=null,DIR='',FE=80;
const TL={};window.RC_SCN_DATA=d=>{D=d};window.RC_SCN_T=(k,u)=>{TL[k]=u};
const want=()=>MODE>0;
const on=()=>MODE>0&&!!D&&!!LO&&!!window.V9;
function dir(slug){DIR='maps/breal_'+slug+'/'+SET+'/';return DIR}
function img(u){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('obrázok scn'));i.src=u})}
// fro-165: bunka cez ImageBitmap — WebP sa dekóduje mimo hlavného vlákna, nahratie do GPU potom ~10 ms (z Image ~60 ms,
// lebo texImage2D z <img> dekóduje znova na hlavnom vlákne); bez createImageBitmap ostáva <img>
async function bmp(u){if(typeof createImageBitmap!=='function')return img(u);
 try{const c=u.indexOf(','),bs=atob(u.slice(c+1)),ar=new Uint8Array(bs.length);for(let i=0;i<bs.length;i++)ar[i]=bs.charCodeAt(i);
  return await createImageBitmap(new Blob([ar],{type:u.slice(5,u.indexOf(';'))}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})}
 catch(e){return img(u)}}
function script(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=()=>{s.remove();res()};s.onerror=()=>{s.remove();rej(new Error('chýba '+src))};document.head.appendChild(s)})}
// spoločné uniformy (zem aj strechy): sloty sa prepínajú len zmenou .value, bez prekladu shadera
const U={gain:{value:num('scng',1.0)},lo:{value:null},loR:null,mk:{value:null},mkR:null,fe:null,adj:null,gut:{value:0},A:{value:null},M:{value:null},g:null,ix:null};
// lin: bunky bez sRGB formátu (sRGB → lineárne až v shaderi, scnL) — generateMipmap pre SRGB8_ALPHA8 stojí na ANGLE/Metal ~25 ms navyše (fro-165)
function tex(T3,im,ani,lin){const t=new T3.Texture(im);t.colorSpace=lin?T3.NoColorSpace:T3.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(ani,C0.MAXANI);t.generateMipmaps=true;
 t.minFilter=T3.LinearMipmapLinearFilter;t.magFilter=T3.LinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.needsUpdate=true;
 try{C0.R.initTexture(t);t.source.data={width:im.width,height:im.height};if(im.close)im.close();else im.src=''}catch(e){}return t}
function rgbOf(C,im,keepA){const cv=C.cvs(im.width,im.height),g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
 const d=g.getImageData(0,0,im.width,im.height).data;C.free(cv);const o=new Uint8Array(im.width*im.height*3);
 for(let i=0,j=0;i<d.length;i+=4,j+=3){o[j]=d[i];o[j+1]=d[i+1];o[j+2]=d[i+2]}o.w=im.width;o.h=im.height;return o}
// načítanie: index (prehľad + maska) pred stavbou budov; bunky až pri kamere (stream)
async function load(C){if(!want()||!D||LO||!window.V9)return false;const t0=performance.now();C0=C;
 if(C.RC&&D.slug!==C.RC.slug){ST.err='iné mesto';return false}
 if(D.v!==2){ST.err='starý formát scn (treba build_scn.py v2)';return false}
 const T3=C.T3;FE=num('scnfe',D.fe||80);
 const li=await img(D.lo.url),mi=await img(D.mask.url);
 CPU=rgbOf(C,li);MCPU=rgbOf(C,mi);
 LO=tex(T3,li,8);
 const mt=new T3.Texture(mi);mt.flipY=false;mt.generateMipmaps=false;mt.minFilter=mt.magFilter=T3.LinearFilter;mt.wrapS=mt.wrapT=T3.ClampToEdgeWrapping;mt.colorSpace=T3.NoColorSpace;mt.needsUpdate=true;
 try{C.R.initTexture(mt);mt.source.data={width:mi.width,height:mi.height};mi.src=''}catch(e){}MK=mt;
 const r=D.lo.rect,m=D.mask.rect;U.lo.value=LO;U.loR={value:new T3.Vector4(r[0],r[1],r[2],r[3])};U.mk.value=MK;U.mkR={value:new T3.Vector4(m[0],m[1],m[2],m[3])};
 U.fe={value:new T3.Vector3(FE,num('scnfo',120),0)};U.adj={value:new T3.Vector2(num('scnsat',1),num('scnlum',1))};U.gut.value=D.cells.gut_m;
 delete D.lo.url;delete D.mask.url;
 const cs=D.cells;
 // polia vrstiev (len toľko vrstiev, koľko je buniek); index bunka → vrstva v uniforme scIx (vec4 × 16 = 64 buniek mriežky)
 AF.n=Math.min(NF,cs.list.length);AF.px=cs.px;AM.n=Math.min(NM,cs.list.length);AM.px=cs.mid||Math.max(16,cs.px>>1);AM.file=!!cs.mid;
 AF.t=arr(T3,AF);U.A.value=AF.t;AM.t=AM.n?arr(T3,AM):AF.t;U.M.value=AM.t;AF.L=new Array(AF.n).fill(null);AM.L=new Array(AM.n).fill(null);
 U.g={value:new T3.Vector4(cs.origin[0],cs.origin[1],cs.cell,cs.nx)};U.ix={value:Array.from({length:16},()=>new T3.Vector4(0,0,0,0))};
 ST={mode:MODE,v:2,set:SET,cells:cs.list.length,cell_m:cs.cell,px:cs.px+' × '+cs.px,pxLo:Object.keys(cs.pxs||{}).length,px_m:cs.px_m,fmt:cs.fmt,cover:D.cover.slice(),fe:FE,
  lo:D.lo.px.join(' × '),trees:KEEPTR?'ponechané':'vypnuté v pokrytí',ms:Math.round(performance.now()-t0),bld:0,treesSkipped:0,
  nf:AF.n,nm:AM.n,midPx:AM.px,midFile:AM.file,phone:PHONE,err:cs.nx*cs.ny>64?'mriežka > 64 buniek (zvyšok z prehľadu)':null,
  slots:[],mids:[],loads:0,loadsM:0,frees:0,fails:0,msDec:0,msUp:0,gpuMB:0,idle:true};
 gpu();C.ST.scn=ST;return true}
// pole textúr bez dát (texStorage3D, mipmapy); vrstvy plní upload() priamo cez WebGL2
const AF={n:0,px:0,t:null,L:[]},AM={n:0,px:0,t:null,L:[],file:false};
function arr(T3,A){const t=new T3.DataArrayTexture(null,A.px,A.px,Math.max(1,A.n));t.format=T3.RGBAFormat;t.type=T3.UnsignedByteType;t.colorSpace=T3.NoColorSpace;
 t.generateMipmaps=true;t.minFilter=T3.LinearMipmapLinearFilter;t.magFilter=T3.LinearFilter;t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;t.anisotropy=Math.min(4,C0.MAXANI);
 t.unpackAlignment=4;if('dataReady' in t.source)t.source.dataReady=false;t.needsUpdate=true;C0.R.initTexture(t);return t}
// gl.generateMipmap by prepočítal všetky vrstvy poľa (6 × 2048² ≈ 60–100 ms na hlavnom vlákne) → mipmapy len tejto vrstvy (upload);
// bunka inej veľkosti (--adapt, stredná bez m_*.js) sa zmenší/zväčší cez createImageBitmap (mimo hlavného vlákna), inak plátno
async function half(im,w){if(typeof createImageBitmap==='function'){try{const b=await createImageBitmap(im,{resizeWidth:w,resizeHeight:w,resizeQuality:'medium',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  if(b.width===w&&b.height===w)return b;if(b.close)b.close()}catch(e){}}
 const cv=document.createElement('canvas');cv.width=cv.height=w;const g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,w);return cv}
// úroveň 0 z bitmapy (iná veľkosť → plátno), ďalšie úrovne len tejto vrstvy na GPU: blitFramebuffer z úrovne l-1 do l (LINEAR = priemer 2 × 2)
async function lvl0(A,im){return (im.width===A.px&&im.height===A.px)?im:await half(im,A.px)}
function upload(A,layer,b0){const R=C0.R,gl=R.getContext(),p=R.properties.get(A.t);if(!p||!p.__webglTexture)throw new Error('pole scn bez GPU textúry');
 const T=p.__webglTexture;R.state.bindTexture(gl.TEXTURE_2D_ARRAY,T);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);gl.pixelStorei(gl.UNPACK_SKIP_IMAGES,0);
 // väzby framebufferov a nožníc sa vrátia presne (stav three.js sa nemení)
 const oR=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),oD=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),sc=gl.isEnabled(gl.SCISSOR_TEST);
 if(!A.fb)A.fb=[gl.createFramebuffer(),gl.createFramebuffer()];
 gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,layer,A.px,A.px,1,gl.RGBA,gl.UNSIGNED_BYTE,b0);if(b0.close)b0.close();
 try{if(sc)gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,A.fb[0]);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,A.fb[1]);
  for(let l=1,w=A.px;w>1;l++,w>>=1){const h=Math.max(1,w>>1);
   gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,l-1,layer);gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,l,layer);
   gl.blitFramebuffer(0,0,w,w,0,0,h,h,gl.COLOR_BUFFER_BIT,gl.LINEAR)}}
 finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,oR);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,oD);if(sc)gl.enable(gl.SCISSOR_TEST)}}
// pridelená pamäť GPU (polia sú alokované celé hneď) + prehľad
function gpu(){const lo=D.lo.px;ST.gpuMB=Math.round((AF.n*AF.px*AF.px+AM.n*AM.px*AM.px+lo[0]*lo[1])*4*4/3/1048576)}
// vzdialenosť bodu dovnútra pokrytia (m; ≤ 0 = mimo) z masky
function inside(x,y){const m=D.mask,i=Math.floor((x-m.rect[0])/m.m),j=Math.floor((y-m.rect[1])/m.m);
 if(i<0||j<0||i>=MCPU.w||j>=MCPU.h)return -1;const k=(j*MCPU.w+i)*3;return MCPU[k]>0?MCPU[k]:-MCPU[k+1]*2}
// budova patrí do pokrytia, ak je jej ťažisko aspoň v polovici prelínacieho pásu (inak ostáva v9)
function bldIn(P){if(!on()||!MCPU)return false;let cx=0,cy=0;for(const q of P.pts){cx+=q[0];cy+=q[1]}cx/=P.pts.length;cy/=P.pts.length;return inside(cx,cy)>FE/2}
function skipTree(x,y){if(!on()||KEEPTR||!MCPU)return false;const k=inside(x,y)>FE/2;if(k)ST.treesSkipped++;return k}
// medián farby pod pôdorysom z prehľadu (CPU kópia), okraj 0,5 m vynechaný
function colOf(P,pip){if(!CPU)return [150,150,150];const r=D.lo.rect,kx=CPU.w/r[2],ky=CPU.h/r[3];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
 for(const p of P.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 const A=[[],[],[]],st=Math.max(.5,Math.sqrt(P.area/300));
 for(let y=y0+.5;y<y1-.5;y+=st)for(let x=x0+.5;x<x1-.5;x+=st){if(!pip(x,y,P.pts))continue;
  const i=Math.max(0,Math.min(CPU.w-1,Math.floor((x-r[0])*kx))),j=Math.max(0,Math.min(CPU.h-1,Math.floor((y-r[1])*ky))),k=(j*CPU.w+i)*3;A[0].push(CPU[k]);A[1].push(CPU[k+1]);A[2].push(CPU[k+2])}
 if(A[0].length<3)return [150,150,150];return A.map(a=>{a.sort((p,q)=>p-q);return a[a.length>>1]})}
// farba steny z farby strechy (vertex color násobí PBR omietku): scn=1 polovica k svetlej omietke, scn=2 tmavšia
function wallCol(rgb){const s=rgb.map(v=>Math.pow(v/255,2.2));
 if(MODE===2)return s.map(v=>Math.min(1,v*.55+.02));
 const pl=[.80,.77,.72];return s.map((v,k)=>Math.min(1,v*.5+pl[k]*.5))}
// ---------- dočítavanie buniek podľa kamery ----------
let SQ=null,STM=null,BUSY=false;
function cellRect(k){const cs=D.cells,[i,j]=k.split('_').map(Number),x0=cs.origin[0]+i*cs.cell,y0=cs.origin[1]+j*cs.cell;return [x0,y0,cs.cell,cs.cell]}
function dist(k,x,y){const r=cellRect(k),dx=Math.max(r[0]-x,0,x-r[0]-r[2]),dy=Math.max(r[1]-y,0,y-r[1]-r[3]);return Math.hypot(dx,dy)}
// x, y = cieľ kamery (m bojiska), fw = šírka záberu (m); NF najbližších buniek plné, NM najbližších stredné (do ~záberu)
function stream(x,y,fw){if(!on())return;
 // CPU kópie (farby stien, stromy) po stavbe budov netreba
 if(CPU&&C0&&C0.ST&&C0.ST.nBldScene!=null){CPU=null}
 SQ=[x,y,fw];ST.idle=false;clearTimeout(STM);STM=setTimeout(run,120)}
function wanted(){const [x,y,fw]=SQ,R=Math.max(250,fw*1.1),o=D.cells.list.map(k=>[k,dist(k,x,y)]).filter(a=>a[1]<=R).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 return {F:o.slice(0,AF.n),M:o.slice(0,AM.n)}}
// úlohy: najprv stredné (malé súbory, rýchlo pokryjú celý záber), potom plné podľa poradia
function jobs(W){const j=[];for(const k of W.M)if(!AM.L.includes(k))j.push([AM,k]);for(const k of W.F)if(!AF.L.includes(k))j.push([AF,k]);return j}
function index(){const cs=D.cells,v=new Float32Array(64);
 for(let i=0;i<AF.n;i++){const k=AF.L[i];if(k){const [a,b]=k.split('_').map(Number),id=b*cs.nx+a;if(id<64)v[id]+=i+1}}
 for(let i=0;i<AM.n;i++){const k=AM.L[i];if(k){const [a,b]=k.split('_').map(Number),id=b*cs.nx+a;if(id<64)v[id]+=100*(i+1)}}
 for(let q=0;q<16;q++)U.ix.value[q].set(v[q*4],v[q*4+1],v[q*4+2],v[q*4+3])}
function stat(){ST.slots=AF.L.filter(Boolean);ST.mids=AM.L.filter(Boolean);gpu()}
async function run(){if(BUSY||!SQ)return;BUSY=true;
 try{for(let guard=0;guard<(AF.n+AM.n)*2;guard++){const W=wanted();
   // vrstvy mimo želaných buniek sa uvoľnia hneď (index → prehľad), aj keď ich nik nenahradí
   for(const [A,Wk] of [[AF,W.F],[AM,W.M]])for(let s=0;s<A.n;s++)if(A.L[s]&&!Wk.includes(A.L[s]))free(A,s);
   const J=jobs(W);if(!J.length)break;const [A,k]=J[0],s=A.L.indexOf(null);if(s<0)break;
   const t0=performance.now(),mid=A===AM,fk=(mid&&AM.file?'m_':'')+k;
   try{await script(DIR+(mid&&AM.file?'m_':'c_')+k+'.js');const u=TL[fk];delete TL[fk];if(!u)throw new Error('prázdna bunka '+fk);
    const im=await bmp(u),b0=await lvl0(A,im),W2=wanted(),drop=()=>{if(b0.close)b0.close()};if(b0!==im&&im.close)im.close();
    if(!(mid?W2.M:W2.F).includes(k)||A.L.includes(k)||A.L[s]!==null){drop();continue}
    const tu=performance.now();upload(A,s,b0);const n=ST.loads+ST.loadsM;
    ST.msUp=Math.round((ST.msUp*n+performance.now()-tu)/(n+1));
    A.L[s]=k;index();if(mid)ST.loadsM++;else{ST.loads++;ST.msDec=Math.round((ST.msDec*(ST.loads-1)+performance.now()-t0)/ST.loads)}}
   catch(e){ST.fails++;ST.lastErr=e.message;if(!mid)D.cells.list=D.cells.list.filter(q=>q!==k);else AM.file=false}
   stat()}}
 finally{BUSY=false;stat();if(SQ&&jobs(wanted()).length)STM=setTimeout(run,60);else ST.idle=true}}
function free(A,s){if(!A.L[s])return;A.L[s]=null;index();ST.frees++}
// ---------- GLSL ----------
// scnS(wq) → rgb snímky (bunka v slote, inak prehľad) a váha pokrytia (maska → smoothstep FE); scB = pás okolia v9 (doladenie farieb)
// fro-187: bunka pod bodom z mriežky (scG = počiatok, bunka m, nx) → vrstva z scIx (plná+1 + 100·(stredná+1)); vrstva = obdĺžnik bunky ± okraj scGut
function glslDecl(roof){const dc=roof?['vec3(0,1,1)','vec3(1,0,1)','vec3(1,1,0)']:['vec3(0,1,0)','vec3(0,0,1)','vec3(1,0,0)'];
 let s='vec3 scnL(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}\nuniform sampler2D scLo,scMk;uniform highp sampler2DArray scA,scM;uniform vec4 scLoR,scMkR,scG,scIx[16];uniform vec3 scFe;uniform vec2 scAdj;uniform float scGain,scGut;float scK,scB;\n';
 s+='vec3 scnS(vec2 wq,vec2 gx,vec2 gy){vec2 mu=(wq-scMkR.xy)/scMkR.zw;vec2 md=texture2D(scMk,clamp(mu,0.0,1.0)).rg*255.0;\n'+
  ' float inM=step(0.0,mu.x)*step(mu.x,1.0)*step(0.0,mu.y)*step(mu.y,1.0);scK=smoothstep(0.0,max(scFe.x,1.0),md.r)*inM;\n'+
  ' scB=(1.0-step(.5,md.r))*(1.0-smoothstep(0.0,max(scFe.y,1.0),md.g*2.0))*inM;\n'+
  ' if(scK<=0.0)return vec3(.5);vec3 c;\n'+
  ' vec2 cg=(wq-scG.xy)/scG.z;ivec2 ci=ivec2(floor(cg));int nx=int(scG.w+.5),id=ci.y*nx+ci.x;float L=0.0;\n'+
  ' if(ci.x>=0&&ci.y>=0&&ci.x<nx&&id<64){vec4 v=scIx[id>>2];int r=id&3;L=r==0?v.x:(r==1?v.y:(r==2?v.z:v.w));}\n'+
  ' float fl=mod(L,100.0)-1.0,ml=floor(L/100.0+.001)-1.0;float sz=scG.z+2.0*scGut;vec2 u=(wq-scG.xy-vec2(ci)*scG.z+scGut)/sz;\n'+
  // jediné vzorkovanie: plná vrstva, inak stredná, inak prehľad — mimo pokrytia nič (výkon)
  (DBG?' if(fl>-.5)c='+dc[0]+';else if(ml>-.5)c='+dc[1]+';else c='+dc[2]+';\n':
  ' if(fl>-.5)c=scnL(textureGrad(scA,vec3(u,fl),gx/sz,gy/sz).rgb);\n'+
  ' else if(ml>-.5)c=scnL(textureGrad(scM,vec3(u,ml),gx/sz,gy/sz).rgb);\n'+
  ' else{vec2 lu=(wq-scLoR.xy)/scLoR.zw;c=textureGrad(scLo,lu,gx/scLoR.zw,gy/scLoR.zw).rgb;}\n');
 return s+' return c*scGain;}\n'}
function uniforms(){return {scLo:U.lo,scMk:U.mk,scLoR:U.loR,scMkR:U.mkR,scFe:U.fe,scAdj:U.adj,scGain:U.gain,scGut:U.gut,scA:U.A,scM:U.M,scG:U.g,scIx:U.ix}}
function groundUniforms(){return uniforms()}
// wq = metre bojiska; volá sa po výpočte alb/ph v shaderi v9 (mimo vetvenia — derivácie pre mipmapy)
const GLSL_APPLY=`
 {vec2 sgx=dFdx(wq),sgy=dFdy(wq);vec3 sc=scnS(wq,sgx,sgy);
  if(scB>0.0&&(scAdj.x!=1.0||scAdj.y!=1.0)){float sl=dot(alb,vec3(.2126,.7152,.0722));alb=mix(alb,max(mix(vec3(sl),alb,scAdj.x),0.0)*scAdj.y,scB);}
  if(scK>0.0){alb=mix(alb,sc,scK);ph=mix(ph,sc,scK);gW*=1.0-scK;road*=1.0-scK;}}`;
// materiál strechy: zvislá projekcia snímky podľa svetových súradníc (bez PBR detailu, bez tieňov z fotky)
let RM=null;
function roofMat(T3,W,H){if(RM)return RM;
 const m=new T3.MeshStandardMaterial({color:0xffffff,roughness:.85,metalness:0,envMapIntensity:.6});
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms());
  sh.vertexShader='varying vec3 vWpS;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWpS=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vWpS;\n'+glslDecl(true)+sh.fragmentShader.replace('#include <map_fragment>',
   `{vec2 wq=vWpS.xz+vec2(${(W/2).toFixed(1)},${(H/2).toFixed(1)});diffuseColor.rgb*=scnS(wq,dFdx(wq),dFdy(wq));}`)};
 m.customProgramCacheKey=()=>'scn_roof2'+(DBG?'d':'');RM=m;return m}
function info(){return on()?Object.assign({},ST,{slots:ST.slots.slice()}):{mode:MODE,on:false,data:!!D,lo:!!LO,err:ST.err||null}}
return {MODE,SLOTS,NF,NM,PHONE,want,on,load,dir,stream,bldIn,skipTree,colOf,wallCol,roofMat,groundUniforms,get GLSL_DECL(){return glslDecl()},GLSL_APPLY,info,U,ST:()=>ST,inside:(x,y)=>MCPU?inside(x,y):null};
})();
;
// =====================================================================
//  fro-123 — adaptér nového vzhľadu bojiska (v8) pre hru. Ide do maps/breal.js za kód scény náhľadu
//  (real_pbr/real_ortho/real_bld/real.js z docs/ui_mock/realism_<slug>/ — jediný zdroj, nekopíruje sa).
//  Stavia len statický svet (zem zo snímky, budovy, stromy, voda, svetlo) do scény 3D bitky (V3.S.sc);
//  jednotky, prekryvy, výber, kliknutia a simulácia ostávajú v 3d_battle_view.js na tých istých dátach bojiska.
//  Súradnice: náhľad aj hra = metre bojiska J (x doprava, y dole), 3D x = X − W/2, z = Y − H/2, výška hAt = v3H.
//  Svet sa postaví raz na mesto a pri ďalšej bitke sa len vloží do novej scény (kód náhľadu má jednorazové kroky).
// =====================================================================
window.BREAL_GAME=(function(){'use strict';
// kamera v8 (fro-117/118/122): náklon 70–90°, predvolene 75°, zvislé FOV 30°, šírka záberu fwMin … celé bojisko
// fro-196: fwMin berie V3CAM.fwMin (3d_battle_view.js, jedno miesto); bez neho 90 m
const CAM={fov:30,p70:70*Math.PI/180,p90:1.5695,def:75*Math.PI/180,get fwMin(){return typeof V3CAM!=='undefined'?V3CAM.fwMin:90},fwDef:620};
// svetlo v8 = LOOK.v4 náhľadu (realism.js): Khronos PBR Neutral, slnko ~5 500 K, HDRI 1,0, redšia hmla vo farbe horizontu
const LOOK={fog:.000105,hemi:[0xfff4e6,0x5a5240,.2],sun:3.2,sunCol:0xffe9d2,exp:1.15,env:1.0,shadow:2048,pr:1.5};
const W0=()=>window.REAL_CITY.w,H0=()=>window.REAL_CITY.h;
// fro-225 (Peter 15. 12., skúška na krajských mestách): 3D (budovy, stromy) len vo výseku bojiska (realFrame, ~800 × 500 m)
//  + okraj WIN.M m; mimo neho plochá snímka (scn, inak ortho) s oparom: stmavenie, menej sýtosti, rozmazanie (WIN.k),
//  plynulý prechod cez WIN.tr m. Len kresba — kolízie, pohyb aj dáta budov (polys/hpolys) ostávajú celé.
//  Predvolene VYPNUTÉ (zapnutie natrvalo rozhodne Peter): &f225=1 zapne, &f225=0 vypne; ladenie window.RC_F225 (WIN).
// photo: mimo výseku snímka namiesto generovanej zeme v9. fro-227: GPU časovače (EXT_disjoint_timer_query) — snímka je najlacnejšia
//  (TN posun: ~16 ms GPU/snímku vs. zem v9 + opar ~23 ms vs. bez výseku ~21 ms), bez GPU špičiek; „špičky 130 ms“ z fro-225 boli
//  takt snímok headless prehliadača na Macu (aj prázdna stránka bez WebGL mala 11–20 fps), nie kresba. Navyše mimo výseku ukáže
//  skutočné strechy a stromy zo snímky namiesto sivých plôch tried zeme v9 (šev v BA). Predvolene 1; &f225p=0 = zem v9 + opar.
const WIN={def:false,M:150,tr:60,k:.3,dark:.26,sat:.38,blur:2.2,photo:new URLSearchParams(location.search).get('f225p')!=='0'};
// fro-227: ladenie z adresy — &f225b=<rozmazanie snímky mimo výseku (mip-bias)>, &f225k=<sila oparu 0–0,6>
{const q=new URLSearchParams(location.search),b=parseFloat(q.get('f225b')),k=parseFloat(q.get('f225k'));if(b>=0&&b<=6)WIN.blur=b;if(k>=0&&k<=.6)WIN.k=k}
const F225=(q=>q==='1'?true:q==='0'?false:WIN.def)(new URLSearchParams(location.search).get('f225'));
// výsek v metroch bojiska J: stred, os útoku ex (jednotkový), polovičné rozmery s okrajom; null = celé mesto
function winOf(){
 if(!F225)return null;const F=B&&B.real&&B.real.F;if(!F||!F.ex)return null;
 const ww=BREAL.winW,wh=BREAL.winH,u=F.u0+ww/2,v=F.v0+wh/2;
 return {x:F.cx+u*F.ex.x+v*F.ey.x,y:F.cy+u*F.ex.y+v*F.ey.y,ax:F.ex.x,ay:F.ex.y,hu:ww/2+WIN.M,hv:wh/2+WIN.M};
}
const winKey=w=>w?[w.x,w.y,w.ax*1e3,w.ay*1e3].map(v=>Math.round(v)).join(','):'all';
// bod (m) vo výseku s okrajom?
function winIn(w,x,y){const dx=x-w.x,dy=y-w.y;return Math.abs(dx*w.ax+dy*w.ay)<=w.hu&&Math.abs(-dx*w.ay+dy*w.ax)<=w.hv}
// zdieľané uniformy oparu (všetky dlaždice zeme v9): hzR = stred (3D x, z) + os, hzS = polrozmery, prechod, sila (0 = vypnutý)
const HZ={R:{value:null},S:{value:null},P:{value:null},G:{value:1}};
function hzSet(w,Wd,Hd){if(!HZ.R.value)return;
 if(!w){HZ.S.value.set(1e7,1e7,1,0);return}
 HZ.R.value.set(w.x-Wd/2,w.y-Hd/2,w.ax,w.ay);HZ.S.value.set(w.hu,w.hv,WIN.tr,WIN.k>0?1:0);HZ.P.value.set(WIN.dark,WIN.sat,WIN.blur,WIN.k/.3);HZ.G.value=WIN.photo?1:0}
// opar do materiálu zeme v9 (obal RC_V9G.mat; náhľad a vzhľad v8 bez zmeny): mimo výseku snímka namiesto generovanej zeme
function hzMat(m){const prev=m.onBeforeCompile,pk=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):()=>'';
 m.onBeforeCompile=(sh,r)=>{prev.call(m,sh,r);Object.assign(sh.uniforms,{hzR:HZ.R,hzS:HZ.S,hzP:HZ.P,hzG:HZ.G});let f=sh.fragmentShader;
  const a='float fwl=uFw*distance(vWpO,cameraPosition)/uDt;gGen=1.0-smoothstep(uF0,uF1,fwl);',b='vec3 ph=texture2D(fMap,wq/vec2(',c='vec2 sgx=dFdx(wq),sgy=dFdy(wq);';
  if(!f.includes(a)||!f.includes(b)){window.RC_F225.err='shader zeme v9 bez očakávaných riadkov';return}
  f='uniform vec4 hzR,hzS,hzP;uniform float hzG;float hzT;\n'+f.replace(a,`{vec2 hp=vWpO.xz-hzR.xy;vec2 hd=vec2(abs(dot(hp,hzR.zw)),abs(dot(hp,vec2(-hzR.w,hzR.z))))-hzS.xy;
 hzT=hzS.w*smoothstep(0.0,hzS.z,length(max(hd,0.0)));}
 `+a+'gGen*=1.0-hzT*hzG;')
   .replace(/vec3 ph=texture2D\(fMap,(wq\/vec2\([^)]*\))\)/,'vec3 ph=texture2D(fMap,$1,hzT*hzP.z)')
   .replace(c,'vec2 sgx=dFdx(wq)*(1.0+hzT*hzP.z*1.6),sgy=dFdy(wq)*(1.0+hzT*hzP.z*1.6);');
  const o=f.lastIndexOf('#include <opaque_fragment>');
  if(o>=0)f=f.slice(0,o)+`if(hzT>0.0){float hL=dot(outgoingLight,vec3(.2126,.7152,.0722));
  outgoingLight=mix(outgoingLight,mix(outgoingLight,vec3(hL),hzP.y)*(1.0-hzP.x),hzT*hzP.w);}
 `+f.slice(o);
  sh.fragmentShader=f;window.RC_F225.shader=(window.RC_F225.shader||0)+1};
 m.customProgramCacheKey=()=>pk()+'_f225';return m}
window.RC_F225={on:F225,WIN,HZ,key:'',skipBld:0,skipTree:0,rebuilt:0,shader:0,err:null,in:(x,y)=>{const w=window.RC_F225.w;return !w||winIn(w,x,y)}};
// ---------- dekodéry (formát data.js, rovnaké ako realism.js) ----------
function b64u(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function ints(b){const u=b64u(b),o=[];let v=0,m=1;for(let i=0;i<u.length;i++){const c=u[i];v+=(c&127)*m;if(c&128){m*=128;continue}o.push(v%2?-(v+1)/2:v/2);v=0;m=1}return o}
function lines(b,Hn,q){const a=ints(b),out=[];let i=0,fx=0,fy=0;q=q||1;
 while(i<a.length){const h=a.slice(i,i+Hn);i+=Hn;const n=a[i++];let x=fx+a[i++],y=fy+a[i++];fx=x;fy=y;const p=[x/q,y/q];
  for(let k=1;k<n;k++){x+=a[i++];y+=a[i++];p.push(x/q,y/q)}out.push({h,p})}
 return out}
// fro-223: &f212=0 = bez budov doplnených z OSM relácií (fro-212 ich pridal na koniec zoznamu b, indexy ≥ n0) — na porovnanie
const F212=!/[?&]f212=0(&|$)/.test(location.search);
function decode(RC){
 let RB=lines(RC.b,1,RC.q);const BA=ints(RC.ba);
 const fr=RC.stat&&RC.stat.fro212;window.RC_F212={on:F212,added:fr?fr.pieces_added:0,n0:RB.length-(fr?fr.pieces_added:0)};
 if(!F212&&fr)RB=RB.slice(0,RB.length-fr.pieces_added);
 return {RBLD:RB.map((r,i)=>({cls:r.h[0],p:r.p,h:BA[i*6]/10,src:BA[i*6+1],roof:BA[i*6+2],rcol:RC.bc&&RC.bc[i]?RC.bc[i]:RC.rcol[BA[i*6+3]],ang:BA[i*6+4],year:BA[i*6+5],i})),
  RLU:lines(RC.lu,1,RC.q).map(r=>({c:r.h[0],p:r.p})),
  RRD:lines(RC.rd,3,RC.q).map(r=>({c:r.h[0],w:r.h[1]/10,br:!!r.h[2],p:r.p})),
  RTR:(()=>{const a=ints(RC.tr),o=[];let x=0,y=0;for(let i=0;i+3<a.length;i+=4){x+=a[i+1];y+=a[i+2];o.push({t:a[i],x:x/RC.trq,y:y/RC.trq,s:a[i+3]/10})}return o})()};
}
function hash(i){let h=Math.imul(i+1,2654435761)>>>0;h^=h>>>15;h=Math.imul(h,2246822519)>>>0;h^=h>>>13;return (h>>>0)/4294967296}
function cen(p){let x=0,y=0;const n=p.length/2;for(let i=0;i<n;i++){x+=p[i*2];y+=p[i*2+1]}return [x/n,y/n]}
const later=()=>new Promise(r=>setTimeout(r,0));
// ---------- stavba sveta (raz na mesto) ----------
const WORLD={};
async function make(S,sl){
 const T3=THREE,R=V3.R,RC=window.REAL_CITY,W=RC.w,H=RC.h;
 if(W!==S.W||H!==S.H)throw new Error('rozmer balíka '+W+'×'+H+' ≠ bojisko '+S.W+'×'+S.H);
 const t0=performance.now(),dec=decode(RC),G={real:new T3.Group()};G.real.name='breal_'+sl;
 const ST={errors:[],buildMs:{},nBldData:dec.RBLD.length};
 const live=new Set(),cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;live.add(c);return c},free=c=>{if(!c)return;c.width=c.height=0;live.delete(c)};
 const timed=(n,f)=>{const t=performance.now();try{f()}catch(e){console.error(n,e);ST.errors.push(n+': '+e.message)}ST.buildMs[n]=Math.round(performance.now()-t)};
 const env={};let seed=7;
 // fro-225: výsek tejto bitky (null = celé mesto ako predtým); RC_KEEP číta real_bld.js a stromy v real.js
 const win=winOf();window.RC_F225.w=win;window.RC_KEEP=win?(x,y)=>winIn(win,x,y):null;
 if(!HZ.R.value){HZ.R.value=new T3.Vector4();HZ.S.value=new T3.Vector4();HZ.P.value=new T3.Vector4()}hzSet(win,W,H);
 if(F225&&window.RC_V9G&&!RC_V9G.f225){const m0=RC_V9G.mat;RC_V9G.mat=function(){return hzMat(m0.apply(this,arguments))};RC_V9G.f225=1}
 // náhľad aj hra rátajú výšku rovnako (bilineárne z mriežky J.el mínus najnižší bod) — jednotky stoja presne na novej zemi
 const C={T3,G,W,H,RC,D:S.D,...dec,hAt:(X,Y)=>v3H(X,Y),rnd:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},hash,cen,ST,REAL:{},
  sc:S.sc,R,MAXANI:R.capabilities.getMaxAnisotropy(),timed,tick:later,mem:()=>{},cvs,free,
  setSky:(c)=>{env.sky=c},setEnv:E=>{env.envT=E.envT;env.hz=E.hz.clone();const d=E.sun.clone();if(d.y<.47)d.y=.47;env.sun=d.normalize()}};
 try{await window.RC_BUILD_REAL(C)}finally{window.RC_KEEP=null}
 fin(G.real,R,live,free,ST);
 let nB=0,nT=0;G.real.traverse(o=>{if(/^bld_/.test(o.name||''))nB++;if(o.isInstancedMesh&&/^stromy7$/.test(o.name||''))nT+=o.count});
 window.RC_F225.skipBld=ST.f225Skip||0;window.RC_F225.skipTree=ST.f225TreeSkip||0;
 return {G,ST,env,sl,C,live,cvs,free,key:winKey(win),ms:Math.round(performance.now()-t0),nBldMesh:nB,nTrees:ST.nTrees||nT};
}
function fin(root,R,live,free,ST){
 // fro-125: textúry z plátna, ktoré ešte nie sú na GPU (okenný atlas, procedurálne steny dlaždice/obklad/sklo/drevo), najprv nahrať —
 // uvoľnené plátno 0 × 0 by sa nahralo ako čierna textúra (čierne okná a steny = „čierne prerušované čiary pri pätách budov“)
 {const up=new Set();root.traverse(o=>{if(!o.material)return;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const k in m){const t=m[k];if(t&&t.isTexture&&t.image&&live.has(t.image))up.add(t)}});
  for(const t of up){try{R.initTexture(t);t.source.data={width:t.image.width,height:t.image.height}}catch(e){ST.errors.push('textúra: '+e.message)}}ST.texUp=up.size}
 for(const c of live)free(c);
 // po nahratí na GPU uvoľniť JS kópie vrcholov (ako náhľad v8) — ohraničenia sa spočítajú vopred
 {function rel(){this.array=null}root.traverse(o=>{const g=o.geometry;if(!g||!g.attributes)return;if(!g.boundingSphere)g.computeBoundingSphere();
  for(const k in g.attributes)g.attributes[k].onUpload(rel);if(g.index)g.index.onUpload(rel);
  if(o.isInstancedMesh){o.instanceMatrix.onUpload(rel);if(o.instanceColor)o.instanceColor.onUpload(rel)}})}
}
// fro-225: iný výsek v tom istom meste (iný smer útoku) → prestavať len budovy a stromy (zem, obloha a snímka ostávajú).
//  Budovy (real_bld.js) aj stromy (trees7 z real.js) pridávajú do C.G.real → dočasne sa podstrčí nová skupina.
//  Staré geometrie sa uvoľnia z GPU; zdieľané materiály a textúry (PBR) ostávajú.
const VOL=o=>/^(bld_|komin|stromy7)/.test(o.name||'');
async function rewin(w){
 const win=winOf(),key=winKey(win);if(w.key===key)return;
 const C=w.C,root=w.G.real,old=root.children.filter(VOL),t0=performance.now();
 if(!window.RC_BUILD_BLD||!(window.RC_TREES7||!window.V7)){w.ST.errors.push('f225: prestavba nedostupná');return}
 for(const o of old){root.remove(o);o.traverse(q=>{if(q.geometry)q.geometry.dispose();if(q.isInstancedMesh&&q.dispose)q.dispose()})}
 const tmp=new THREE.Group();window.RC_F225.w=win;window.RC_KEEP=win?(x,y)=>winIn(win,x,y):null;
 const ST=w.ST;ST.f225Skip=0;ST.f225TreeSkip=0;
 C.G.real=tmp;
 try{try{window.RC_BUILD_BLD(C)}catch(e){ST.errors.push('f225 budovy: '+e.message)}
  if(window.V7&&window.RC_TREES7){try{await window.RC_TREES7()}catch(e){ST.errors.push('f225 stromy: '+e.message)}}}
 finally{C.G.real=root;window.RC_KEEP=null}
 fin(tmp,V3.R,w.live,w.free,ST);
 for(const o of tmp.children.slice())root.add(o);
 hzSet(win,w.C.W,w.C.H);w.key=key;window.RC_F225.rebuilt++;window.RC_F225.skipBld=ST.f225Skip||0;window.RC_F225.skipTree=ST.f225TreeSkip||0;
 window.RC_F225.rebuildMs=Math.round(performance.now()-t0);
}
// svetlo, hmla a renderer podľa v8; hemi/slnko/okolie sú objekty scény 3D bitky
function look(S,w){
 const T3=THREE,R=V3.R,sc=S.sc,hemi=sc.children.find(o=>o.isHemisphereLight),sun=S.sun;
 if(w.env.envT){sc.environment=w.env.envT;sc.environmentIntensity=LOOK.env}
 sc.background=w.env.sky?w.env.sky.clone():new T3.Color(0xb8cadb);
 sc.fog=new T3.FogExp2(w.env.hz?w.env.hz.getHex():0xb6c7d6,LOOK.fog);
 if(hemi){hemi.color.setHex(LOOK.hemi[0]);hemi.groundColor.setHex(LOOK.hemi[1]);hemi.intensity=LOOK.hemi[2]}
 sun.color.setHex(LOOK.sunCol);sun.intensity=LOOK.sun;S.sunDir=(w.env.sun||new T3.Vector3(-.55,.62,-.56)).clone().normalize();
 sun.shadow.mapSize.set(LOOK.shadow,LOOK.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 sun.shadow.bias=-.0004;sun.shadow.camera.layers.enable(1);
 R.toneMapping=T3.NeutralToneMapping;R.toneMappingExposure=LOOK.exp;R.shadowMap.type=T3.PCFShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
 R.setPixelRatio(Math.min(LOOK.pr,devicePixelRatio||1));S.w=-1;
 S.cam.fov=CAM.fov;S.cam.updateProjectionMatrix();
}
async function build(S){
 const sl=S.br;S.brT0=performance.now();await later();let w=WORLD[sl];
 if(!w)w=WORLD[sl]=await (WORLD['p_'+sl]||(WORLD['p_'+sl]=make(S,sl).catch(e=>{delete WORLD['p_'+sl];throw e})));
 if(V3.S!==S)return;
 // fro-225: svet postavený pre iný výsek (alebo s/bez &f225) → prestavať budovy a stromy
 if(w.key!==winKey(winOf()))await rewin(w);
 if(V3.S!==S)return;
 S.sc.add(w.G.real);look(S,w);S.brW=w;S.nBld=w.ST.nBldData;S.nTree=w.nTrees;
 S.cs.pitch=CAM.def;S.cs.dist=fw2d(S,CAM.fwDef);S.brCamK='';cam(S);
 S.built=performance.now()-(S.brT0||performance.now());
}
// stavba zlyhala: vrátiť scénu do stavu pre dnešné 3D
function drop(S){plain(V3.R,S);S.cam.fov=42;S.cam.updateProjectionMatrix()}
// bitka bez nového vzhľadu (iné mesto, ?breal=0): renderer ako dnešné 3D (zdieľa sa medzi bitkami)
function plain(R){if(!R)return;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=true;R.setPixelRatio(Math.min(2,devicePixelRatio||1))}
// pred zahodením scény bitky: svet mesta ostáva v pamäti pre ďalšiu bitku (jeho geometrie sa nemažú)
function detach(S){if(S.brW&&S.brW.G.real.parent)S.brW.G.real.parent.remove(S.brW.G.real)}
// ---------- kamera ----------
function hfov(S){return 2*Math.atan(Math.tan(S.cam.fov*Math.PI/360)*S.cam.aspect)}
function fw2d(S,fw){return fw/2/Math.tan(hfov(S)/2)}
function cam(S){
 const c=S.cs,cm=S.cam,sun=S.sun;if(cm.fov!==CAM.fov){cm.fov=CAM.fov;cm.updateProjectionMatrix()}
 c.pitch=Math.max(CAM.p70,Math.min(CAM.p90,c.pitch));c.dist=Math.max(fw2d(S,CAM.fwMin),Math.min(fw2d(S,S.W),c.dist));
 c.tx=Math.max(-S.W/2,Math.min(S.W/2,c.tx));c.tz=Math.max(-S.H/2,Math.min(S.H/2,c.tz));
 // fro-157: záber nesmie ukázať tmavú prázdnotu za okrajom terénu — strop oddialenia a stred podľa stopy záberu (3d_battle_view.js)
 if(typeof v3ViewClamp==='function')v3ViewClamp(S,c,fw2d(S,CAM.fwMin));
 const ty=v3H(c.tx+S.W/2,c.tz+S.H/2),cp=Math.cos(c.pitch);
 cm.position.set(c.tx+Math.sin(c.yaw)*cp*c.dist,ty+Math.sin(c.pitch)*c.dist,c.tz+Math.cos(c.yaw)*cp*c.dist);
 cm.lookAt(c.tx,ty,c.tz);cm.near=Math.max(.3,Math.min(5,c.dist/400));cm.far=9000;cm.updateProjectionMatrix();cm.updateMatrixWorld();
 // tieň sleduje cieľ kamery, rozsah podľa vzdialenosti (v8)
 const ext=Math.max(120,Math.min(1500,c.dist*1.25)),sh=sun.shadow.camera,d=S.sunDir||new THREE.Vector3(-.55,.62,-.56).normalize();
 sh.left=-ext;sh.right=ext;sh.top=ext;sh.bottom=-ext;sh.near=10;sh.far=4000;sh.updateProjectionMatrix();
 sun.target.position.set(c.tx,ty,c.tz);sun.position.copy(sun.target.position).addScaledVector(d,1800);sun.shadow.normalBias=Math.max(.04,ext/1500*.6);
 const fw=c.dist*2*Math.tan(hfov(S)/2);S.brFw=fw;
 const k=[c.tx,c.tz,c.dist,c.yaw,c.pitch].map(v=>v.toFixed(2)).join();
 // fro-131 (v9): prelínanie generovaného vzhľadu na snímku podľa šírky záberu
 if(window.RC_V9G)RC_V9G.setCam(fw,c.dist);
 if(k!==S.brCamK){S.brCamK=k;S.brShadow=true;if(S.brW&&window.RC_ORTHO&&RC_ORTHO.stream)RC_ORTHO.stream(c.tx+S.W/2,c.tz+S.H/2,fw);
  // fro-136: bunky prekreslenej snímky (&scn) podľa kamery
  if(S.brW&&window.RC_SCN&&RC_SCN.on())RC_SCN.stream(c.tx+S.W/2,c.tz+S.H/2,fw)}
}
// ---------- snímka ----------
const FADE={ms:200,r:{tank:7,inf:10}};
function frame(S,now){
 if(!S.brW)return;const R=V3.R;
 if(window.RC_TLOD)RC_TLOD(S.cam);
 const L=window.RC_LOD;if(L&&L.length){const p=S.cam.position,R2=240*240;for(const c of L){const dx=c.x-p.x,dz=c.z-p.z,dy=(c.y||0)-p.y;c.m.visible=dx*dx+dz*dz+dy*dy<R2}}
 // koruna stromu nad jednotkou mizne (šachovnica) — 8 jednotiek: vybrané, potom najbližšie k stredu záberu
 if(window.RC_TREEFADE&&now-(S.brFadeT||0)>FADE.ms){S.brFadeT=now;const c=S.cs,U=RC_TREEFADE.value,list=[];
  for(const [s,o] of S.u){const q=o.aa||s;if(!(q.hp>0)||s.type==='air')continue;const p=v3P(q.x,q.y,0);list.push({p,t:s.type,sel:B.sel.has(s),d:Math.hypot(p.x-c.tx,p.z-c.tz)})}
  list.sort((a,b)=>(b.sel-a.sel)||a.d-b.d);
  for(let i=0;i<U.length;i++){const u=list[i];if(u)U[i].set(u.p.x,u.p.z,u.t==='tank'?FADE.r.tank:FADE.r.inf,0);else U[i].set(0,0,0,0)}
  if(window.RC_TREEFADE_APPLY)RC_TREEFADE_APPLY()}
 // tieňová mapa: pri zmene kamery a počas boja (jednotky sa hýbu) každú 2. snímku; v pauze stojí
 S.brN=(S.brN||0)+1;if(S.brShadow||(!B.paused&&!B.ended&&S.brN%2===0)){R.shadowMap.needsUpdate=true;S.brShadow=false}
}
function info(S){
 const w=S&&S.brW;if(!w)return {built:false,cached:Object.keys(WORLD).filter(k=>!k.startsWith('p_'))};
 const c=S.cs,R=V3.R;
 return {built:true,slug:w.sl,ms:w.ms,errors:w.ST.errors.slice(0,8),bld:w.ST.nBldData,bldScene:w.ST.nBldScene,trees:w.nTrees,ortho:w.ST.orthoTiles||'',orthoHi:w.ST.orthoHi||'',
  stream:w.ST.orthoStream||null,v9:window.V9?(w.ST.v9||{on:true}):null,pitchDeg:+(c.pitch>=CAM.p90-1e-4?90:c.pitch*180/Math.PI).toFixed(2),frameW:Math.round(S.brFw||0),fov:S.cam.fov,
  tm:R.toneMapping,exp:R.toneMappingExposure,pr:R.getPixelRatio(),fadeCells:w.ST.treeFadeCells||0,inScene:!!w.G.real.parent,
  f225:{on:F225,key:w.key,skipBld:window.RC_F225.skipBld,skipTree:window.RC_F225.skipTree,rebuilt:window.RC_F225.rebuilt,shader:window.RC_F225.shader,err:window.RC_F225.err,bldScene:w.ST.nBldScene}};
}
// fro-156: pôdorysy 3D budov (m bojiska J) pre kresbovú masku figúrok v 3d_battle_view.js (v3RB)
function polys(){const RC=window.REAL_CITY;return RC&&RC.b?lines(RC.b,1,RC.q).map(r=>r.p):[]}
// fro-180: pôdorysy s výškou (m) — zakrytie čaty budovou zo smeru kamery (v3Occl v 3d_battle_view.js, test t_v44_unit_road)
function hpolys(){const RC=window.REAL_CITY;if(!RC||!RC.b||!RC.ba)return [];const BA=ints(RC.ba);return lines(RC.b,1,RC.q).map((r,i)=>({p:r.p,h:(BA[i*6]||0)/10}))}
// fro-225: test — prestavba pre aktuálne B.real.F (iný smer útoku v tom istom meste)
const f225rewin=()=>V3.S&&V3.S.brW?rewin(V3.S.brW).then(()=>{V3.R.shadowMap.needsUpdate=true;return window.RC_F225.rebuilt}):Promise.resolve(-1);
return {build,drop,plain,detach,cam,tick:frame,info,CAM,LOOK,fw2d,hfov,polys,hpolys,f225rewin};
})();
