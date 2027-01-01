// Tachyon's globe, drawn by the app's own code (apps/linux/globe.frag), once for every pixel of the screen.
// It moves only where the page asks for it (data-live), only while you can see it, and holds still on computers that would struggle.
// It also rests while the page scrolls: a browser with transparent, blurred windows can flicker when both change at once.
{
  const CODE = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform float t,flow,lit,lens,hawk,radius,ratio,progress,grainy;
uniform vec2 size,center;
uniform vec4 tint,purple;
#define c purple.rgb
#define res vec2(1360.*ratio,0.)
float g1(vec2 q){vec3 a=fract(vec3(q.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
/* still grain at three sizes, so it survives the picture being resized */
float grain(vec2 q){return (g1(q)+g1(q+71.3)-1.)*1.0+(g1(floor(q*.5)+13.)+g1(floor(q*.5)+57.)-1.)*.85+(g1(floor(q/3.)+29.)-.5)*.7;}

float h1(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 q){return n2(q)*.55+n2(q*2.1+7.)*.3+n2(q*4.3+3.)*.15;}
/* violet black, royal purple, then a thin white edge */
vec3 heat(float v){vec3 k=c*.42*smoothstep(0.,.35,v);k=mix(k,c*1.05,smoothstep(.25,.7,v));k=mix(k,mix(c,vec3(1.),.62),smoothstep(.68,1.,v));return mix(k,vec3(.97,.94,1.),smoothstep(1.,1.5,v));}
float streak(float l,float an,float ph){float w=an+l*3.2+ph*26./pow(exp(l)*3.+1.,1.5);vec2 d=vec2(cos(w),sin(w));return fbm(vec2(l*15.+d.x*1.3,d.y*1.3+4.))*.55+fbm(vec2(l*38.+d.y*1.1,d.x*1.1+9.))*.45;}
float swirl(float l,float an){float f1=fract(t*.045),f2=fract(t*.045+.5);return smoothstep(.3,.72,mix(streak(l,an,f1*(1.+flow)),streak(l,an+2.1,f2*(1.+flow)),abs(f1*2.-1.)));}
vec3 stars(vec2 s,float cell,float size){s.x+=t*1.6;vec2 i=floor(s/cell),f=(fract(s/cell)-.5)*cell;float h=h1(i+3.);if(h<.6)return vec3(0.);vec2 o=(vec2(h1(i+11.),h1(i+23.))-.5)*cell*.8;float d=dot(f-o,f-o);return mix(c*1.5,vec3(1.),h1(i+31.))*exp(-d/size)*(.15+.75*pow(h1(i+41.),3.));}
/* the thin plane of light the files ride on. w is one pixel in globe units */
vec4 disc(float r,float an,float px){
 float e=(r-1.25)/3.75;if(e<=0.||e>=1.)return vec4(0.);
 float dop=1.-.5*cos(an+.35),st=swirl(log(r),an),in1=exp(-(r-1.25)*1.5),in2=exp(-(r-1.25)*.55);
 float v=(in1*(.10+.85*st)*.95+in2*(.07+.24*st))*dop*lit*(1.+flow*.35)*smoothstep(0.,.07,e);
 vec3 col=heat(v);
 float q=sqrt(e)*7.+t*(.10+flow*.9),w=abs(fract(q)-.5)*2.,wd=3.5/max(sqrt(e),.05)/3.75*px*4.5;
 col+=c*smoothstep(1.-wd*1.1,1.,w)*(1.-smoothstep(.35,1.,wd))*.5*(1.-e)*lit;
 float f=1.-smoothstep(.4,1.,e);return vec4(col*f,clamp(v*.8,0.,.75)*f);}
/* what you see through the globe: streaks wrapping a black mouth, with far stars in it */
vec3 inside(vec2 q,float R){
 float bb=min(dot(q,q),1.);vec3 n=vec3(q,sqrt(1.-bb));vec3 M=normalize(vec3(-.10,.20,1.)),X=normalize(cross(vec3(0.,1.,0.),M)),Y=cross(M,X);
 float ps=acos(clamp(dot(n,M),-1.,1.)),an=atan(dot(n,Y),dot(n,X)),e=ps/1.57;
 float st=swirl(-log(max(1.75-e,.1))*1.1,an-e*1.6),rim=smoothstep(.2,.92,e);
 float dop=1.-.42*cos(an-.5);
 float v=(rim*rim*(.10+1.0*st)+pow(rim,5.)*.45)*dop*lit*(1.+flow*.45);
 vec3 col=heat(v);
 vec2 far=q/max(n.z+.25,.08);col+=stars(far*R*1.3+40.,R*.34,1.3)*(1.-smoothstep(.3,.8,e))*.9;
 vec3 N=n,L=normalize(vec3(-.5,.72,.5));float sp=exp(-pow((length(q)-.86)/.028,2.))*pow(max(dot(normalize(q+1e-4),vec2(-.57,.82)),0.),9.);
 col+=mix(c,vec3(1.),.5)*sp*.42;
 return col;}
vec4 scene(vec4 bg,vec2 s,float Rb){
 float k=.5*lens,R=Rb*sqrt(1.-k),sb=length(s);bool in_=sb<Rb;vec2 q=vec2(s.x,-s.y)/R;
 if(abs(q.x)>6.5)return bg+vec4(stars(s,58.,.9),0.);
 vec3 pos=vec3(q,6.),v=vec3(0.,0.,-1.),n=vec3(0.,.866,.5),e2=vec3(0.,.5,-.866),acc=vec3(0.);float seen=0.,h2=dot(q,q),T=1.,px=1./R;
 for(int i=0;i<56;i++){
  float r=length(pos),dt=.045+.15*r;v-=1.5*k*h2*pos/pow(max(r,.8),5.)*smoothstep(6.,3.,r)*dt;vec3 np=pos+v*dt;
  float d0=dot(pos,n),d1=dot(np,n);
  if(d0*d1<=0.){vec3 P=mix(pos,np,d0/(d0-d1+1e-6));float rr=length(P);if(rr>1.02&&rr<5.){vec4 D=disc(rr,atan(-dot(P,e2),P.x),px)*(seen>.5?smoothstep(.0,.16,sb/Rb-1.):1.);seen+=1.;acc+=T*D.rgb;T*=1.-D.a;}}
  pos=np;if(in_&&(dot(pos,pos)<1.||dot(pos,v)>0.))break;if(pos.z<-6.)break;}
 vec4 back=in_?vec4(inside(s*vec2(1.,-1.)/Rb,Rb),1.):bg+vec4(stars(pos.xy*vec2(1.,-1.)*R,58.,.9),0.);
 float an=atan(-s.y,s.x),o=sb-Rb,asy=.62+.38*sin(an+.9);
 float w=1.05+Rb*.006;back.rgb+=vec3(.95,.91,1.)*exp(-o*o/(w*w))*(.95*asy)*lit+mix(c,vec3(1.),.25)*exp(-abs(o)/(Rb*(o>0.?.035:.07)))*.55*asy*lit;
 return vec4(acc+T*back.rgb,1.-T*(1.-back.a));}
/* Hawking radiation: pairs born at the edge, one slips in and one drifts away */
vec3 sparks(vec2 s,float Rb){
 float r=length(s)/Rb,an=atan(s.y,s.x);if(r>3.||r<.7)return vec3(0.);vec3 col=vec3(0.);
 for(int L=0;L<2;L++){float fl=float(L),N=34.+fl*19.,id=floor(an/6.28318*N);
  for(int j=-1;j<=1;j++){float i=mod(id+float(j),N);vec2 sd=vec2(i+.5,fl*17.+2.);float per=.10+.12*h1(sd),cy=t*per*(1.+flow)+h1(sd+5.),u=fract(cy),g=h1(sd+floor(cy));
   if(g<.45)continue;float a=(i+.5+(h1(sd+floor(cy)+9.)-.5)*.7)/N*6.28318+u*.16,far=1.01+u*(.45+1.25*g),near=1.-u*.9;
   vec2 dir=vec2(cos(a),sin(a));vec2 d=s-dir*far*Rb;float al=dot(d,dir),ac=dot(d,vec2(-dir.y,dir.x));
   float br=smoothstep(0.,.05,u)*pow(1.-u,1.6);float tail=al>0.?al*al/1.6:al*al/(10.+22.*g);
   col+=mix(c*1.6,vec3(.95,.9,1.),.65)*exp(-tail-ac*ac/.9)*br*(.45+.55*g);
   if(u<.3){vec2 m=s-dir*near*Rb;col+=c*1.5*exp(-dot(m,m)/1.5)*(1.-u/.3)*.7;}}}
 return col;}

vec4 cap(vec4 k){return min(k,vec4(1.3));}
// The bright rim gets four samples a pixel, so its edge stays clean.
vec4 smoothScene(vec4 bg,vec2 s,float Rb){
 if(abs(length(s)-Rb)>5.)return scene(bg,s,Rb);
 float o=.25/ratio;
 return (cap(scene(bg,s+vec2(-o,-o*.4),Rb))+cap(scene(bg,s+vec2(o*.4,-o),Rb))+cap(scene(bg,s+vec2(o,o*.4),Rb))+cap(scene(bg,s+vec2(-o*.4,o),Rb)))*.25;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,ratio*size.y-gl_FragCoord.y)/ratio,s=p-center;
 vec4 k=vec4(tint.rgb*tint.a,tint.a);
 vec2 o=s/(vec2(470.,300.)*radius/92.);k.rgb+=c*.13*lit*pow(max(0.,1.-dot(o,o)*.62),3.);
 k=smoothScene(k,s,radius);
 k.rgb+=sparks(s,radius)*hawk*lit;
 if(progress>=0.){
  float d=abs(length(s)-radius-13.),a=fract(atan(s.x,-s.y)/6.28318+1.),line=1.-smoothstep(1.-.5/ratio,1.+.5/ratio,d);
  float on=progress>=1.?1.:1.-smoothstep(progress-.002,progress+.002,a);
  k.rgb=mix(k.rgb,mix(vec3(.16,.13,.22),vec3(.93,.88,1.),on),line*(.55+.45*on));k.a=max(k.a,line*(.55+.45*on));}
 k.rgb=k.rgb/(1.+max(max(k.r,k.g),k.b)*.12);
 k.rgb=pow(max(k.rgb,0.),vec3(.92))+grain(floor(p*ratio))*1.2/255.*grainy;
 k.a=clamp(max(k.a,max(k.r,max(k.g,k.b))),0.,1.);
 float m=1.-clamp((length(s/size*2.)-.62)/.38,0.,1.); /* fades out towards the edges */
 fragColor=vec4(clamp(k.rgb,0.,1.)*m,m);}`;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let rest = 0;
  addEventListener('scroll', () => { rest = performance.now() + 180; }, { passive: true });
  for (const box of document.querySelectorAll('.globe')) {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) continue;
    const part = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; }, app = gl.createProgram();
    gl.attachShader(app, part(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);}'));
    gl.attachShader(app, part(gl.FRAGMENT_SHADER, CODE)); gl.linkProgram(app);
    if (!gl.getProgramParameter(app, gl.LINK_STATUS)) continue;
    gl.useProgram(app);
    const at = n => gl.getUniformLocation(app, n), set = (n, v) => gl.uniform1f(at(n), v), clock = at('t');
    for (const [n, v] of Object.entries({ flow: 0, lit: 1, lens: .6, hawk: .6, progress: -1, grainy: 1 })) set(n, v);
    gl.uniform4f(at('tint'), 0, 0, 0, 1); gl.uniform4f(at('purple'), 90 / 255, 47 / 255, 176 / 255, 1);
    let shown = false, live = 'live' in box.dataset && !calm, time = 6, last = 0, slow = 0, count = 0, next = 0, drawn = 0;
    const draw = () => { gl.uniform1f(clock, time); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const step = now => {
      next = 0; if (now < rest && drawn === canvas.width) { last = 0; next = requestAnimationFrame(step); return; }
      drawn = canvas.width; const d = last ? (now - last) / 1000 : 0; last = now;
      if (d < .25) { time += d; count++; slow += d; if (count === 40) { if (slow / count > .034) live = false; count = slow = 0; } } else if (d) slow = count = 0, live = ++box.slow < 4;
      draw(); if (live && shown) next = requestAnimationFrame(step);
    };
    box.slow = 0;
    const go = () => { if (shown && canvas.width > 1 && !next) { last = 0; next = requestAnimationFrame(step); } };
    const sizes = new ResizeObserver(([e]) => {
      const b = e.contentRect, q = e.devicePixelContentBoxSize?.[0], s = q && Math.abs(q.inlineSize - b.width * devicePixelRatio) < 2 ? q : null, w = s ? s.inlineSize : Math.round(b.width * devicePixelRatio), h = s ? s.blockSize : Math.round(b.height * devicePixelRatio);
      if (!w || !h) return; canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h);
      const k = w / b.width; set('ratio', k); gl.uniform2f(at('size'), w / k, h / k); gl.uniform2f(at('center'), w / k / 2, h / k / 2); set('radius', Math.min(b.height * +box.dataset.radius, b.width * .19)); go();
    });
    box.append(canvas);
    try { sizes.observe(canvas, { box: 'device-pixel-content-box' }); } catch { sizes.observe(canvas); }
    new IntersectionObserver(([e]) => { shown = e.isIntersecting; go(); }, { rootMargin: '100px' }).observe(box);
  }
}
