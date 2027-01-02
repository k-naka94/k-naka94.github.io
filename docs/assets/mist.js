/* The mist on the home page, in silver and slate. It lies on a dark crest the words stand on, behind the trees of the photo, and really flows around
   the letters: a small fluid simulation blows it through them, so it gathers against them and at their feet. The words are drawn here too, over the
   real ones. Without WebGL the plain silver words stay. Every pixel is dithered, so nothing bands. */
{
// Every color of the mist is here, as red, green and blue from 0 to 1. Swap these to change its mood
const COLORS={near:[.236,.246,.282],far:[.196,.212,.266],deep:[.070,.073,.100],light:[.63,.65,.70],   // the mist: by us, far off, in the hollows, where light catches it
 words:[.90,.925,.98],veil:[.55,.57,.62],dust:[.90,.94,1.],quote:'#f4f8ff'};                          // on the letters, over their feet, the dust, on the quote
const POWER=.62;                                                              // how strong the color is, 1 is full
const say=document.querySelector('.hero .say'),hero=say&&say.closest('.hero'),sky=document.createElement('canvas');
const gl=say&&sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
if(gl){
sky.setAttribute('aria-hidden','true');sky.className='sky mist';
const V='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const F=`precision highp float;
uniform vec2 size;uniform vec4 box,card;uniform float t,dpr,power;uniform sampler2D far,noise,ink,near,land,trees,flow;uniform vec4 grid;uniform float between,hor;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.54+n(p*2.03+7.1)*.28+n(p*4.1+3.7)*.18;}
float s;
// the shelf the words stand on: a dark crest just under them. It never moves
float crest(float x){return 1.16+(n(vec2(x*.27+5.3,1.7))-.5)*.62+(n(vec2(x*.9,8.2))-.5)*.20+(n(vec2(x*3.4,3.1))-.5)*.05+(n(vec2(x*11.,5.1))-.5)*.014+smoothstep(.5,-4.,x)*.28-smoothstep(-1.,8.,x-box.z/box.w)*1.25+smoothstep(.52,.86,n(vec2(x*.37+11.4,6.3)))*.50;}
// drifting, slowly curling mist. Every layer has its own pace, which is what gives it depth
float mist(vec2 p,float k,float pace){p.x-=s*pace;vec2 c=vec2(n(p*.75+vec2(k,s*.8)),n(p*.75+vec2(s*.7,k+5.)))-.5;c=vec2(c.x-c.y,c.y+c.x);return smoothstep(.24,.78,fbm(p+c*1.15+k*3.1));}
${Object.entries(COLORS).filter(c=>c[1].map).map(([k,c])=>`const vec3 ${k}C=vec3(${c.map(x=>x.toFixed(3))});`).join('')}
// where the mist is thick, thin or not there at all: slow, uneven patches
float patches(vec2 p){return smoothstep(.40,.70,fbm(p+vec2(-s*.9,s*.5)))*(.45+.9*n(p*.43+9.));}
// the land behind: three ridges, unevenly spaced, each farther one higher in the picture, smaller, finer, slower and paler, up to the foot of the mountain.
// Their hollows differ. A deep one draws the mist down and holds it, dense and low; over a shallow one it only slips by as a thin veil.
// All of it drifts away from us, up and to the right, so it reads as going back into the hills
vec3 hills(vec2 q,float wide){vec3 sum=vec3(0.);for(int i=3;i>0;i--){float k=float(i),z=i==1?.66:i==2?.40:.27,x=(q.x-wide*.5)/z,
  dip=smoothstep(.38,.74,n(vec2(x*.17+k*5.7,k*2.3))),
  y=hor+.1+(1.02-hor)*pow(z,.92)-(q.x-wide*.45)*.06*z+dip*(1.05-.2*k)*z+(n(vec2(x*.26+k*7.3,k))-.5)*.85*z+(n(vec2(x*.9+k*3.1,k+4.))-.5)*.22*z+(n(vec2(x*3.1,k+8.))-.5)*.05*z,u=y-q.y,o=smoothstep(-.05*z,.05*z,u);
  float into=exp(-max(u,0.)/(.9*z));
  vec2 w=vec2(x*.52+k*3.7-s*1.3+(dip-.5)*into*1.1,q.y*1.15/z+s*.75-dip*into*.9);float m=mist(w,k,.0),l=clamp(m-mist(w+vec2(.06,-.2),k,.0)+.5,0.,1.);
  float path=(q.x-wide*(.60+.17*k))/(3.4+wide*.40),thick=patches(vec2(x*.23+k*4.1,q.y*.42/z+k));
  sum*=1.-.68*(1.-o)*exp(-max(-u,0.)*1.1/z);
  float held=exp(-max(u,0.)/(.40*z))*dip*(.55+1.1*m),veil=exp(-max(u,0.)/(1.25*z))*thick*(.05+1.15*m);
  sum+=mix(mix(mix(nearC,farC,.33*k),deepC*2.,dip*.35*(1.-l)),lightC,l*l*(.30+.25*dip))*(held*1.05+veil*1.1)*o*(.5+.9*l)*(.18+.82*exp(-path*path))*pow(.86,k)*1.25;}return sum;}
// the simulated mist around the words, smoothly read between its cells
float F(vec2 v){vec2 k=texture2D(flow,v).ra;return mix(k.x,k.y,between);}
float gather(vec2 q){vec2 v=(q-grid.xy)/grid.zw,c=vec2(288.,52.),f=v*c-.5,i=floor(f);f-=i;
 vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,g0=w0+w1,g1=1.-g0,a=(i-.5+w1/g0)/c,b=(i+1.5+w3/g1)/c;
 vec2 e=smoothstep(vec2(0.),vec2(.1,.12),v)*smoothstep(vec2(0.),vec2(.18,.04),1.-v);
 return((F(a)*g0.x+F(vec2(b.x,a.y))*g1.x)*g0.y+(F(vec2(a.x,b.y))*g0.x+F(b)*g1.x)*g1.y)*e.x*e.y;}
// dust: single grains, a pixel or so wide, each glowing almost steadily
float grains(vec2 p,float cell,float k){vec2 i=floor(p/cell),f=p-i*cell;float a=h(i+k),b=h(i*1.7+k+9.),c=h(i.yx+k*3.);
 float d=length(f-cell*(.2+.6*vec2(a,b)))*dpr/max(.75,dpr*.42);return exp(-d*d)*(.33+.10*sin(t*(.25+.4*c)+a*40.))*step(.62,b)*(.3+.7*c);}
vec3 toe(vec3 c){c=pow(max(c,0.),vec3(1./2.2))*.74;return c*mix(c,vec3(1.),.22)*1.22;}
void main(){
 vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/dpr,uv=px*dpr/size,q=(px-box.xy)/box.w;s=t*.05;
 float wide=box.z/box.w,ends=smoothstep(-6.5,-.6,q.x)*(1.-smoothstep(wide+1.5,wide+10.,q.x));
 ends*=smoothstep(0.,.3,uv.y)*smoothstep(0.,.2,1.-uv.y);float away=1.-smoothstep(wide-.5,wide+6.,q.x),ridge=crest(q.x),up=ridge-q.y,b=texture2D(far,uv).a,m=texture2D(ink,uv).a,tree=texture2D(trees,uv).r;
 vec2 e=vec2(1.2)/(size/dpr);
 vec2 slope=vec2(texture2D(near,uv+vec2(e.x,0.)).a-texture2D(near,uv-vec2(e.x,0.)).a,texture2D(near,uv+vec2(0.,e.y)).a-texture2D(near,uv-vec2(0.,e.y)).a);
 float over=smoothstep(-.035,.03,up),thick=1.;
 // behind the words: a bank of mist lying on the crest, lit from above, with the faint curtains over it
 vec2 w=vec2(q.x*.62,q.y*1.15);
 w+=vec2(-s*1.7,s*.7);float a=mist(w,1.,0.),lit=clamp(a-mist(w+vec2(.05,-.2),1.,0.)+.5,0.,1.);
 float tall=.5+.75*n(vec2(q.x*.5-s*.9,s*.7+2.));
 float bank=(.16+1.25*patches(vec2(q.x*.24+2.,q.y*.5)))*.58*exp(-max(up,0.)/(tall*.72))*over*(.16+1.05*a)*(.62+.76*lit);
 vec3 back=mix(mix(nearC,farC,smoothstep(.1,1.5,up)),lightC,lit*lit*.42)*bank*away*(.6+.55*b)*thick;
 float D=gather(q),Du=gather(q+vec2(.04,-.16)),ld=clamp((D-Du)*1.5+.45,0.,1.);
 back*=1.-.6*smoothstep(0.,.6,texture2D(far,uv).a);
 float under=texture2D(near,uv-vec2(0.,box.w*.16*dpr/size.y)).a;                  // the letters shade the mist below them

 back+=hills(q,wide)*over*(1.-.35*smoothstep(0.,.7,texture2D(far,uv).a));
 back+=mix(nearC,lightC,ld*.55)*D*(.25+.75*away)*(1.-.25*b)*(.5+.75*ld)*(1.-.45*under)*over;
 // the land takes the light: snow, slopes and bark near the mist glow with it, fading with distance
 float ground=texture2D(land,uv).r,near0=exp(-max(up,0.)/2.1)*over+(1.-over)*exp(-max(-up,0.)*.9)*.9;
 vec3 lamp=mix(nearC,farC,.45)*near0*(.45+.9*n(vec2(q.x*.45-s*.9,s*.6)))*(.7+.8*b);
 vec3 lit0=lamp*pow(ground,1.2)*2.2*max(smoothstep(.44,.72,ground),max(.16,1.-smoothstep(.2,.34,ground)));
 // over the edge: it spills down the near side, most of it at the left, and the dark swallows it
 float fall=max(-up,0.);vec2 d=vec2(q.x*.8+fall*.18,q.y*.62-s*.9);
 float left=exp(-pow((q.x+.55-fall*.3)/(1.35+fall*.3),2.)),run=.14+.86*left;
 float spill=(1.-over)*exp(-fall*mix(2.6,.72,left))*mix(mist(d,4.,.35),.45,smoothstep(.3,1.2,fall))*run*smoothstep(2.1,.8,fall);
 back+=mix(nearC,deepC,smoothstep(0.,1.5,fall))*spill*1.05*thick+nearC*(1.-over)*exp(-fall*9.)*bank*0.+mix(nearC,lightC,.4)*exp(-pow(up/.035,2.))*.34*(.3+a)*(.5+.8*b)*away;
 // the quote's frosted glass: the same light, blurred, gathered at its left corner
 // fed by the mist gathered on the crest, it rolls over the edge in soft folds and slides down the whole near side, behind the quote
 float feed=(.10+1.25*gather(vec2(q.x-fall*.15,ridge-.12)))*away,patchy=.15+.95*smoothstep(.3,.7,n(vec2(q.x*.55-s*1.1,s*.8+4.)));
 float fold=mist(vec2(q.x*.9+(n(vec2(q.x*.7+3.,fall*1.1-s*1.6))-.5)*.9,q.y*.7-s*1.7),4.,.5);
 back+=mix(nearC,deepC,smoothstep(.2,2.2,fall))*(1.-over)*feed*exp(-fall*.8)*mix(fold,.42,smoothstep(.25,1.1,fall))*smoothstep(1.9,.7,fall)*1.9;
 float lip=exp(-pow((up+.06)/.24,2.))*feed*patchy*(.35+.9*fold);back+=mix(nearC,lightC,.3)*lip*.95;
 vec2 c=(px-card.xy)/box.w,z=card.zw/box.w,r0=abs(c-z*.5)-z*.5+.28;
 float inside=1.-smoothstep(-.02,.0,length(max(r0,0.))+min(max(r0.x,r0.y),0.)-.28);
 float soft=exp(-max(fall-.2,0.)*.62)*(.30+.9*n(vec2(q.x*.55-s*.5,q.y*.6-s*1.5)))*(.45+.9*feed)*(.55+.45*exp(-pow(max(c.x,0.)/3.,2.)));
 back=mix(back,mix(nearC,deepC,smoothstep(0.,2.6,c.x+c.y))*soft*7.*thick,inside);
 float rim=length(max(r0,0.))+min(max(r0.x,r0.y),0.)-.28,hair=1.6/box.w;      // its edge picks the light up
 back+=mix(nearC,lightC,.5)*smoothstep(hair,0.,abs(rim-hair*.4))*soft*.9*thick;
 // the words on the shelf, mirrored in it
 float foot=.825,mir=texture2D(near,vec2(uv.x,(box.y+(2.*foot-q.y)*box.w)*dpr/size.y)).a*smoothstep(foot-.02,foot+.1,q.y)*exp(-max(q.y-foot,0.)*5.5);
 back+=mix(nearC,lightC*.8,.5)*mir*.62*(1.-inside)*(.5+.7*a);
 // in front of the words: a low, faster veil around their feet
 float v=gather(q+vec2(.05,.09)),veil=clamp(v*1.25,0.,1.)*smoothstep(.28,.95,q.y+.25*n(vec2(q.x*1.3-s*2.,3.))-.12)*over*ends;
 // glass letters: mist shows through them, bent, and their edges catch the light from above
 float x=q.x/wide;vec3 silver=mix(vec3(1.),mix(vec3(.86,.87,.90),vec3(.74,.75,.785),smoothstep(.55,1.,x)),smoothstep(.2,.55,x));
 vec2 g=w+slope*vec2(.5,.7);float inner=mist(g*vec2(1.,.8),1.,0.);
 float low=smoothstep(.15,1.,q.y),glow=clamp(inner*(.35+.85*low)+veil*.5,0.,1.);
 vec3 tint=wordsC;glow=clamp(glow*.55+D*.9*low,0.,1.);
 vec3 word=silver*mix(1.,.80,0.)*mix(vec3(1.),tint,glow*.62)*(1.-.12*(1.-glow)*low);
 word+=clamp(slope.y*.9+slope.x*.35,-.4,.6)*.34*mix(vec3(1.),dustC,clamp(D*2.,0.,1.));word=mix(word,veilC,min(veil*.85,.62)*low);
 float pw=power;
 float seen=dot(back,vec3(.9))*ends,rimw=smoothstep(.012,.09,seen)*(1.-smoothstep(.13,.36,seen));        // dust lives where the mist thins out
 vec2 dp=px-vec2(t*2.1,-t*1.1);
 float dust=(grains(dp,5.,1.)+grains(dp*1.+vec2(t*.9,t*.5),7.,4.)+.8*grains(px-vec2(t*4.,-t*1.9),9.,8.))*rimw*(1.-inside);
 back=toe(back*ends*pw)+lit0*ends*pw*(1.-inside);back*=1.-tree*(1.-inside);back+=lit0*ends*pw*tree*(1.-inside)*.7;
 back+=dustC*dust*.8*power*(1.-tree);vec3 front=toe(nearC*veil*.45*pw)*(1.-tree);
 word=mix(silver,clamp(word,0.,1.),min(power*1.6,1.));
 float shade=(.35+.65*away)*(1.-over)*ends*.5*(1.-.45*lip)*exp(-fall*.35)*(1.-inside)*(1.-tree);                     // the near side of the shelf, in shadow
 vec3 col=back*(1.-m)+word*m+front*(1.-m*.25);
 vec2 k=gl_FragCoord.xy/64.;vec3 r=vec3(texture2D(noise,k).r,texture2D(noise,k+vec2(.58,.36)).r,texture2D(noise,k+vec2(.2,.64)).r);
 gl_FragColor=vec4(floor(min(col,1.)*255.+r*.996)/255.,max(m,shade*min(power*1.6,1.)));
}`;
const U={},CALM=matchMedia('(prefers-reduced-motion:reduce)');
let horizon=-2,W=0,H=0,box=[0,0,1,1],card=[0,0,1,1],shown=true,born=0,last=0,dead=false;
const tex=(unit,src,w)=>{gl.activeTexture(gl.TEXTURE0+unit);if(!tex[unit])tex[unit]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[unit]);const wrap=w?gl.REPEAT:gl.CLAMP_TO_EDGE,f=w?gl.NEAREST:gl.LINEAR;
 for(const[k,v]of[[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap],[gl.TEXTURE_MIN_FILTER,f],[gl.TEXTURE_MAG_FILTER,f]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!w);
 if(w)gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,64,64,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,src);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
/* The simulation: air blowing slowly to the right through a grid of 288 by 52 cells, carrying mist that is a little heavier than air. Letters slow the
   air down, so the mist parts around them, piles up on their windward side and sinks to the crest. Ten small steps a second, blended in between. */
const NX=288,NY=52,N=NX*NY,A=()=>new Float32Array(N),wall=A(),cling=A(),ground=A(),trees=new Image();trees.src='/assets/trees.webp';
let GRID=[-3,-1.35,18,3.25],u=A(),v=A(),d=A(),u2=A(),v2=A(),d2=A(),pr=A(),dv=A(),tick=0,stepAt=0,pix=new Uint8Array(N*2);
const fr=x=>x-Math.floor(x),hh=(x,y)=>{x=fr(x*.1031);y=fr(y*.1030);const k=x*(y+33.33)+y*(x+33.33);x+=k;y+=k;return fr((x+y)*x)},
 nn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*a*(a*(a*6-15)+10);b=b*b*b*(b*(b*6-15)+10);const p=hh(i,j),q=hh(i+1,j),r=hh(i,j+1),s=hh(i+1,j+1);return(p+(q-p)*a)*(1-b)+(r+(s-r)*a)*b},
 ss=(a,b,x)=>{x=Math.min(Math.max((x-a)/(b-a),0),1);return x*x*(3-2*x)},
 crest=x=>1.16+(nn(x*.27+5.3,1.7)-.5)*.62+(nn(x*.9,8.2)-.5)*.2+(nn(x*3.4,3.1)-.5)*.05+ss(.5,-4,x)*.28-ss(-1,8,x-box[2]/box[3])*1.25+ss(.52,.86,nn(x*.37+11.4,6.3))*.5;
const pull=(f,x,y)=>{x=x<0?0:x>NX-1.01?NX-1.01:x;y=y<0?0:y>NY-1.01?NY-1.01:y;const i=x|0,j=y|0,a=x-i,b=y-j,k=j*NX+i;return(f[k]*(1-a)+f[k+1]*a)*(1-b)+(f[k+NX]*(1-a)+f[k+NX+1]*a)*b};
const step=()=>{
 const T=tick++*.1,cx=GRID[2]/NX,cy=GRID[3]/NY;
 for(let j=0,k=0;j<NY;j++)for(let i=0;i<NX;i++,k++){
  const x=GRID[0]+(i+.5)*cx,y=GRID[1]+(j+.5)*cy,g=ground[k],w=wall[k],up0=crest(x)-y;
  const gust=.55+.5*nn(x*.35-T*.12,T*.09),a=(nn(x*1.1-T*.2,y*1.3+T*.13)-.5),b=(nn(x*1.1+7-T*.16,y*1.3+3-T*.15)-.5);
  u[k]+=(gust-u[k])*.05+b*.16;v[k]+=(-.20*ss(.15,.9,up0)-v[k])*.05+a*.16+d[k]*.020;
  const hold=(1-.88*w)*(1-g);u[k]*=hold;v[k]*=hold;
  // new mist creeps in along the crest, in patches
  const up=(crest(x)-y);if(!g&&up<.8){const s=1.35*ss(.47,.74,nn(x*.55-T*.07,T*.05+2)*.7+nn(x*2.1-T*.16,y*2+T*.08)*.3);d[k]+=s*(1-Math.max(up,0)/.8)*(x<-1?.10:.034)}
 }
 for(let j=1;j<NY-1;j++)for(let i=1,k=j*NX+1;i<NX-1;i++,k++)dv[k]=-.5*(u[k+1]-u[k-1]+v[k+NX]-v[k-NX]);
 for(let n=0;n<14;n++){for(let j=1;j<NY-1;j++)for(let i=1,k=j*NX+1;i<NX-1;i++,k++)pr[k]=(dv[k]+pr[k-1]+pr[k+1]+pr[k-NX]+pr[k+NX])*.25;
  for(let i=0;i<NX;i++){pr[i]=0;pr[N-NX+i]=pr[N-2*NX+i]}}
 for(let j=1;j<NY-1;j++)for(let i=1,k=j*NX+1;i<NX-1;i++,k++){const s=1-.75*wall[k];u[k]-=.5*(pr[k+1]-pr[k-1])*s;v[k]-=.5*(pr[k+NX]-pr[k-NX])*s}
 for(let j=0,k=0;j<NY;j++)for(let i=0;i<NX;i++,k++){const x=i-u[k],y=j-v[k];u2[k]=pull(u,x,y);v2[k]=pull(v,x,y);
  pix[k*2]=pix[k*2+1];const q=Math.min(pull(d,x,y)*(.982+.014*cling[k])*(1-ground[k]*.3),1.6);d2[k]=q;pix[k*2+1]=Math.min(q/1.2,1)*255}
 [u,u2]=[u2,u];[v,v2]=[v2,v];[d,d2]=[d2,d]};
const send=()=>{gl.activeTexture(gl.TEXTURE6);if(!tex[6]){tex[6]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[6]);for(const[k,w]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,w)}
 gl.bindTexture(gl.TEXTURE_2D,tex[6]);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,NX,NY,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,pix)};
const settle=()=>{for(let j=0,k=0;j<NY;j++)for(let i=0;i<NX;i++,k++)ground[k]=GRID[1]+(j+.5)*GRID[3]/NY>crest(GRID[0]+(i+.5)*GRID[2]/NX)+.16?1:0;if(!tick)for(let i=CALM.matches?90:12;i--;)step();warmth();send()};
const flowing=now=>{if(CALM.matches){gl.uniform1f(U.between,1);return}if(tick<90){step();step();stepAt=now;send()}else if(now-stepAt>=.1){step();warmth();stepAt=now-stepAt>.3?now:stepAt+.1;send()}gl.uniform1f(U.between,Math.min((now-stepAt)/.1,1))};
const start=()=>{
 const pr=gl.createProgram();for(const[k,src]of[[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const s=gl.createShader(k);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(pr,s)}
 gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return false;gl.useProgram(pr);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 for(const k of['size','box','t','dpr','power','far','noise','ink','near','land','card','trees','flow','grid','between','hor'])U[k]=gl.getUniformLocation(pr,k);
 ['far','noise','ink','near','land','trees','flow'].forEach((k,i)=>gl.uniform1i(U[k],i));
 tex(1,Uint8Array.from(atob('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'),c=>c.charCodeAt(0)),true);return true};
const draw=()=>{if(!W||dead)return;const now=performance.now()/1000;born||=now;
 gl.uniform2f(U.size,sky.width,sky.height);gl.uniform4f(U.box,...box);gl.uniform4f(U.card,...card);gl.uniform4f(U.grid,...GRID);gl.uniform1f(U.hor,horizon);flowing(now);gl.uniform1f(U.dpr,sky.width/W);
 gl.uniform1f(U.power,POWER*(CALM.matches?1:1-(1-Math.min((now-born)/1.6,1))**3));gl.uniform1f(U.t,CALM.matches?40:40+now);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3)};
const quote=hero.querySelector('.quote'),fitted=()=>{                          // the box, as wide as the longest line
 quote.style.width='';const g=document.createRange(),c=getComputedStyle(quote);let w=0;
 for(const e of quote.children){g.selectNodeContents(e);const l=e.getBoundingClientRect().left+parseFloat(getComputedStyle(e).paddingLeft),q=[...g.getClientRects()],last=Math.max(...q.map(x=>x.top));
  for(const x of q)w=Math.max(w,x.right-l+(e.tagName=='P'&&x.top>last-4?parseFloat(c.fontSize)*.45:0))}
 quote.style.width=Math.ceil(w+1+parseFloat(c.paddingLeft)+parseFloat(c.paddingRight))+'px'};
let at=.2,warm=.5;
const warmth=()=>{let m=0,c=0;const a=Math.max(Math.round(((card[0]-box[0])/box[3]-GRID[0])/GRID[2]*NX),0),b=Math.min(Math.round(((card[0]+card[2]-box[0])/box[3]-GRID[0])/GRID[2]*NX),NX-1);
 for(let i=a;i<b;i++){const j=Math.min(Math.max(Math.round((crest(GRID[0]+(i+.5)*GRID[2]/NX)-.1-GRID[1])/GRID[3]*NY),0),NY-1),q=d[j*NX+i];m+=q;c+=q*(i-a)/(b-a)}
 const k=tick<91||CALM.matches?1:.06;at+=((m?c/m:.3)-at)*k;warm+=(Math.min(m/(b-a||1)*1.5,1)-warm)*k;quote.style.setProperty('--light',COLORS.quote);quote.style.setProperty('--at',(at*100).toFixed(1)+'%');quote.style.setProperty('--warm',(32+warm*45).toFixed(1)+'%')};
const layout=()=>{
 if(dead)return;fitted();
 const range=document.createRange();range.selectNodeContents(say);
 const o=hero.getBoundingClientRect(),cs=getComputedStyle(say),em=parseFloat(cs.fontSize),ink=range.getBoundingClientRect(),q=quote.getBoundingClientRect(),L=Math.min(em*8,ink.left-o.left),T=em*5,d=Math.min(devicePixelRatio||1,2.5);
 W=Math.min(ink.width+L+em*13,o.right-ink.left+L);H=Math.min(q.bottom-ink.top+T+em*1.4,o.bottom-ink.top+T);card=[q.left-ink.left+L,q.top-ink.top+T,q.width,q.height];sky.width=Math.round(W*d);sky.height=Math.round(H*d);gl.viewport(0,0,sky.width,sky.height);
 Object.assign(sky.style,{left:ink.left-o.left-L+'px',top:ink.top-o.top-T+'px',width:W+'px',height:H+'px'});
 box=[L,T,ink.width,em*1.18*Math.round(ink.height/(em*1.18)||1)];GRID=[-3,-1.35,box[2]/box[3]+7,3.25];{const p=hero.querySelector('img').getBoundingClientRect();horizon=Math.min((p.top+p.height*.545-ink.top)/box[3],-.7)}
 // the words, one by one where the page put them: crisp for the letters, and blurred (as shadows, alike in every browser) for the glow around them
 const node=say.firstChild,words=[...node.data.matchAll(/\S+/g)].map(m=>{range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);const q=range.getBoundingClientRect();return[m[0],q.left-ink.left+L,q.top-ink.top+T+q.height/2]});
 const sheet=(w,h,k,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const p=c.getContext('2d');p.scale(w/W,h/H);p.font=`600 ${em}px Inter,system-ui,sans-serif`;if('letterSpacing'in p)p.letterSpacing=cs.letterSpacing;p.fontKerning='normal';
  const m=p.measureText('x'),base=(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;paint(p,dx=>{for(const[t,x,y]of words)p.fillText(t,x+dx,y+base)});tex(k,c)};
 const w=Math.ceil(W),h=Math.ceil(H);
 sheet(w,h,0,(p,put)=>{for(const[blur,al]of[[1.5,1],[2.3,1],[2.3,.8]]){p.shadowColor=`rgba(0,0,0,${al})`;p.shadowBlur=em*blur;p.shadowOffsetX=w*2;put(-W*2)}});
 sheet(sky.width,sky.height,2,(p,put)=>put(0));
 sheet(w*2,h*2,3,(p,put)=>{p.shadowColor='#000';p.shadowBlur=em*.13*(w*2/W);p.shadowOffsetX=w*4;put(-W*2)});
 // the photo, exactly as the page crops it, so the land can catch the light
 const pic=hero.querySelector('img'),pr=pic.getBoundingClientRect(),crop=(k,im)=>{const c=document.createElement('canvas');c.width=k==5?sky.width:w;c.height=k==5?sky.height:h;const p=c.getContext('2d');p.scale(c.width/w,c.height/h);p.fillRect(0,0,w,h);
  if(im.naturalWidth)p.drawImage(im,pr.left-ink.left+L,pr.top-ink.top+T,pr.width,pr.height);tex(k,c)};
 crop(4,pic);crop(5,trees);
 // the letters as obstacles, one value for each cell of the simulation
 {const c=document.createElement('canvas');c.width=NX;c.height=NY;const p=c.getContext('2d',{willReadFrequently:true}),k=NX/(GRID[2]*box[3]);p.scale(k,NY/(GRID[3]*box[3]));p.translate(-box[0]-GRID[0]*box[3],-box[1]-GRID[1]*box[3]);
  p.font=`600 ${em}px Inter,system-ui,sans-serif`;if('letterSpacing'in p)p.letterSpacing=cs.letterSpacing;const m=p.measureText('x'),base=(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;
  for(const[t,x,y]of words)p.fillText(t,x,y+base);const a=p.getImageData(0,0,NX,NY).data;for(let i=0;i<NX*NY;i++)wall[i]=a[i*4+3]/255;
  for(let j=2;j<NY-2;j++)for(let i=3;i<NX-3;i++){let q=0;for(let y=-2;y<3;y++)for(let x=-1;x<4;x++)q+=wall[(j+y)*NX+i+x];cling[j*NX+i]=Math.min(q/9,1)}settle()}
 draw()};
const loop=now=>{if(shown&&!CALM.matches&&!dead&&now-last>30){last=now;draw()}requestAnimationFrame(loop)};      // slow light: 30 pictures a second are plenty
const show=()=>{hero.insertBefore(sky,hero.querySelector('.wrap'));layout();say.classList.add('lit')};
if(start())document.fonts.load('600 40px Inter').then(()=>{
 show();const pic=hero.querySelector('img');pic.addEventListener('load',layout);trees.addEventListener('load',layout);new ResizeObserver(layout).observe(hero);new IntersectionObserver(e=>{shown=e[e.length-1].isIntersecting}).observe(hero);CALM.addEventListener('change',draw);requestAnimationFrame(loop)});
sky.addEventListener('webglcontextlost',e=>{e.preventDefault();dead=true;say.classList.remove('lit');sky.style.visibility='hidden'});
sky.addEventListener('webglcontextrestored',()=>{tex[0]=tex[1]=tex[2]=tex[3]=tex[4]=tex[5]=tex[6]=null;if(start()){dead=false;layout();sky.style.visibility='';say.classList.add('lit')}});
}}
