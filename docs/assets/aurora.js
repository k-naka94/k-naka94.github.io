/* The aurora on the home page: "Woven through", in violet and ice (kyle's pick). One curtain hangs behind the words and one drifts in front,
   so the words are drawn here too, over the real ones. Without WebGL the plain silver words stay. Every pixel is dithered, so nothing bands. */
{
const POWER=.55;                                                              // how strong the color is, 1 is full
const say=document.querySelector('.hero .say'),hero=say&&say.closest('.hero'),sky=document.createElement('canvas');
const gl=say&&sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
if(gl){
sky.setAttribute('aria-hidden','true');sky.className='sky';
const V='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const F=`precision highp float;
uniform vec2 size;uniform vec4 box;uniform float t,dpr,power;const vec3 c0=vec3(.30,.13,.86),c1=vec3(.10,.26,.72),c2=vec3(.22,.42,.66);uniform sampler2D far,noise,ink;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.03+7.1)*.28+n(p*4.1+3.7)*.17;}
float s;
// one curtain: a folded sheet of rays standing on a wandering foot. x: how bright, y: how far above the foot
vec2 sheet(vec2 q,float k,float foot,float amp,float fall){
 float bend=(fbm(vec2(q.x*.34+k*3.7+s*(.7+k*.22),s*.6+k*5.))-.5)*2.;
 float y=foot+bend*amp-q.y,u=q.x+bend*1.7;
 float ray=.22+.78*n(vec2(u*3.4+k*17.,s*3.)),fine=.7+.3*n(vec2(u*13.+k*5.,s*5.));float tall=.6+.9*n(vec2(u*1.3+k*4.,s*2.));
 float fold=smoothstep(.22,.7,fbm(vec2(u*.55+k*9.,s*1.1+k)));
 return vec2(smoothstep(-.42,.3,y)*exp(-max(y-.1,0.)*fall*.62/tall)*ray*fine*(.25+.75*fold),y);}
vec3 dye(float y){vec3 c=mix(mix(c0,c1,smoothstep(0.,1.5,y)),c2,smoothstep(1.2,3.6,y));return mix(vec3(dot(c,vec3(.3,.5,.2))),c,.86)+.012;}
vec3 toe(vec3 c){c=pow(max(c,0.),vec3(1./2.2))*.74;return c*mix(c,vec3(1.),.22)*1.22;}   // fades to black instead of stopping
void main(){
 vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/dpr,uv=px*dpr/size;
 vec2 q=(px-box.xy)/box.w;float x=q.x/(box.z/box.w);s=t*.05;
 float b=texture2D(far,uv).a,m=texture2D(ink,uv).a;
 float ends=smoothstep(-.34,.1,x)*(1.-smoothstep(.9,1.36,x));
 vec2 edge=min(uv,1.-uv);ends*=smoothstep(0.,.2,edge.x)*smoothstep(0.,.42,uv.y)*smoothstep(0.,.16,1.-uv.y);
 vec3 silver=mix(vec3(1.),mix(vec3(.84,.855,.88),vec3(.56,.575,.61),smoothstep(.55,1.,x)),smoothstep(.2,.55,x));
 vec3 back=vec3(0.),front=vec3(0.),word=silver;
 float hug=.5+1.15*b;                                                        // the air is brighter around the words
 {
 vec2 p=sheet(q,0.,.7,.95,.85),r=sheet(q,1.,.4,.8,.8),f=sheet(q+vec2(3.,0.),2.,1.0,.75,1.3);
 back=(dye(p.y)*p.x+dye(r.y+.3)*r.x*.7)*hug;front=dye(f.y)*f.x*(.45+.5*b);
 float v=clamp(f.x*1.5,0.,1.),g=clamp((p.x+r.x)*1.2,0.,1.);
 vec3 tint=normalize(dye(f.y*.6)+.16)*1.45;
 word=silver*(.8+.2*g)*mix(vec3(1.),tint,.3*g);word=mix(word,tint*.92,v*.62);

 }
 back=toe(back*ends*power);front=toe(front*ends*power);
 word=mix(silver,word,clamp(power*1.1,0.,1.));
 vec3 col=back*(1.-m)+min(word,1.)*m+front*(1.-m*.35);
 vec2 g=gl_FragCoord.xy/64.;
 vec3 r=vec3(texture2D(noise,g).r,texture2D(noise,g+vec2(.58,.36)).r,texture2D(noise,g+vec2(.2,.64)).r);
 gl_FragColor=vec4(floor(min(col,1.)*255.+r*.996)/255.,m);                   // light is added, letters cover
}`;
const U={},CALM=matchMedia('(prefers-reduced-motion:reduce)');
let W=0,H=0,box=[0,0,1,1],shown=true,born=0,last=0,dead=false;
const tex=(unit,src,w)=>{gl.activeTexture(gl.TEXTURE0+unit);if(!tex[unit])tex[unit]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[unit]);const wrap=w?gl.REPEAT:gl.CLAMP_TO_EDGE,f=w?gl.NEAREST:gl.LINEAR;
 for(const[k,v]of[[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap],[gl.TEXTURE_MIN_FILTER,f],[gl.TEXTURE_MAG_FILTER,f]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!w);
 if(w)gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,64,64,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,src);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
const start=()=>{
 const pr=gl.createProgram();for(const[k,src]of[[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const s=gl.createShader(k);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(pr,s)}
 gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return false;gl.useProgram(pr);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 for(const k of['size','box','t','dpr','power','far','noise','ink'])U[k]=gl.getUniformLocation(pr,k);
 ['far','noise','ink'].forEach((k,i)=>gl.uniform1i(U[k],i));
 tex(1,Uint8Array.from(atob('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'),c=>c.charCodeAt(0)),true);return true};
const draw=()=>{if(!W||dead)return;const now=performance.now()/1000;born||=now;
 gl.uniform2f(U.size,sky.width,sky.height);gl.uniform4f(U.box,...box);gl.uniform1f(U.dpr,sky.width/W);
 gl.uniform1f(U.power,POWER*(CALM.matches?1:1-(1-Math.min((now-born)/1.6,1))**3));gl.uniform1f(U.t,CALM.matches?40:40+now);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3)};
const layout=()=>{
 if(dead)return;
 const range=document.createRange();range.selectNodeContents(say);
 const o=hero.getBoundingClientRect(),cs=getComputedStyle(say),em=parseFloat(cs.fontSize),ink=range.getBoundingClientRect(),L=em*8,T=em*6,B=em*3.4,d=Math.min(devicePixelRatio||1,3);
 W=ink.width+L*2;H=ink.height+T+B;sky.width=Math.round(W*d);sky.height=Math.round(H*d);gl.viewport(0,0,sky.width,sky.height);
 Object.assign(sky.style,{left:ink.left-o.left-L+'px',top:ink.top-o.top-T+'px',width:W+'px',height:H+'px'});
 box=[L,T,ink.width,em*1.18*Math.round(ink.height/(em*1.18)||1)];
 // the words, one by one where the page put them: crisp for the letters, and blurred (as shadows, alike in every browser) for the glow around them
 const node=say.firstChild,words=[...node.data.matchAll(/\S+/g)].map(m=>{range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);const q=range.getBoundingClientRect();return[m[0],q.left-ink.left+L,q.top-ink.top+T+q.height/2]});
 const sheet=(w,h,k,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const p=c.getContext('2d');p.scale(w/W,h/H);p.font=`600 ${em}px Inter,system-ui,sans-serif`;if('letterSpacing'in p)p.letterSpacing=cs.letterSpacing;p.fontKerning='normal';
  const m=p.measureText('x'),base=(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;paint(p,dx=>{for(const[t,x,y]of words)p.fillText(t,x+dx,y+base)});tex(k,c)};
 const w=Math.ceil(W),h=Math.ceil(H);
 sheet(w,h,0,(p,put)=>{for(const[blur,al]of[[1.5,1],[2.3,1],[2.3,.8]]){p.shadowColor=`rgba(0,0,0,${al})`;p.shadowBlur=em*blur;p.shadowOffsetX=w*2;put(-W*2)}});
 sheet(sky.width,sky.height,2,(p,put)=>put(0));
 draw()};
const loop=now=>{if(shown&&!CALM.matches&&!dead&&now-last>30){last=now;draw()}requestAnimationFrame(loop)};      // slow light: 30 pictures a second are plenty
const show=()=>{hero.insertBefore(sky,hero.querySelector('.wrap'));layout();say.classList.add('lit')};
if(start())document.fonts.load('600 40px Inter').then(()=>{
 show();new ResizeObserver(layout).observe(hero);new IntersectionObserver(e=>{shown=e[e.length-1].isIntersecting}).observe(hero);CALM.addEventListener('change',draw);requestAnimationFrame(loop)});
sky.addEventListener('webglcontextlost',e=>{e.preventDefault();dead=true;say.classList.remove('lit');sky.style.visibility='hidden'});
sky.addEventListener('webglcontextrestored',()=>{tex[0]=tex[1]=tex[2]=null;if(start()){dead=false;layout();sky.style.visibility='';say.classList.add('lit')}});
}}
