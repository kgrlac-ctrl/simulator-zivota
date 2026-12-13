// Independent definition. Igi retains his model, voice and playback code.
window.DALIJA = {
  id:'dalija',
  name:'Dalija',
  model:'assets/dalija/dalija-3d.glb',
  createPose:createDalijaPose,
  voice:'assets/dalija/glas/',
  scale:.958,
  hitWidth:.84,
  createVoice:createDalijaVoice
};

async function createDalijaVoice(definition,audio,caption){
  const lines=await fetch(definition.voice+'replike.json').then(response=>{
    if(!response.ok)throw Error('Nedostaju Dalijine replike.');
    return response.json();
  });
  const player=new Audio();
  let panner,remaining=5+Math.random()*5,playing=-1,kind='',lastIdle=-1,lastReaction=-1,order=[],pendingReaction=false;
  const delay=()=>10+Math.random()*13;
  const isPlaying=()=>!player.paused&&!player.ended;
  function place(position){
    panner?.setPosition(position.x,position.y+1.46,position.z);
  }
  function speak(group,index,position){
    if(!panner){
      panner=audio.connectMedia(player,{x:position.x,y:position.y+1.46,z:position.z},1.53);
    }
    player.pause();
    place(position);
    kind=group;playing=index;
    player.src=definition.voice+group+'-'+index+'.mp3';
    caption(definition.name,lines[group][index]);
    player.play().catch(()=>{});
    remaining=delay();
  }
  function idle(position,afterLine=false){
    if(isPlaying()&&(afterLine||kind==='reactions'))return;
    if(!order.length){
      order=lines.idle.map((_,i)=>i);
      for(let i=order.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
      }
      if(order.at(-1)===lastIdle&&order.length>1){
        [order[0],order[order.length-1]]=[order.at(-1),order[0]];
      }
    }
    lastIdle=order.pop();
    speak('idle',lastIdle,position);
  }
  function react(position,afterLine=false){
    if(isPlaying()&&(afterLine||kind==='reactions')){pendingReaction=true;return}
    pendingReaction=false;
    const count=lines.reactions.length;
    let next=Math.floor(Math.random()*(count-(lastReaction>=0&&count>1?1:0)));
    if(lastReaction>=0&&count>1&&next>=lastReaction)next++;
    lastReaction=next;
    speak('reactions',next,position);
  }
  return {
    idle,react,
    update(dt,position,nearby,continuous=false){
      remaining-=dt;
      if(isPlaying()){place(position);return}
      if(pendingReaction)react(position);
      else if(continuous||remaining<=0&&nearby)idle(position);
    },
    stop(){player.pause();playing=-1;kind='';pendingReaction=false;remaining=delay()},
    status(){return {line:playing,kind,playing:isPlaying()}}
  };
}

// Photoreal Avatar Lab, prilagodba za PlayCanvas. Mreža je u metrima,
// koordinate materijala u milimetrima mirovanja, kao u izvornom modelu.
const dalijaVertex=`
attribute vec3 vertex_position,vertex_normal;
attribute vec2 vertex_texCoord0;
uniform mat4 matrix_model,matrix_viewProjection;
uniform float time,walking,cycle;
varying vec3 pos,nrm,world;
varying vec2 coord;
void main(){
 mat4 object=matrix_model*getSkinMatrix(vertex_boneIndices,vertex_boneWeights);
 vec4 v=object*vec4(vertex_position,1.);
 pos=vertex_position*1000.;
 #ifdef HAIR
 float tip=1.-smoothstep(1270.,1540.,pos.y);
 v.x+=tip*(.0019*sin(time*1.72+pos.z*.008)+walking*.006*sin(cycle-1.6+pos.z*.012));
 v.z+=tip*(.0009*cos(time*1.8)+walking*.0034*cos(2.*cycle-1.1+pos.x*.015));
 #endif
 nrm=normalize(mat3(object)*vertex_normal);world=v.xyz;coord=vertex_texCoord0;
 gl_Position=matrix_viewProjection*v;
}`;

function dalijaMaterials(actor){
  const device=pc.Application.getApplication().graphicsDevice;
  const meshes=actor.findComponents('render').flatMap(c=>c.meshInstances);
  const texture=k=>meshes.find(m=>m.material.name===k).material.diffuseMap;
  const maps={face:texture('skin'),waist:texture('eye'),back:texture('mouth'),cloth:texture('gold'),locks:texture('hair')};
  const skin=device.supportsBoneTextures?pc.shaderChunks.skinTexVS:'#define BONE_LIMIT 16\n'+pc.shaderChunks.skinConstVS;
  const attrs={vertex_position:pc.SEMANTIC_POSITION,vertex_normal:pc.SEMANTIC_NORMAL,
    vertex_texCoord0:pc.SEMANTIC_TEXCOORD0,vertex_boneIndices:pc.SEMANTIC_BLENDINDICES,vertex_boneWeights:pc.SEMANTIC_BLENDWEIGHT};
  const timed=[];
  for(const instance of meshes){
    const type=instance.material.name,mat=new pc.Material();
    mat.name='Dalija/'+type;
    mat.cull=type==='skin'?pc.CULLFACE_BACK:pc.CULLFACE_NONE;
    const body=['eye','skin','mouth'].includes(type);
    const prefix='#define '+type.toUpperCase()+' 1\n'+(body?'#define DALIJA_BODY\n':'');
    mat.shader=pc.createShaderFromCode(device,prefix+skin+dalijaVertex,prefix+dalijaFragment,'Dalija3D-'+type,attrs);
    if(body){
      for(const key of ['face','waist','back','cloth'])mat.setParameter(key,maps[key]);
      timed.push(mat);
    }
    if(type==='hair'){mat.setParameter('locks',maps.locks);timed.push(mat)}
    mat.update();
    instance.material=mat;
  }
  return (time,walk,cycle)=>{
    for(const m of timed){
      m.setParameter('time',time);
      if(m.name==='Dalija/hair'){m.setParameter('walking',walk);m.setParameter('cycle',cycle)}
    }
  };
}

function createDalijaPose(actor,scale){
  // Keep the resident's gameplay scale for existing collisions. The new
  // model is already at its intended height in metres.
  actor.setLocalScale(1,1,1);
  const tickMaterial=dalijaMaterials(actor);
  const skin=actor.findComponents('render')[0].meshInstances[0].skinInstance.skin;
  const bones=skin.boneNames.map(name=>actor.findByName(name));
  const V=(x=0,y=0,z=0)=>new pc.Vec3(x,y,z),Q=()=>new pc.Quat();
  const J=skin.inverseBindPose.map(m=>m.getTranslation().mulScalar(-1));
  const tau=Math.PI*2,deg=180/Math.PI;
  const rot=(i,x,y,z)=>bones[i].setLocalEulerAngles(x*deg,y*deg,z*deg);
  const feet=[4,10].map((j,i)=>{
    const thigh=V().sub2(J[j+1],J[j]),shin=V().sub2(J[j+2],J[j+1]);
    return {j,side:i?-1:1,hip:V(),ankle:V(),dir:V(),forward:V(),knee:V(),aim:V(),
      upper:Q(),lower:Q(),sole:Q(),q:Q(),len1:thigh.length(),len2:shin.length(),thigh:thigh.normalize(),shin:shin.normalize()};
  });
  const hip=V(),bindHips=J[0],pivot=actor.parent;
  // Convert the former head's bind space to the new head joint. All hit
  // volumes and combat rules are still owned by the original boss code.
  const mouth=V(0,1.523,.133),oldMouth=V(-.004,1.567,.079);
  const basis=new pc.Mat4().setTRS(mouth.sub(J[3]).sub(oldMouth.mulScalar(scale)),Q(),V(scale,scale,scale));
  const result=new pc.Mat4();
  let time=0,phase=0,walk=0,turn=0;
  function animate(dt,{walking=false,speed=.9,lookYaw=0,reaction=0,reactionKind='',reactionSide=1}={}){
    dt=Math.min(.1,Math.max(0,dt));
    time+=dt;
    const ease=1-Math.exp(-dt*10);
    walk+=((walking?1:0)-walk)*ease;
    turn+=(Math.max(-53,Math.min(53,lookYaw))/deg-turn)*ease;
    phase=(phase+dt*walk*speed/1.11)%1;
    const a=phase*tau,c=Math.cos(a),s=Math.sin(a),breathe=Math.sin(time*1.78),rest=1-walk;
    const punch=reactionKind==='udarac',recoil=reaction**(punch?2:3),glare=punch?0:(1-recoil)*reaction;
    tickMaterial(time,walk,a);
    hip.set(.027*s*walk+rest*.009*Math.sin(time*.96),(-.029-.019*Math.cos(a*2))*walk-.0025+rest*.0016*breathe,0);
    rot(0,.01*rest*breathe,-.094*walk*c,-.044*walk*s+.012*rest*Math.sin(time*.96));
    const pelvis=bones[0].getLocalRotation();
    for(const f of feet){
      const {j,side,ankle,sole,len1,len2}=f;
      const t=(phase+(side===1?0:.5))%1;
      const stride=t<.5?.25-t:-.25*Math.cos(tau*(t-.5));
      const lift=t<.5?0:Math.sin(tau*(t-.5))**1.45*.052;
      const pitch=walk*(t<.5?-.155*Math.max(0,1-t*10)+.205*Math.max(0,(t-.405)/.095):
        .205*Math.cos(tau*(t-.5))+.16*Math.sin(tau*(t-.5))**2+.10*(t-.5));
      sole.setFromEulerAngles(pitch*deg,side*(.04+rest*.065)*deg,0);
      ankle.copy(J[j+2]);
      ankle.x-=side*walk*.04;ankle.z+=stride*1.11*walk;
      ankle.y=.073+lift*walk+Math.max(0,pitch*.146,-pitch*.049);
      pelvis.transformVector(f.hip.sub2(J[j],bindHips),f.hip).add(bindHips);
      hip.y=Math.min(hip.y,ankle.y+Math.sqrt(Math.max(0,(len1+len2-.0016)**2-
        (f.hip.x+hip.x-ankle.x)**2-(f.hip.z-ankle.z)**2))-f.hip.y);
    }
    for(const f of feet){
      const {j,side,ankle,dir,knee,len1,len2,forward,upper,lower,q}=f;
      f.hip.add(hip);dir.sub2(ankle,f.hip);
      const length=dir.length(),along=(len1*len1-len2*len2+length*length)/(2*length);
      dir.normalize();
      forward.set(.085*side,0,1);
      forward.addScaled(dir,-forward.dot(dir)).normalize();
      knee.copy(f.hip).addScaled(dir,along).addScaled(forward,Math.sqrt(Math.max(0,len1*len1-along*along)));
      upper.setFromDirections(f.thigh,f.aim.sub2(knee,f.hip).normalize());
      lower.setFromDirections(f.shin,f.aim.sub2(ankle,knee).normalize());
      bones[j].setLocalRotation(q.copy(pelvis).invert().mul(upper));
      bones[j+1].setLocalRotation(q.copy(upper).invert().mul(lower));
      bones[j+2].setLocalRotation(q.copy(lower).invert().mul(f.sole));
      rot(j+3,.266*side*walk*Math.cos(a-.22)+rest*.024*Math.sin(time*1.56+(side<0?1:0)),0,side*(.019+.013*breathe+.037*walk));
      rot(j+4,-walk*(.091-.052*side*c)-.026,0,0);
      rot(j+5,.018-.04*side*walk*s,0,-side*.065);
    }
    bones[0].setLocalPosition(hip.add(bindHips));
    rot(1,.033*walk+.008*breathe,.098*c*walk,.029*s*walk);
    rot(2,-.028*walk-.015*breathe+((punch?-13:-6)*recoil+8*glare)/deg,
      .102*c*walk+.021*Math.sin(time*.88)+turn*.13+reactionSide*7*recoil/deg,
      .036*s*walk-.012*Math.sin(time*.96)*rest-reactionSide*5*recoil/deg);
    rot(3,-.011*walk+.022*Math.sin(time*1.4)+(-(punch?16:9)*recoil+12*glare)/deg,
      -.099*c*walk+.043*Math.sin(time*.67)+turn*.86+reactionSide*(punch?29:23)*recoil/deg,
      -.024*s*walk+.024*Math.cos(time*.85)-reactionSide*(punch?13:7)*recoil/deg);
    pivot.setLocalPosition(reactionSide*.02*recoil,0,(punch?-.095:-.035)*recoil);
  }
  animate(0);
  return {animate,headMatrix:()=>result.mul2(bones[3].getWorldTransform(),basis)};
}

const dalijaFragment=`
uniform vec3 view_position;
uniform sampler2D face,waist,back,locks,cloth;
uniform float time;
varying vec3 pos,nrm,world;
varying vec2 coord;
float sat(float v){return clamp(v,0.,1.);}
float sq(float t){return t*t;}
float g(float t){return exp(-t*t);}
float noise3(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float rect(vec2 uv,float fade){return smoothstep(0.,fade,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));}
vec3 sampleAt(sampler2D tex,vec2 uv){return texture2D(tex,clamp(uv,vec2(.002),vec2(.998))).rgb;}
float line(float d,float w){return 1.-smoothstep(w-.65,w+.65,abs(d));}
void main(){
 vec3 n=normalize(nrm),view=normalize(view_position-world);
 vec3 key=normalize(vec3(-.57,.79,.69)),fill=normalize(vec3(.64,.42,.26));
 float nl=dot(n,key),nv=max(0.,dot(n,view));
 float shine=.032,rough=38.,occlusion=1.,wrap=0.;
 float x=abs(pos.x),y=pos.y,z=pos.z;
 float grain=noise3(floor(pos*2.7))-.5;
 vec3 albedo=vec3(.76,.49,.35);
 #ifdef DALIJA_BODY
 float arm=coord.x;
 occlusion=coord.y;
 #ifndef SKIN
 arm=0.;occlusion=1.;
 #endif
 float torso=1.-smoothstep(.15,.55,arm);
 float clavicle=1390.+.19*x+6.*sin(x*.047);
 albedo+=vec3(.037,.029,.022)*g((y-clavicle)/6.)*smoothstep(15.,43.,z)*g((x-65.)/63.);
 albedo-=vec3(.022,.018,.014)*g((y-clavicle-9.)/6.)*smoothstep(15.,43.,z)*g((x-65.)/63.);
 albedo+=vec3(.026,.015,.008)*sin(.006*y)+grain*.019;
 albedo-=vec3(.008,.04,.034)*(g((y-482.)/53.)+g((y-67.)/54.)+.6*g((y-1106.)/46.)*arm);
 albedo+=vec3(.022,.017,.025)*smoothstep(1410.,1510.,y);
 float sx=pos.x;
 // Dalija. Project in bind space, compensating for camera roll, yaw and
 // perspective on the chin. Feather before the hair and under the jaw.
 float chin=smoothstep(0.,75.,1586.-y);
 float u=612.+sx*3.86+.58*(z-116.)-chin*35.+.076*(y-1586.);
 float v=528.+(1586.-y)*4.07+.348*sx+6.*g((y-1551.)/14.)*g(x/18.);
 float temple=smoothstep(766.,796.,u);
 float edge=mix(453.,303.,smoothstep(285.,572.,v));
 float fmask=smoothstep(74.,101.,z)*(1.-smoothstep(56.,71.,x));
 fmask*=smoothstep(217.,279.,v)*(1.-smoothstep(903.,979.,v+.043*x*x));
 float eyeZone=g((x-31.)/17.)*g((y-1586.)/7.);
 float blink=1.-smoothstep(.013,.109,abs(mod(time+1.4,4.76)-2.38));
 float ex=(x-31.6)/15.4,ey=(v-528.-.348*sx)/3.96;
 float lid=4.8-3.1*ex*ex;
 float edgeY=mix(-6.7+6.*ex*ex,lid,blink);
 float mask=(1.-smoothstep(.83,1.1,abs(ex)))*smoothstep(-10.,-5.,ey)*(1.-smoothstep(edgeY-.1,edgeY+1.5,ey));
 vec2 uv=vec2(u,v)/vec2(1122.,1402.);
 vec3 fc=sampleAt(face,uv);
 // The far temple in the portrait is partly behind a lock.
 vec2 opposite=vec2(u-7.72*sx,v-.696*sx);
 fc=mix(fc,sampleAt(face,opposite/vec2(1122.,1402.)),temple*(1.-smoothstep(557.,640.,v)));
 float farEdge=1.-smoothstep(720.,769.,u);
 fmask*=mix(smoothstep(edge,edge+49.,min(u,opposite.x)),
            smoothstep(324.,386.,u)*farEdge,smoothstep(556.,637.,v));
 fmask*=1.-smoothstep(705.,750.,u)*smoothstep(764.,821.,v);
 vec3 eyelid=sampleAt(face,uv-vec2(0.,(ey+13.-ex*ex)*.00285));
 fc=mix(fc,eyelid*.955,mask*smoothstep(0.,.44,blink));
 fc*=1.-.60*blink*g((ey-edgeY)/1.25)*(1.-smoothstep(.78,1.08,abs(ex)));
 albedo+=vec3(.024,.024,.044)*smoothstep(1360.,1490.,y);
 albedo=mix(albedo,fc*vec3(1.02,1.014,.983),fmask);
 wrap=max(fmask*.76,.32*smoothstep(1360.,1470.,y));
 occlusion=mix(occlusion,1.,.51*smoothstep(1360.,1460.,y));
 shine=mix(.034,.009,fmask)+.019*eyeZone;
 vec2 belly=vec2((sx*1.45+171.)/337.,(163.-(y-1025.)*1.22)/274.);
 float af=rect(belly,.17)*torso*smoothstep(40.,87.,z);
 vec3 bc=sampleAt(waist,belly);
 albedo=mix(albedo,bc*vec3(1.04,1.08,1.08)+.034,af*(.47+.45*g(x/18.)*g((y-1025.)/18.)));
 vec2 rear=vec2(.53-sx/263.,(1368.-y)/453.);
 float bf=rect(rear,.16)*torso*(1.-smoothstep(-70.,-30.,z))*(1.-smoothstep(.48,.565,rear.y))*smoothstep(.11,.38,rear.x);
 vec3 backSkin=sampleAt(back,rear);
 albedo=mix(albedo,backSkin*vec3(1.23,1.26,1.22)+.04,bf*.56);
 occlusion*=1.-.040*g((y-1460.)/56.)*smoothstep(5.,87.,z);
 occlusion*=1.-.16*g((y-1390.)/92.)*g((x-91.)/37.);
 occlusion*=1.-.135*g((y-1240.)/60.)*g(x/18.)*smoothstep(90.,138.,z);
 occlusion*=1.-.23*g((y-814.)/62.)*g(x/45.);
 occlusion*=1.-.12*g((y-1367.)/91.)*g(x/58.)*(1.-smoothstep(-78.,-36.,z));
 // continuous tailored panels and piping in binding coordinates
 float topY=1191.+smoothstep(98.,148.,x)*15.+(1.-smoothstep(0.,77.,z))*6.;
 float t=sat((y-1183.)/135.);
 float inner=25.+80.*pow(t,.74);
 float outer=162.-52.*t*t;
 float panel=min(min(x-inner,outer-x),min(y-1180.+7.*g((x-85.)/40.),1320.-y));
 panel=min(panel,z-53.+.55*(x-90.)+19.*g((y-1260.)/42.));
 float strap=line(x-(108.-.39*(y-1315.)),4.4)*smoothstep(1302.,1311.,y)*smoothstep(-20.,12.,z)*(1.-smoothstep(1440.,1450.,y));
 float backStrap=line(x-(138.-.339*(y-1198.)),3.7)*smoothstep(1192.,1200.,y)*(1.-smoothstep(-6.,24.,z))*(1.-smoothstep(1415.,1430.,y));
 float top=max(max(strap,backStrap),max(smoothstep(-.8,.8,panel),line(y-topY,mix(4.7,2.4,smoothstep(28.,95.,z)))));
 top=max(top,smoothstep(1180.,1185.,y)*(1.-smoothstep(1196.,1201.,y))*smoothstep(25.,40.,x)*smoothstep(38.,80.,z));
 float rearPart=1.-smoothstep(-45.,58.,z);
 float hipline=mix(864.+.96*max(0.,x-44.),956.+.38*max(0.,x-39.),rearPart);
 float bottomEdge=mix(861.+.0022*x*x,958.+.001*x*x,rearPart);
 float width=mix(19.+max(0.,y-799.)*.44,10.+.36*max(0.,y-860.),rearPart);
 width*=.24+.76*smoothstep(784.,813.,y);
 float lower=min(bottomEdge-y,min(width-x,y-775.));
 float bottom=max(line(y-hipline,mix(2.6,4.2,rearPart))*smoothstep(32.,43.,x),smoothstep(-.75,.75,lower));
 float suit=max(top,bottom)*torso;
 vec3 fabric=sampleAt(cloth,fract(vec2(x*.011,y*.008)));
 vec3 red=vec3(.64,.079,.049)*(.82+.49*fabric.r+grain*.08+.032*sin(x*1.2+y*.36));
 red+=vec3(.068,.022,.018)*max(line(panel-2.,1.1),line(lower-2.,1.1));
 albedo=mix(albedo,red,suit);
 shine=mix(shine,.042,suit);
 occlusion*=1.-.11*torso*max(line(panel+1.,2.)*smoothstep(1160.,1188.,y),line(hipline-y,5.)*smoothstep(45.,60.,x));
 #elif defined(HAIR)
 float lockIndex=floor(coord.y);
 float t=fract(coord.y);
 bool scalp=lockIndex==20.,fibre=lockIndex==21.;
 float ribbon=coord.x+.006*sin(17.*t+lockIndex);
 vec2 uv=vec2(clamp(ribbon,.003,.997),.04+t*.92);
 vec3 tex=sampleAt(locks,uv);
 float strandCoord=ribbon*460.;
 float spacing=clamp(1.-fwidth(strandCoord)*.48,0.,1.);
 float twist=sin(ribbon*31.+t*3.);
 float strands=.031*sin(strandCoord+2.*twist);
 strands+=.024*sin(strandCoord*1.52-t*3.+twist);
 strands+=.021*cos(strandCoord*.39+1.6*twist);
 float seed=fract(lockIndex*.413);
 float darkRoot=smoothstep(1608.,1677.,y);
 albedo=(tex*vec3(1.09,1.15,1.16)+strands*spacing+vec3(.034,.025,.014))*mix(.88,1.15,seed);
 albedo=mix(albedo,albedo*vec3(.62,.60,.59)+vec3(.020,.014,.010),darkRoot*.88);
 if(scalp){
   // A narrow band of partial coverage joins the photographed skin to
   // the opaque roots. Noise is in bind space and follows the head.
   float edgeBreakup=.028*sin(coord.x*455.)+.017*sin(coord.x*1396.);
   float coverage=smoothstep(.061,.191,t+edgeBreakup);
   if(coverage<noise3(floor(pos*5.)))discard;
   albedo=mix(albedo,vec3(.205,.143,.098),.46);
   albedo=mix(vec3(.39,.265,.198),albedo,smoothstep(.03,.92,coverage));
 }
 if(fibre)albedo=mix(albedo,vec3(.35,.25,.16),.43);
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 flow=dx*dFdy(coord.x)-dy*dFdx(coord.x);
 vec3 hairAxis=flow/max(length(flow),1.e-7);
 float tangentLight=dot(hairAxis,normalize(view+key));
 float sheen=pow(max(0.,1.-tangentLight*tangentLight),15.);
 albedo+=vec3(.083,.064,.043)*sheen*max(0.,nl)*(.6+.4*seed);
 occlusion=mix(.76,1.,smoothstep(.0,.56,nv))*(.94+.06*t);
 rough=21.;shine=.016;
 #elif defined(GOLD)
 vec3 r=reflect(-view,n);
 float h=.18+.49*smoothstep(-.14,.09,r.y)+.23*smoothstep(.15,.7,-r.y);
 h+=.5*smoothstep(.7,.82,dot(r,normalize(vec3(1.,.6,.2))))+.52*smoothstep(.82,.93,dot(r,key));
 gl_FragColor=vec4(vec3(1.,.73,.27)*h+vec3(.75,.72,.56)*pow(max(0.,dot(r,key)),38.),1.);return;
 #elif defined(WELT)
 albedo=vec3(.38,.064,.029);
 #endif
 float light=.664+.313*max(0.,nl)+.167*max(0.,dot(n,fill))+.078*n.y+.055*max(0.,-n.z);
 float rim=pow(1.-nv,3.)*max(0.,dot(n,normalize(vec3(.45,.55,-.77))));
 vec3 col=albedo*mix(light,1.,wrap)*occlusion+rim*vec3(.23,.2,.17);
 col+=shine*pow(max(0.,dot(n,normalize(view+key))),rough);
 col+=.009*max(0.,n.y);
 col*=.78+.22*smoothstep(0.,.063,world.y);
 gl_FragColor=vec4(col,1.);
}`;
