import { landscape, canopy, banners, meadow } from './art.js'

export const sky = /* glsl */ `
vec3 atmosphere(vec3 d){
  float x=atan(d.x,-d.z), y=asin(d.y);
  vec2 uv=vec2(.518+sin(x*1.03)*.474,.442+.94*y);
  vec3 c=texture(panorama,uv).rgb;
  c=mix(c,vec3(.41,.54,.61),.38*(1.-smoothstep(.0,.48,uv.y)));
  c=mix(vec3(.20,.29,.32),c,smoothstep(.01,.17,uv.y));
  c=mix(c,vec3(.12,.34,.64),smoothstep(.92,1.08,uv.y));
  float sp=max(.0,dot(sun,d));
  return c+vec3(1.,.72,.38)*(.14*pow(sp,8.)+.71*pow(sp,57.)+1.6*pow(sp,530.));
}`

export async function sunlight() {
  const { atlas, tiles } = await landscape(),
    shadows = canopy(atlas)
  const [uGrain, uGrass, uStone, uBark] = tiles
  const uniforms = {
    uShade: { value: shadows.map },
    uGrain,
    uGrass,
    uStone,
    uBark,
    uPrint: { value: banners() },
    uMeadow: { value: meadow() },
  }
  return {
    cutout: 'forest.webp',
    cast: shadows.cast,
    shader: {
      uniforms,
      fragment: /* glsl */ `
uniform sampler2D uGrass,uStone,uBark,uMeadow;
uniform sampler2D uShade,uGrain,uPrint;
vec2 lightUV(vec3 p){
  return vec2((512.+10.*(p.x+.147*p.z-.733*p.y))/1024.,(128.+5.5*(-p.z-1.818*p.y))/8192.);
}
float lightAt(vec2 st){
  return textureLod(uShade,st,0.).r;
}
bool shadeSurface(float id,vec3 p,vec3 n,vec3 eye,vec3 tint,vec2 uv,out vec3 rgb){
  if(id==22.){ rgb=tint; return true; }
  float dist=length(cameraPosition-p);
  vec2 st=lightUV(p);
  float daylight=smoothstep(.18,.95,lightAt(st));
  #ifdef SURFACE_HDR
  daylight=visible(p,n);
  #endif
  float facing=max(.0,dot(n,sun));
  float scatter=pow(max(0.,dot(-eye,sun)),6.);
  vec3 a=tint;
  float skyLight=.63+.37*n.y;
  if(id==18.){
    vec4 stem=texture(uMeadow,uv);
    if(stem.a<.21)discard;
    a*=stem.rgb*stem.rgb*mix(.17,1.14,1.-uv.y);
    facing=.61+scatter*.62;
    skyLight=1.;
  }else if(id==10.){
    vec4 leaf=texture(cutoutMap,uv);
    uv.y=1.-uv.y;
    if(uv.y<.5 && uv.x>.25 && uv.x<.5 && uv.y>.31 && abs(uv.x-.375)>.024)discard;
    if(leaf.a<.52 || (uv.y>.5 && leaf.b>.16))discard;
    if(uv.y<.5){
      float needle=texture(uBark,uv*vec2(12.,17.)).g;
      if(leaf.a<.48+needle*.59)discard;
      a*=.69+needle;
    }
    a*=leaf.rgb*1.09*leaf.a;
    if(uv.y>.5){
      float blade=texture(uBark,uv*vec2(4.,.5)).g;
      if(leaf.a<.62+.49*blade)discard;
      a*=.52+blade;
    }
    a*=mix(.32,1.,smoothstep(.0,.65,1.-fract(uv.y*2.)));
    facing=.75+.52*scatter;
    skyLight=1.;
    daylight=.13+.87*daylight;
  }else if(id==11.){
    vec2 q=p.xz;
    vec3 dirt=texture(uGrain,q*.32).rgb;
    vec3 dust=texture(uGrain,q*.091+vec2(.24,.76)).rgb;
    vec3 moss=texture(uGrass,q*.72).rgb;
    float mottling=texture(uStone,q*.033).g-.45;
    float border=uv.x+(moss.g-.42)*.94+mottling;
    float worn=1.-smoothstep(.16,1.33,abs(uv.y-.18)+mottling*.43);
    float rut=abs(uv.y-.44+.137*sin(q.y*.69)+.065*sin(q.y*1.7)+mottling*.11);
    float line=1.-smoothstep(.03,.16,rut);
    dirt=mix(dirt,dust,.19+.27*worn);
    vec3 path=dirt*dirt*(.47+worn*.79+mottling*.72-.22*line);
    float height=mix(dirt.r*.036-line*.017,moss.g*.044,smoothstep(-.44,.32,border));
    vec3 relief=bump(n,height);
    facing=max(.0,dot(relief,sun));
    skyLight*=.73+.27*max(.0,relief.y);
    vec3 grass=moss*moss*vec3(.7,1.,.69);
    a=mix(path,grass,smoothstep(-.4,.32,border));
    a*=1.-.28*smoothstep(.2,2.,border);
    // The stone fades into turf across the rim of the ravine.
    if(tint.r < .999){
      vec3 rock=texture(uStone,vec2(p.x,p.y+p.z)*.46).rgb;
      rock*=.37+texture(uStone,vec2(p.x,p.y+p.z)*.084).rgb;
      a=mix(a,rock*rock*vec3(.69,.62,.56),1.-smoothstep(.0,.97,tint.r+mottling));
    }
    // Rider contact and wheel shadow under the bars.
    vec2 nearBike=(q-cameraPosition.xz)*vec2(1.7,.76);
    a*=.52+.48*smoothstep(.25,1.35,length(nearBike));
  }else if(id==12.){
    vec3 g=texture(uBark,uv*vec2(1.,.47)).rgb;
    a*=g*g*7.;
    facing=max(.0,dot(sun,bump(n,g.r*.033)));
  }else if(id==13.){
    vec3 ink=texture(uPrint,uv).rgb;
    a*=ink*ink;
    daylight=.6+.4*daylight;
    facing=.72;
  }else if(id==14.){
    vec3 w=n*n;
    vec3 rock=texture(uStone,p.xz*.58).rgb*w.y+
      texture(uStone,p.xy*.58).rgb*w.z+texture(uStone,p.yz*.58).rgb*w.x;
    a*=rock*rock*3.1;
    facing=max(.0,dot(sun,bump(n,rock.r*.018)));
  }else if(id==21.){
    float foam=texture(uStone,p.xz*vec2(.042,.25)).r;
    float waves=texture(uGrain,p.xz*vec2(.21,1.3)).r;
    a=mix(vec3(.005,.057,.086),vec3(.35,.68,.74),smoothstep(.94,1.36,foam+waves*.78));
    facing=.35;
  }else if(id==15. || id==19. || id==20.){
    vec2 q=id==15.?p.xz:uv;
    float joint=smoothstep(.015,.05,abs(fract(q.y*4.)-.5));
    if(id==15. && abs(p.x)>2.){
      a=texture(uGrass,p.xz*.32).rgb;
      a*=a;
    }
    else {
      float plank=floor(q.y*4.+.5);
      float v=fract(q.y*4.+.5);
      float grain=texture(uBark,vec2(q.y*2.+.042*sin(3.*q.x),q.x*.102)).r;
      float nail=length(vec2(fract(q.x+.5)-.5,(v-.5)*.25));
      a*=mix(vec3(.69,.78,.85),vec3(1.,.89,.71),hash(vec2(plank,1.)));
      if(id==20.){
        float arrow=mod(q.y+abs(q.x-3.1)*1.5,4.);
        if(q.x>3.9 || q.x<1.15)a=vec3(1.,.139,.004);
        if(q.x>2.6 && q.x<3.6 && (arrow<.36 || abs(arrow-1.)<.18))
          a=mix(a,vec3(1.,.94,.76),smoothstep(.15,.43,grain));
      }
      if(id==19.){
        float arrow=-q.y-abs(q.x)*.71;
        if(abs(q.x)>1.49)a=vec3(1.,.139,.004);
        if(abs(q.x)<.83 && arrow>.65 && arrow<4. && mod(arrow-.65,1.42)<.29)
          a=mix(a,vec3(1.,.94,.76),smoothstep(.15,.43,grain));
      }
      a*=(.53+.93*grain)*(.16+.84*joint)*(.17+.83*smoothstep(.011,.016,nail));
      facing=max(.0,dot(bump(n,.003*grain+.003*joint),sun));
    }
  }
  if(id==8.)facing=.71;
  if(id==13.){
    float fold=sin(uv.y*112.+2.*sin(uv.x*21.))*.5+sin(uv.y*256.-uv.x*3.)*.25;
    a*=.79+.16*fold+.12*texture(uStone,uv*vec2(.52,1.8)).r;
  }
  vec3 warm=vec3(1.56,1.25,.78);
  rgb=a*(vec3(.195,.265,.368)*skyLight+warm*facing*daylight);
  #ifdef SURFACE_HDR
  rgb*=1.32;
  #endif
  if(id==16. || id==17.){
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    vec3 h=normalize(eye+sun);
    if(id==16.){
      // Anodized metal picks up sky, dark tree line and warm soil reflections.
      vec3 ref=reflect(-eye,n);
      vec3 chrome=mix(vec3(.19,.109,.056),vec3(.036,.052,.044),smoothstep(-.47,.05,ref.y));
      chrome=mix(chrome,vec3(.54,.67,.91),smoothstep(.24,.51,ref.y));
      float coat=.055+max(a.r,max(a.g,a.b))*.31;
      rgb+=chrome*(coat+rim*.27)*mix(vec3(1.),normalize(a+.001),.53)*(.56+.44*daylight);
      rgb+=warm*pow(max(0.,dot(h,n)),95.)*(.055+.81*daylight);
    }else{
      float fabric=texture(uBark,uv*vec2(.65,.39)).r;
      float weave=texture(uGrain,uv*vec2(.36,.49)).g;
      rgb*=.42+fabric*.87+weave*.57;
      rgb+=vec3(.41,.5,.61)*(.10*rim+.008*max(n.y,0.));
      rgb+=warm*pow(max(0.,dot(h,n)),9.)*daylight*.018;
    }
    return true;
  }
  float fog=1.-exp(-dist*.011);
  rgb=mix(rgb,vec3(.235,.377,.49),fog*fog);
  // Integrate light through the canopy along the camera ray.
  vec2 start=lightUV(cameraPosition);
  vec2 ray=(st-start)*min(1.,24./dist);
  float beams=0.;
  #ifdef SURFACE_HDR
  const int samples=12;
  #else
  const int samples=5;
  #endif
  for(int j=0;j<samples;j++){
    beams+=lightAt(start+ray*((float(j)+.5)/float(samples)));
  }
  float light=beams/float(samples);
  float glow=(.024+.31*scatter)*light+.006*scatter;
  rgb+=vec3(1.,.81,.49)*(glow/(1.0+10.0*glow))*smoothstep(.0,22.,dist);
  return true;
}`,
    },
  }
}
