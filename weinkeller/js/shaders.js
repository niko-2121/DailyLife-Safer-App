/* Material patches: baked light, local reflections, cheap glass refraction, light "wake-up" wave */
const U = {                                   // shared uniforms
  uWave:{value:-20}, uEnv:{value:1}, uTime:{value:0},
  uBMin:{value:new THREE.Vector3(-1.5,0,-3.66)}, uBMax:{value:new THREE.Vector3(1.5,2.9,1.25)}, uBC:{value:new THREE.Vector3(0,1.5,-1.2)},
  // path-traced view: picture taken from exactly this standpoint, projected onto the room
  uPW:{value:0}, uPT:{value:null}, uPM:{value:new THREE.Matrix4()}, uPR:{value:new THREE.Vector4(0,1,0,1)}, uQT:{value:null}, uQR:{value:new THREE.Vector4(0,1,0,1)}, uQ:{value:0}
};
const GLSL_COMMON = `
varying vec3 vWP;
uniform float uWave,uEnv; uniform vec3 uBMin,uBMax,uBC;
float wakeUp(vec3 p){ float d = p.z>1.3 ? 1. : smoothstep(0.,1.,(uWave-( -p.z*1.0+1.25 ))/1.6); return mix(.62,1.,d); }
vec3 boxDir(vec3 r){ vec3 p=vWP; if(p.z>uBMax.z+.02||p.z<uBMin.z-.9||abs(p.x)>uBMax.x+.9) return r;
  p=clamp(p,uBMin+.02,uBMax-.02); vec3 a=(uBMax-p)/r,b=(uBMin-p)/r; vec3 f=max(a,b); float k=min(min(f.x,f.y),f.z); return normalize(p+r*k-uBC); }
`;
const GLSL_PANO = `
uniform float uPW,uQ; uniform sampler2D uPT,uQT; uniform mat4 uPM; uniform vec4 uPR,uQR;
vec3 panoDec(vec3 c){ return pow(c,vec3(3.2))*8.; }
vec4 panoAt(vec3 wp){ vec3 d=(uPM*vec4(wp,1.)).xyz; float lon=atan(d.x,-d.z), lat=asin(clamp(d.y/length(d),-1.,1.)); vec2 e=vec2(.02);
  vec2 u=vec2((lon-uPR.x)/uPR.y,(uPR.z-lat)/uPR.w); vec2 m=smoothstep(vec2(0.),e,u)*smoothstep(vec2(0.),e,1.-u); vec4 o=vec4(panoDec(texture2D(uPT,clamp(u,.0005,.9995)).rgb),m.x*m.y);
  if(uQ>.5){ vec2 w=vec2((lon-uQR.x)/uQR.y,(uQR.z-lat)/uQR.w); vec2 n=smoothstep(vec2(0.),e,w)*smoothstep(vec2(0.),e,1.-w); vec3 q=panoDec(texture2D(uQT,clamp(w,.0005,.9995)).rgb); float k=n.x*n.y; o=vec4(mix(q,o.rgb,o.a),max(o.a,k)); }
  return o; }
`;
const ENV_PARS = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );','vec4 envMapColor = textureCubeUV( envMap, LOCAL(reflectVec), roughness );');
/* mode: 'bake' (lightmap), 'dyn' (env light * uAmb), 'inst' (per-instance light), 'free' (hero, plain env) */
function patch(m,mode,o={}){
  const un={uAmb:{value:new THREE.Color(o.amb??0xffffff)},uAmbK:{value:o.ambK??1},uTint:{value:new THREE.Color(o.tint??0)},uTintK:{value:o.tintK??0},uSo:{value:o.so??2.2},uGone:{value:0}};
  m.userData.u=un; m.customProgramCacheKey=()=>'k'+mode+(o.live?'L':'')+(o.ghost?'G':'')+(o.shadow??'')+(o.rough||'')+(o.atlas?'A':'')+(o.tint!==undefined?'t':'')+(o.fill?'f':'');
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,un);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP; varying vec3 vOP;'+(mode==='inst'?'attribute vec3 aL; varying vec3 vL;':''))
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wq=instanceMatrix*wq;
        #endif
        vWP=(modelMatrix*wq).xyz; vOP=transformed; ${mode==='inst'?'vL=aL;':''}`);
    if(o.atlas) s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aU;').replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vMapUv*.25+aU;');
    let ind;
    if(mode==='bake') ind=`
      vec3 lmI=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity*wakeUp(vWP); irradiance+=lmI;
      float so=clamp(dot(lmI,vec3(.33))*uSo,.10,1.);`;
    else if(mode==='inst') ind=`vec3 lmI=vL*wakeUp(vWP); irradiance+=lmI; float so=clamp(dot(lmI,vec3(.33))*uSo,.06,1.);`;
    else if(mode==='dyn') ind=`iblIrradiance+=getIBLIrradiance(geometryNormal)*uAmb*uAmbK*wakeUp(vWP); float so=wakeUp(vWP)*min(1.,uAmbK);`;
    else ind=`iblIrradiance+=getIBLIrradiance(geometryNormal); float so=1.;`;
    const refr=o.tint!==undefined?`
      { vec3 rf=refract(-geometryViewDir,geometryNormal,.80); rf=inverseTransformDirection(rf,viewMatrix);
        float fc=saturate(dot(geometryNormal,geometryViewDir)); 
        vec3 b=textureCubeUV(envMap,LOCAL(rf),.22).rgb*envMapIntensity; b+=.35*textureCubeUV(envMap,LOCAL(normalize(rf+vec3(0.,.35,0.))),.6).rgb;
        totalEmissiveRadiance+=b*uTint*uTintK*mix(.22,1.15,fc*fc)*so*uEnv; }`:'';
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;\n#define LOCAL(r) '+(mode==='free'?'(r)':'boxDir(r)')+'\n'+GLSL_COMMON+(o.live||mode==='free'?'':GLSL_PANO)+'uniform vec3 uAmb,uTint; uniform float uAmbK,uTintK,uSo,uGone;'+(mode==='inst'?'varying vec3 vL;':''))
      .replace('#include <envmap_physical_pars_fragment>',ENV_PARS)
      .replace('#include <lights_fragment_maps>',`
        ${ind}
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
        radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*so*uEnv;
        #ifdef USE_CLEARCOAT
          clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*so*uEnv;
        #endif
        ${refr}
        #endif`);
    // not in stock: the bottle stays as a pale grey shape
    if(o.live) s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
      if(uGone>0.){ float g=dot(gl_FragColor.rgb,vec3(.30,.59,.11)); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(g*.55+.050),uGone); gl_FragColor.a*=1.-.52*uGone; }`);
    if(!o.live&&mode!=='free'){ s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
      if(uPW>0.){ vec4 pc=panoAt(vWP); float pk=pc.a*uPW; ${o.ghost?'gl_FragColor.rgb*=1.-pk;':`
        float sh=1.;
        #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
          if(receiveShadow) sh=getShadow(spotShadowMap[0],spotLightShadows[0].shadowMapSize,spotLightShadows[0].shadowBias,spotLightShadows[0].shadowRadius,vSpotLightCoord[0]);
        #endif
        gl_FragColor.rgb=mix(gl_FragColor.rgb,pc.rgb*mix(${(o.shadow??1).toFixed(2)},1.,sh),pk);`} }`); }
    if(o.rough) s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness; { float l=dot(diffuseColor.rgb,vec3(.33)); ${o.rough} }`);
  };
  return m;
}
/* LED strips and lamp discs: glow, follow the wave */
function ledMat(col,k){ const m=new THREE.ShaderMaterial({uniforms:{...U,c:{value:new THREE.Color(col)},k:{value:k}},
  vertexShader:'varying vec3 vWP; void main(){vWP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.);}',
  fragmentShader:GLSL_COMMON+GLSL_PANO+'uniform vec3 c; uniform float k; void main(){vec3 o=c*k*wakeUp(vWP); if(uPW>0.){vec4 pc=panoAt(vWP); o=mix(o,pc.rgb,pc.a*uPW);} gl_FragColor=vec4(o,1.);}'}); return m; }

/* ---------- post: bloom, focus blur, AgX film curve, vignette, grain ---------- */
class Post{
  constructor(r){ this.r=r; this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); this.q.frustumCulled=false; this.s=new THREE.Scene(); this.s.add(this.q);
    const rt=(n,smp=0)=>{const t=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:smp,depthBuffer:smp>0,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}); return t;};
    this.main=rt(0,4); this.bg=rt(); this.b1=rt();this.b1b=rt();this.b2=rt();this.b2b=rt(); this.f1=rt();this.f1b=rt(); this.f2=rt();this.f2b=rt(); this.mixT=rt();
    const v='varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', M=(f,u)=>new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
    this.mBright=M('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=min(texture2D(t,v+d*vec2(i,j)).rgb,vec3(14.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,2.6,l),1.);}',{t:{value:null},d:{value:new THREE.Vector2()}});
    this.mCopy=M('varying vec2 v; uniform sampler2D t; void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);}',{t:{value:null}});
    this.mBlur=M('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){vec3 c=texture2D(t,v).rgb*.1964; c+=(texture2D(t,v+d*1.411).rgb+texture2D(t,v-d*1.411).rgb)*.2969; c+=(texture2D(t,v+d*3.294).rgb+texture2D(t,v-d*3.294).rgb)*.0945; c+=(texture2D(t,v+d*5.18).rgb+texture2D(t,v-d*5.18).rgb)*.0104; gl_FragColor=vec4(c,1.);}',{t:{value:null},d:{value:new THREE.Vector2()}});
    this.mMix=M('varying vec2 v; uniform sampler2D a,b,c; uniform float k,dim,asp,cy; void main(){vec3 A=texture2D(a,v).rgb,B=texture2D(b,v).rgb,C=texture2D(c,v).rgb; vec3 o=k<.5?mix(A,B,k*2.):mix(B,C,k*2.-1.); o*=mix(1.,dim,k); vec2 q=(v-vec2(.5,cy))*vec2(min(asp,1.4)*1.55,1.)/.34; o+=vec3(.018,.017,.016)*exp(-dot(q,q))*k; gl_FragColor=vec4(o,1.);}',{asp:{value:.5},cy:{value:.57},a:{value:null},b:{value:null},c:{value:null},k:{value:0},dim:{value:.52}});
    this.mOut=M(`varying vec2 v; uniform sampler2D t,b1,b2; uniform float ex,asp,seed,fade; 
      vec3 cv(vec3 x){vec3 x2=x*x,x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
      vec3 agx(vec3 c){ const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        c=M*c; c=clamp(log2(max(c,1e-7)),-12.47393,4.026069); c=(c+12.47393)/16.5; c=cv(c);
        c=pow(max(c,0.),vec3(1.24)); float l=dot(c,vec3(.2126,.7152,.0722)); c=l+1.10*(c-l);
        const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return I*c; }
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
      void main(){ vec3 c=texture2D(t,v).rgb; c+=texture2D(b1,v).rgb*.17+texture2D(b2,v).rgb*.15; vec2 q=(v-.5)*vec2(min(asp*1.25,1.),1.); c*=1.-dot(q,q)*.80; c=clamp(agx(c*vec3(.985,1.,1.06)*ex*fade),0.,1.); float g=dot(c,vec3(.2126,.7152,.0722)); c+=vec3(-.010,-.001,.014)*pow(1.-g,3.)+vec3(.012,.004,-.012)*g; c=clamp(g+(c-g)*1.07,0.,1.); c=mix(c,c*c*(3.-2.*c),.13); c+=(h(v)-.5)*.016; gl_FragColor=vec4(c,1.);}`,
      {t:{value:null},b1:{value:null},b2:{value:null},ex:{value:1},asp:{value:1},seed:{value:0},fade:{value:1}});
  }
  size(w,h){ this.w=w;this.h=h; this.main.setSize(w,h);this.bg.setSize(w,h);this.mixT.setSize(w,h); const s=(t,k)=>t.setSize(Math.max(2,w/k|0),Math.max(2,h/k|0)); [[this.b1,4],[this.b1b,4],[this.b2,12],[this.b2b,12],[this.f1,3],[this.f1b,3],[this.f2,7],[this.f2b,7]].forEach(a=>s(...a)); this.mOut.uniforms.asp.value=w/h; }
  pass(m,to){ this.q.material=m; this.r.setRenderTarget(to); this.r.render(this.s,this.cam); }
  blur(a,b,n,spread=1){ for(let i=0;i<n;i++){ const k=spread*(1+i*.7); this.mBlur.uniforms.t.value=a.texture; this.mBlur.uniforms.d.value.set(k/a.width,0); this.pass(this.mBlur,b); this.mBlur.uniforms.t.value=b.texture; this.mBlur.uniforms.d.value.set(0,k/a.height); this.pass(this.mBlur,a);} }
  freeze(){ this.mCopy.uniforms.t.value=this.main.texture; this.pass(this.mCopy,this.bg); this.mCopy.uniforms.t.value=this.bg.texture; this.pass(this.mCopy,this.f1); this.blur(this.f1,this.f1b,2); this.mCopy.uniforms.t.value=this.f1.texture; this.pass(this.mCopy,this.f2); this.blur(this.f2,this.f2b,4); }
  far(){ const c=this.mCopy.uniforms.t; c.value=this.main.texture; this.pass(this.mCopy,this.b1); this.blur(this.b1,this.b1b,1,.8); c.value=this.b1.texture; this.pass(this.mCopy,this.f2); this.blur(this.f2,this.f2b,1,.7); }
  mixBg(k){ const u=this.mMix.uniforms; u.a.value=this.bg.texture;u.b.value=this.f1.texture;u.c.value=this.f2.texture;u.k.value=k; this.pass(this.mMix,this.mixT); return this.mixT.texture; }
  out(ex){ const m=this.mBright.uniforms; m.t.value=this.main.texture; m.d.value.set(1/this.w,1/this.h); this.pass(this.mBright,this.b1); this.blur(this.b1,this.b1b,2); this.mCopy.uniforms.t.value=this.b1.texture; this.pass(this.mCopy,this.b2); this.blur(this.b2,this.b2b,3,1.2);
    const u=this.mOut.uniforms; u.t.value=this.main.texture;u.b1.value=this.b1.texture;u.b2.value=this.b2.texture;u.ex.value=ex;u.seed.value=Math.random()*9; this.pass(this.mOut,null); }
}
