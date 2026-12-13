function e(e,t={}){let n=e.getContext(`webgl`,{antialias:!1,alpha:!1,depth:!1,stencil:!1,powerPreference:`high-performance`,preserveDrawingBuffer:!!t.still});if(!n)return null;let r=n.getExtension(`WEBGL_debug_renderer_info`),i=r?String(n.getParameter(r.UNMASKED_RENDERER_WEBGL)):``;if(!t.force&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(i))return null;let a=(e,t)=>{let r=n.createShader(e);return n.shaderSource(r,t),n.compileShader(r),r},o=n.createProgram(),s=a(n.VERTEX_SHADER,`attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`),c=a(n.FRAGMENT_SHADER,`
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uOpen;
uniform vec2 uCenter;
uniform float uScale;

#define PI 3.14159265
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/k1;}

// one sepal along +x of its local frame, base at the origin
float sepal(vec3 q,float len,float wid,float th,float lift,float curl){
  q.xy=rot(lift)*q.xy;
  q.y-=.24*q.x*q.x/len;
  q.y+=curl*q.z*q.z;
  float t=clamp(q.x/len,0.,1.);
  q.z*=1.+1.25*t*t;
  float ridge=.0032*cos(q.z*58.)*smoothstep(.04,.35,t)*smoothstep(1.,.7,t);
  return sdEll(q-vec3(len*.5,0.,0.),vec3(len*.5,th,wid))-ridge;
}

float whorl(vec3 p,float off,float len,float wid,float th,float lift,float curl,float ph){
  float sec=2.*PI/5.;
  float a=atan(p.z,p.x)-off;
  float i=floor(a/sec+.5);
  float j=i+sign(a/sec-i);
  float d=1e5;
  for(int k=0;k<2;k++){
    float n=k==0?i:j;
    float th0=n*sec+off;
    vec3 q=p;q.xz=rot(th0)*q.xz;
    float l=lift+.07*sin(uTime*.55+n*1.7+ph);
    d=smin(d,sepal(q,len,wid,th,l,curl),.05);
  }
  return d;
}

float gCore;
vec2 map(vec3 p){
  p.yz=rot(.58+uMouse.y*.16)*p.yz;
  p.xz=rot(uTime*.09+uMouse.x*.5+uOpen*1.4)*p.xz;
  p.y+=.42;
  float o=uOpen;
  float outer=whorl(p,0.,1.62,.34,.03,mix(.42,.18,o),.9,0.);
  float inner=whorl(p,PI/5.,1.12,.26,.026,mix(.98,.72,o),1.2,2.1);
  float core=length(p-vec3(0.,.3+.03*sin(uTime*.8),0.))-.21;
  float stem=length(p.xz)-.05+.04*smoothstep(0.,-.9,p.y);
  stem=max(stem,p.y-.05);stem=max(stem,-p.y-1.4);
  gCore=core;
  float d=smin(outer,inner,.07);
  return core<d?vec2(core,2.):vec2(d,1.);
}

vec3 nrm(vec3 p){
  vec2 e=vec2(.0012,-.0012);
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);
}

// studio environment: large overhead softbox, warm amber strip, coral kicker, petrol fill
vec3 env(vec3 d){
  vec3 c=mix(vec3(.001,.003,.004),vec3(.008,.024,.026),smoothstep(-.6,.6,d.y));
  c+=vec3(.75,.85,.9)*.35*pow(max(0.,1.-abs(d.y-.05)*3.),6.);
  float az=atan(d.x,-d.z);
  c+=vec3(1.,.97,.92)*2.6*smoothstep(.62,.86,d.y)*smoothstep(1.05,.55,abs(az));
  c+=vec3(1.,.66,.3)*3.2*smoothstep(.2,.1,abs(az+1.15))*smoothstep(-.35,.05,d.y)*smoothstep(.75,.45,d.y);
  c+=vec3(.98,.38,.3)*2.2*smoothstep(.16,.07,abs(az-1.75))*smoothstep(-.2,.1,d.y)*smoothstep(.6,.3,d.y);
  c+=vec3(.55,.95,.9)*.3*smoothstep(.18,.06,abs(az-.55))*smoothstep(.0,.25,d.y)*smoothstep(.55,.35,d.y);
  c+=vec3(.05,.2,.2)*smoothstep(-.1,-.7,d.y);
  return c;
}

vec3 film(float x){
  vec3 a=vec3(1.,.84,.62),b=vec3(.86,.9,.88),c=vec3(1.,.66,.56);
  x=fract(x);
  return x<.333?mix(a,b,smoothstep(0.,.333,x)):x<.666?mix(b,c,smoothstep(.333,.666,x)):mix(c,a,smoothstep(.666,1.,x));
}

vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}

// floating gold dust: three depth layers of soft points drifting upward
vec3 dust(vec2 uv,float t){
  vec3 c=vec3(0.);
  for(int l=0;l<3;l++){
    float fl=float(l);
    float sc=7.+fl*6.;
    vec2 g=uv*sc+vec2(uMouse.x*(.15+fl*.12),t*(.05+fl*.025)-uMouse.y*.08);
    vec2 id=floor(g),f=fract(g)-.5;
    float h=hash(id+fl*17.3);
    if(h>.9){
      vec2 o=vec2(hash(id+3.1),hash(id+7.7))-.5;
      o+=.18*vec2(sin(t*.7+h*40.),cos(t*.5+h*23.));
      float d=length(f-o*.7);
      float tw=.55+.45*sin(t*(1.5+h*2.)+h*60.);
      float sz=.018+.022*(2.-fl);
      float soft=fl<.5?.0:.6;
      c+=mix(vec3(1.,.62,.26),vec3(1.,.84,.6),h)*smoothstep(sz,sz*soft,d)*tw*(fl<.5?.16:.4);
    }
  }
  return c;
}

void main(){
  vec2 frag=gl_FragCoord.xy;
  vec2 uv=(frag-.5*uRes)/uRes.y;
  vec2 ou=(uv-uCenter)/uScale;
  float r0=length(uv-uCenter);
  vec3 bg=mix(vec3(.016,.042,.045),vec3(.003,.008,.009),smoothstep(0.,1.,r0/uScale*.75));
  bg+=vec3(.9,.55,.25)*.035*exp(-r0*r0/(uScale*uScale)*3.);
  vec2 lp=(uv-uCenter)/uScale;
  float shaft=exp(-lp.x*lp.x*9./(1.+max(lp.y,0.)*1.6))*smoothstep(-.35,.9,lp.y);
  bg+=vec3(.75,.85,.82)*.06*shaft;
  bg+=vec3(1.,.6,.28)*.06*exp(-(lp.x*lp.x*3.5+(lp.y+.36)*(lp.y+.36)*60.));
  vec3 ro=vec3(0.,.1,7.2);
  vec3 rd=normalize(vec3(ou,-3.1));
  vec3 col=bg;
  float glow=0.;
  // bounding sphere around the bloom
  float b=dot(ro,rd);float cc=dot(ro,ro)-2.1*2.1;float h=b*b-cc;
  if(h>0.){
    float t=max(-b-sqrt(h),0.);float tmax=-b+sqrt(h);
    vec2 m=vec2(0.);
    float px=1.6/uRes.y/uScale/3.1; // footprint of one pixel per unit distance
    float dmin=1e5,tmin=t;bool hit=false;
    for(int i=0;i<110;i++){
      vec3 p=ro+rd*t;
      m=map(p);
      glow+=exp(-gCore*12.)*.005;
      float rel=m.x/(px*t);
      if(rel<dmin){dmin=rel;tmin=t;}
      if(rel<.15){hit=true;tmin=t;break;}
      t+=m.x*.72;
      if(t>tmax)break;
    }
    // edge coverage from the closest approach: smooth silhouettes without supersampling
    float cov=hit?1.:1.-smoothstep(.15,1.2,dmin);
    if(cov>0.){
      vec3 p=ro+rd*tmin;m=map(p);vec3 n=nrm(p);vec3 v=-rd;
      float ndv=clamp(dot(n,v),0.,1.);
      vec3 r=reflect(rd,n);
      float ao=clamp(map(p+n*.05).x/.05,0.,1.)*.3+clamp(map(p+n*.14).x/.14,0.,1.)*.4+clamp(map(p+n*.3).x/.3,0.,1.)*.3;
      vec3 sc;
      if(m.y>1.5){
        vec3 amber=vec3(1.,.66,.28);
        float spark=pow(hash(floor(n.xy*40.)+floor(uTime*3.)),24.);
        sc=amber*(1.5+2.6*pow(1.-ndv,2.))+env(r)*.35+vec3(1.,.95,.85)*spark*2.;
      }else{
        float fr=.06+.94*pow(1.-ndv,5.);
        vec3 tint=film(ndv*1.6+p.y*.35+uTime*.03);
        vec3 pearl=film(ndv*3.2+.4+p.x*.2);
        vec3 spec=env(r)*mix(tint*.92,mix(vec3(1.),pearl,.55),fr);
        float core=exp(-max(length(p-vec3(0.,-.12,0.))-.2,0.)*3.2);
        float rim=pow(1.-ndv,3.);
        sc=spec*mix(.3,1.,ao)+vec3(1.,.6,.25)*core*.24*(.3+.7*ndv)+vec3(1.,.7,.42)*rim*.22*ao;
      }
      col=mix(bg,sc,cov);
    }
  }
  col+=vec3(1.,.62,.3)*glow;
  col+=dust(uv,uTime)*(1.-.6*smoothstep(.0,.2,glow));
  col*=1.-.32*smoothstep(.55,1.25,length((frag/uRes-.5)*vec2(uRes.x/uRes.y,1.)));
  col=aces(col*1.08);
  col=pow(col,vec3(1./2.2));
  col+=(hash(frag+fract(uTime))-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`);n.attachShader(o,s),n.attachShader(o,c),n.linkProgram(o);let l=n.getExtension(`KHR_parallel_shader_compile`),u=n.createBuffer();n.bindBuffer(n.ARRAY_BUFFER,u),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),n.STATIC_DRAW);let d=null,f={mx:0,my:0,tx:0,ty:0,open:0,run:!1,raf:0,t0:performance.now(),q:t.quality||.75,frames:0,acc:0},p=t.layout||(()=>({cx:0,cy:0,s:1}));function m(){if(!n.getProgramParameter(o,n.LINK_STATUS))return console.warn(`[bloom]`,n.getShaderInfoLog(c)),!1;n.useProgram(o);let e=n.getAttribLocation(o,`p`);n.enableVertexAttribArray(e),n.vertexAttribPointer(e,2,n.FLOAT,!1,0,0),d={};for(let e of[`uRes`,`uTime`,`uMouse`,`uOpen`,`uCenter`,`uScale`])d[e]=n.getUniformLocation(o,e);return!0}function h(){let t=Math.min(window.devicePixelRatio||1,2),n=Math.max(1,Math.round(e.clientWidth*t*f.q)),r=Math.max(1,Math.round(e.clientHeight*t*f.q));(e.width!==n||e.height!==r)&&(e.width=n,e.height=r)}function g(r){h();let i=t.time??(r-f.t0)/1e3;f.mx+=(f.tx-f.mx)*.05,f.my+=(f.ty-f.my)*.05;let a=p(e.clientWidth,e.clientHeight);n.viewport(0,0,e.width,e.height),n.uniform2f(d.uRes,e.width,e.height),n.uniform1f(d.uTime,i),n.uniform2f(d.uMouse,f.mx,f.my),n.uniform1f(d.uOpen,t.open??f.open),n.uniform2f(d.uCenter,a.cx,a.cy),n.uniform1f(d.uScale,a.s),n.drawArrays(n.TRIANGLES,0,3)}let _=0;function v(e){if(f.run){if(f.raf=requestAnimationFrame(v),_){let n=e-_;if(f.acc+=n,f.frames++,f.frames===40){let e=f.acc/40;if(e>45&&f.q<=.36){f.dead=!0,y.pause(),t.onSlow?.();return}e>21&&f.q>.36?f.q=Math.max(.36,f.q*.84):e<13&&f.q<(t.maxQuality||.9)&&(f.q=Math.min(t.maxQuality||.9,f.q*1.08)),f.frames=0,f.acc=0}}_=e,g(e)}}let y={play(){f.run||!d||f.dead||(f.run=!0,_=0,f.raf=requestAnimationFrame(v))},pause(){f.run=!1,cancelAnimationFrame(f.raf)},pointer(e,t){f.tx=e,f.ty=t},scroll(e){f.open=e},still(){d&&g(performance.now())},get ready(){return!!d}};return new Promise(e=>{let t=()=>{l&&!n.getProgramParameter(o,l.COMPLETION_STATUS_KHR)?requestAnimationFrame(t):e(m()?y:null)};t()})}export{e as startBloom};