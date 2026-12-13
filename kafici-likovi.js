/* Two outdoor pedestrians using the same skinned photo-projection approach as Dalija. */
const cafePersonVertex = `
attribute vec3 vertex_position, vertex_normal;
attribute vec2 vertex_texCoord0;
uniform mat4 matrix_model, matrix_viewProjection;
varying vec3 rest, normal, world;
varying vec2 coord;
void main(){
  mat4 pose=matrix_model*getSkinMatrix(vertex_boneIndices,vertex_boneWeights);
  vec4 point=pose*vec4(vertex_position,1.);
  rest=vertex_position;
  normal=normalize(mat3(pose)*vertex_normal);
  world=point.xyz;
  coord=vertex_texCoord0;
  gl_Position=matrix_viewProjection*point;
}`;

const cafePersonFragment = `
uniform sampler2D portrait;
uniform vec3 view_position;
varying vec3 rest, normal, world;
varying vec2 coord;
vec3 photo(vec2 uv,float tile){
  uv=clamp(uv,vec2(.002),vec2(.998));
  return texture2D(portrait,vec2((tile+uv.x)*.5,uv.y)).rgb;
}
float bump(float v){
  return exp(-v*v);
}
float band(float v,float width){
  return 1.-smoothstep(width*.50,width,abs(v));
}
float noise(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float linear(float a,float b,float v){
  return clamp((v-a)/(b-a),0.,1.);
}
float faceV(float y){
  float v=mix(.76,.70,linear(1.558,1.574,y));
  v=mix(v,.594,linear(1.574,1.599,y));
  v=mix(v,.547,linear(1.599,1.620,y));
  v=mix(v,.492,linear(1.620,1.633,y));
  v=mix(v,.450,linear(1.633,1.648,y));
  v=mix(v,.371,linear(1.648,1.689,y));
  v=mix(v,.254,linear(1.689,1.718,y));
  v=mix(v,.167,linear(1.718,1.747,y));
  v=mix(v,.091,linear(1.747,1.775,y));
  return mix(v,.048,linear(1.775,1.802,y));
}
void main(){
  float x=rest.x,y=rest.y,z=rest.z,ax=abs(x);
  vec3 n=normalize(normal),v=normalize(view_position-world);
  vec3 lightDir=normalize(vec3(-.44,.81,.48));
  float direct=max(0.,dot(n,lightDir));
  float light=.67+.31*direct+.09*max(0.,n.y)+.11*max(0.,dot(n,vec3(.67,.26,-.34)));
  float grain=noise(floor(rest*420.))-.5;
  float facing=smoothstep(.04,.137,z);
  float front=smoothstep(-.22,.58,n.z);
  float textureCloth=grain*.033+.012*sin(280.*y+112.*z)*sin(139.*x-95.*y);
  vec3 warm=vec3(.65,.404,.305);
  vec3 skin=warm+vec3(.033,.029,.019)*bump((y-1.10)/.22)+grain*.047;
  vec3 cloth=vec3(.107,.111,.117)+textureCloth;
  float wrap=0.,shiny=.019;
  float arm=smoothstep(.31,.72,coord.x);
  float neckLine=mix(1.552,1.488,smoothstep(-.045,.108,z))+.035*smoothstep(.031,.091,ax);
  float throat=(1.-smoothstep(.053,.102,ax))*smoothstep(neckLine-.003,neckLine+.004,y);
  float torso=smoothstep(.89,.99,y)*(1.-throat)*(1.-smoothstep(1.533,1.558,y));
  float pants=(1.-smoothstep(.963,1.027,y))*(1.-smoothstep(.14,.41,coord.x));
  #ifdef MATIJA
    float cuff=smoothstep(.976,1.002,y);
    float jacket=mix(torso,cuff*(1.-smoothstep(1.528,1.55,y)),arm);
    vec2 garment=vec2(.495+x*.96,.215+(1.46-y)*.77);
    vec3 fabric=photo(garment,1.);
    float isDark=1.-smoothstep(.26,.39,dot(fabric,vec3(.3,.55,.15)));
    float photographed=front*isDark*(1.-smoothstep(1.414,1.475,y))*smoothstep(.32,.43,garment.x+abs(x)*.19);
    cloth=mix(cloth,fabric*.84+.020,photographed*.70);
    float hem=band(y-1.002,.021)*torso, wrist=band(y-.999,.027)*arm;
    cloth*=1.-.19*max(hem,wrist);
    float zip=band(x+.002*sin(y*13.),.0024)*facing*smoothstep(1.00,1.034,y)*(1.-smoothstep(1.435,1.457,y));
    cloth+=vec3(.35,.34,.31)*zip*(.72+.28*sin(y*1140.));
    float pocket=band(y-(1.143+.51*(ax-.076)),.003)*smoothstep(.059,.071,ax)*(1.-smoothstep(.155,.172,ax));
    cloth*=1.-.27*pocket*facing;
    float hood=smoothstep(1.38,1.515,y)*(1.-smoothstep(.012,.050,z))*(1.-smoothstep(.067,.118,ax));
    jacket=max(jacket,hood);
    vec3 color=mix(skin,cloth,max(jacket,pants));
  #else
    float sleeveEdge=1.352+.14*(ax-.24)-.05*z;
    float sleeve=smoothstep(sleeveEdge-.005,sleeveEdge+.005,y);
    float shirt=mix(torso,sleeve,arm);
    vec2 garment=vec2(.466+x*.98,.937+(1.014-y)*.94);
    vec3 fabric=photo(garment,1.);
    float isDark=1.-smoothstep(.175,.31,max(fabric.r,max(fabric.g,fabric.b)));
    cloth=mix(cloth,fabric*.77+.015,front*isDark*.72);
    float hem=band(y-sleeveEdge,.009)*arm;
    cloth*=1.-hem*.18;
    vec3 denim=vec3(.117,.126,.145)+textureCloth*.72;
    float leg=sign(x)*mix(.111,.096,bump((y-.53)/.22));
    denim+=vec3(.021,.021,.029)*bump((x-leg)/.066)*front;
    denim*=1.-.2*band(abs(x-leg)-.071,.003);
    vec3 color=mix(skin,mix(denim,cloth,shirt),max(pants,shirt));

    // The full tattoo wraps around the arm from the photographic source.
    float turn=atan(z-.018,-x-mix(.31,.259,smoothstep(1.04,1.39,y)));
    float tattooV=mix(.995,.615,linear(.995,1.375,y));
    float center=.19+.056*(1.-smoothstep(.62,.79,tattooV))+.096*smoothstep(.81,1.,tattooV);
    float tattooU=center+.036*sin(turn+.68)+.010*sin(turn*2.+1.4);
    vec3 ink=photo(vec2(tattooU,tattooV),1.);
    float tattoo=arm*step(x,0.)*(1.-shirt)*smoothstep(.972,1.024,y)*smoothstep(.60,.664,tattooV);
    ink=ink*vec3(1.11,.96,.96)+.018;
    color=mix(color,ink,tattoo*.94);
  #endif

  // Soft registration around the sides keeps the portrait on the actual
  // skull and its eye, cheek and nose volumes, with independent side tones.
  if(y>1.536&&coord.x<.19){
    float angle=atan(x,z-.048);
    float cheek=smoothstep(1.579,1.632,y);
    float faceY=faceV(y);
    #ifdef MATIJA
      float faceX=.503+x*3.34;
      faceY+=.012*bump((y-1.642)/.018)+.007*bump((y-1.688)/.014);
      float sideLine=mix(1.744,1.668,smoothstep(.65,1.50,abs(angle)))-.043*smoothstep(1.6,3.0,abs(angle));
      float sideHair=smoothstep(sideLine-.011,sideLine+.008,y);
      float beard=(1.-smoothstep(1.587,1.65,y))*smoothstep(1.551,1.572,y)
                   *smoothstep(.025,.069,ax)*(1.-smoothstep(1.29,1.62,abs(angle)));
      vec3 whisker=photo(vec2(.63+.027*sin(y*107.),.659+.029*sin(angle*11.)),0.);
      vec3 hair=photo(vec2(.54+.085*cos(angle*3.2+y*38.),.075+.013*sin(x*149.)),0.);
      vec3 sideSkin=mix(vec3(.683,.441,.358)+grain*.035,whisker*.78,beard*.88);
    #else
      float faceX=.525+x*3.33+.21*(z-.116)*(1.-smoothstep(1.72,1.77,y))+.013*bump((y-1.646)/.043);
      faceY+=.15*x*cheek+.005*bump((y-1.688)/.018);
      float sideLine=mix(1.782,1.663,smoothstep(.73,1.65,abs(angle)))-.046*smoothstep(1.69,3.05,abs(angle));
      float sideHair=smoothstep(sideLine-.010,sideLine+.008,y);
      float beard=(1.-smoothstep(1.592,1.655,y))*smoothstep(1.550,1.569,y)
                   *smoothstep(.021,.064,ax)*(1.-smoothstep(1.39,1.74,abs(angle)));
      vec3 whisker=photo(vec2(.332+.033*sin(y*124.),.635+.030*sin(angle*9.)),0.);
      vec3 hair=photo(vec2(.343+.013*sin(angle*4.),.089+.007*sin(x*120.)),0.);
      hair=mix(hair*.75,vec3(.252,.205,.168),.64);
      vec3 sideSkin=mix(vec3(.674,.424,.328)+grain*.038,whisker*.82,beard*.86);
    #endif
    float sidePores=noise(floor(rest*750.))-.5;
    float ear=band(y-1.658,.031)*smoothstep(.069,.083,ax)*smoothstep(.013,.056,z);
    vec3 base=mix(sideSkin,hair*(.83+sidePores*.24),sideHair*(1.-ear));
    base=mix(base,vec3(.68,.419,.336)*(1.-.25*band(z-.042,.025)),ear*.83);
    float width=mix(.074,.236,smoothstep(.050,.148,faceY))*(1.-.30*smoothstep(.59,.75,faceY));
    float interior=1.-smoothstep(width-.039,width+.005,abs(faceX-.502));
    float fade=smoothstep(.045,.079,z)*(1.-smoothstep(1.01,1.48,abs(angle)));
    fade*=interior*(1.-smoothstep(.698,.771,faceY));
    vec3 directColor=photo(vec2(faceX,faceY),0.);
    float chroma=max(directColor.r,max(directColor.g,directColor.b))-min(directColor.r,min(directColor.g,directColor.b));
    float backdrop=smoothstep(.27,.46,dot(directColor,vec3(.31,.53,.16)))*(1.-smoothstep(.052,.13,chroma));
    float portraitEdge=max(smoothstep(.042,.065,ax),smoothstep(1.745,1.779,y));
    fade*=1.-max(portraitEdge,smoothstep(.51,.68,faceY))*backdrop;
    float joins=smoothstep(1.536,1.575,y);
    color=mix(color,mix(base,directColor,fade*.99),joins);
    wrap=fade*.67;
    shiny=mix(shiny,.007,fade);
  }

  if(coord.x<-2.5){
    color=mix(vec3(.122,.085,.064),vec3(.248,.171,.111),coord.y);
    shiny=.012;
  }else if(coord.x<-1.5){
    color=vec3(.113,.115,.120)+textureCloth;
    color+=.016*band(coord.y-.51,.05);
  }else if(coord.x<-.5){
    float t=coord.y;
    float sole=1.-smoothstep(.030,.042,y);
    vec3 rubber=vec3(.57,.56,.52)+grain*.050;
    vec3 upper=vec3(.089,.092,.096)+textureCloth;
    float center=mix(.108,.118,t);
    float eyelets=1.-smoothstep(.019,.032,abs(ax-center));
    float laces=band(fract((t-.05)*13.)-.5,.10)*eyelets*smoothstep(.22,.31,t)*(1.-smoothstep(.57,.72,t));
    upper+=vec3(.083)*laces*smoothstep(.28,.65,n.y);
    upper+=vec3(.023)*bump((t-.88)/.107);
    color=mix(upper,rubber,sole);
  }
  float specular=shiny*pow(max(0.,dot(n,normalize(v+lightDir))),27.);
  float rim=pow(1.-max(0.,dot(n,v)),3.)*.017*max(0.,n.y+.2);
  gl_FragColor=vec4(color*mix(light,1.,wrap)+specular+rim,1.);
}`;

function cafePersonMaterials(actor){
  const device=pc.Application.getApplication().graphicsDevice;
  const instance=actor.findComponents('render')[0].meshInstances[0];
  const portrait=instance.material.diffuseMap;
  const name=instance.material.name;
  const skin=device.supportsBoneTextures?pc.shaderChunks.skinTexVS:'#define BONE_LIMIT 16\n'+pc.shaderChunks.skinConstVS;
  const attributes={
    vertex_position:pc.SEMANTIC_POSITION,vertex_normal:pc.SEMANTIC_NORMAL,
    vertex_texCoord0:pc.SEMANTIC_TEXCOORD0,vertex_boneIndices:pc.SEMANTIC_BLENDINDICES,vertex_boneWeights:pc.SEMANTIC_BLENDWEIGHT
  };
  const material=new pc.Material();
  material.name=name;
  material.shader=pc.createShaderFromCode(device,skin+cafePersonVertex,
    (name==='Matija'?'#define MATIJA\n':'')+cafePersonFragment,'Kafici-'+name,attributes);
  material.setParameter('portrait',portrait);
  material.update();
  instance.material=material;
}

function createCafePersonPose(actor){
  cafePersonMaterials(actor);
  const skin=actor.findComponents('render')[0].meshInstances[0].skinInstance.skin;
  const bones=skin.boneNames.map(name=>actor.findByName(name));
  const bind=skin.inverseBindPose.map(matrix=>matrix.getTranslation().mulScalar(-1));
  const rad=180/Math.PI,cycle=2*Math.PI;
  const V=()=>new pc.Vec3(),Q=()=>new pc.Quat();
  const hipBase=bind[0],hip=V();
  const legs=[4,10].map((joint,index)=>{
    const femur=V().sub2(bind[joint+1],bind[joint]),tibia=V().sub2(bind[joint+2],bind[joint+1]);
    return {joint,side:index?-1:1,upperLength:femur.length(),lowerLength:tibia.length(),
      femur:femur.normalize(),tibia:tibia.normalize(),origin:V(),ankle:V(),direction:V(),knee:V(),forward:V(),tmp:V(),
      upper:Q(),lower:Q(),foot:Q(),local:Q()};
  });
  const rotate=(index,x,y,z)=>bones[index].setLocalEulerAngles(x*rad,y*rad,z*rad);
  let time=0,phase=0,gait=0,headYaw=0;
  function animate(dt,{walking=false,speed=1,lookYaw=0}={}){
    time+=dt;
    const blend=1-Math.exp(-dt*9);
    gait+=((walking?1:0)-gait)*blend;
    headYaw+=(lookYaw/rad-headYaw)*blend;
    phase=(phase+dt*speed*gait/1.16)%1;
    const angle=phase*cycle,c=Math.cos(angle),s=Math.sin(angle),breath=Math.sin(time*1.68);
    const rest=1-gait;
    hip.set(.019*s*gait+.003*Math.sin(time*.67)*rest,(-.021-.012*Math.cos(angle*2))*gait-.004+.0018*breath*rest,0);
    rotate(0,.012*breath*rest,-.066*gait*c,-.031*gait*s);
    const pelvis=bones[0].getLocalRotation();
    for(const leg of legs){
      const {joint,side,ankle,foot,origin,upperLength,lowerLength}=leg;
      const t=(phase+(side===1?0:.5))%1;
      const stride=t<.5?.25-t:-.25*Math.cos(cycle*(t-.5));
      const lift=t<.5?0:Math.sin(cycle*(t-.5))**1.5*.062;
      const pitch=gait*(t<.5?-.14*Math.max(0,1-t*10)+.17*Math.max(0,(t-.41)/.09):
        .17*Math.cos(cycle*(t-.5))+.14*Math.sin(cycle*(t-.5))**2);
      foot.setFromEulerAngles(pitch*rad,side*(3.6+rest*.8),0);
      ankle.copy(bind[joint+2]);
      ankle.x-=side*gait*.024;
      ankle.z+=stride*1.16*gait;
      ankle.y+=lift*gait+Math.max(0,pitch*.146,-pitch*.053);
      pelvis.transformVector(origin.sub2(bind[joint],hipBase),origin).add(hipBase);
      hip.y=Math.min(hip.y,ankle.y+Math.sqrt(Math.max(0,(upperLength+lowerLength-.002)**2-
        (origin.x+hip.x-ankle.x)**2-(origin.z-ankle.z)**2))-origin.y);
    }
    for(const leg of legs){
      const {joint,side,ankle,origin,direction,forward,knee,tmp,upper,lower,local,foot,upperLength,lowerLength}=leg;
      origin.add(hip);
      direction.sub2(ankle,origin);
      const length=direction.length();
      const along=(upperLength**2-lowerLength**2+length**2)/(2*length);
      direction.normalize();
      forward.set(.08*side,0,1).addScaled(direction,-(.08*side*direction.x+direction.z)).normalize();
      knee.copy(origin).addScaled(direction,along).addScaled(forward,Math.sqrt(Math.max(0,upperLength**2-along**2)));
      upper.setFromDirections(leg.femur,tmp.sub2(knee,origin).normalize());
      lower.setFromDirections(leg.tibia,tmp.sub2(ankle,knee).normalize());
      bones[joint].setLocalRotation(local.copy(pelvis).invert().mul(upper));
      bones[joint+1].setLocalRotation(local.copy(upper).invert().mul(lower));
      bones[joint+2].setLocalRotation(local.copy(lower).invert().mul(foot));
      rotate(joint+3,.227*side*gait*Math.cos(angle-.21)+.018*rest*Math.sin(time*1.26+side),0,side*(.015+.025*gait));
      rotate(joint+4,-.038-gait*(.081-.045*side*c),.012*side,0);
      rotate(joint+5,.010-.035*side*gait*s,0,-.045*side);
    }
    bones[0].setLocalPosition(hip.add(hipBase));
    rotate(1,.019*gait+.006*breath,.065*gait*c,.019*gait*s);
    rotate(2,-.019*gait-.012*breath,.091*gait*c+.14*headYaw,.021*gait*s);
    rotate(3,.010*Math.sin(time*.76)-.008*gait,-.072*gait*c+.86*headYaw,.016*Math.sin(time*.81)-.016*gait*s);
  }
  animate(0);
  return {animate};
}

const cafeOutdoorIds=new Set([
  'terasa-millennium','terasa-lap','natkriveni-prolaz','meduprostor','prilaz',
  'terasa-mcdonalds','pred-supersportom'
]);

function createOutdoorNavigation(world){
  const areas=world.rooms.filter(room=>cafeOutdoorIds.has(room.id));
  const areaAt=(x,z)=>areas.find(({rect:[left,near,right,far]})=>x>=left&&x<=right&&z>=near&&z<=far);
  const obstacles=world.solids.filter(box=>box.hi>.08&&box.lo<1.88);
  const radius=.266,spacing=.28;
  const left=Math.min(...areas.map(({rect})=>rect[0]));
  const near=Math.min(...areas.map(({rect})=>rect[1]));
  const width=1+Math.ceil((Math.max(...areas.map(({rect})=>rect[2]))-left)/spacing);
  const height=1+Math.ceil((Math.max(...areas.map(({rect})=>rect[3]))-near)/spacing);
  function free(x,z){
    if(!areaAt(x,z))return false;
    for(const box of obstacles){
      const dx=Math.max(0,Math.abs(x-box.x)-box.w*.5);
      const dz=Math.max(0,Math.abs(z-box.z)-box.d*.5);
      if(dx*dx+dz*dz<radius*radius)return false;
    }
    return true;
  }
  function clear(from,to,canStep=free){
    const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.12));
    for(let i=1;i<=count;i++){
      const step=i/count;
      if(!canStep(from.x+(to.x-from.x)*step,from.z+(to.z-from.z)*step))return false;
    }
    return true;
  }
  const nodes=Array.from({length:width*height},(_,index)=>{
    const x=left+(index%width)*spacing,z=near+Math.floor(index/width)*spacing;
    return free(x,z)?{x,z,index,area:areaAt(x,z).id,links:[]}:null;
  });
  const available=nodes.filter(Boolean);
  for(const node of available){
    const row=Math.floor(node.index/width),col=node.index%width;
    for(const [dx,dz] of [[1,0],[0,1],[1,1],[-1,1]]){
      if(col+dx<0||col+dx>=width||row+dz>=height)continue;
      const other=nodes[node.index+dx+dz*width];
      if(other&&clear(node,other)){
        node.links.push(other);
        other.links.push(node);
      }
    }
  }
  function nearest(x,z){
    let node=null,distance=Infinity;
    for(const candidate of available){
      const gap=(x-candidate.x)**2+(z-candidate.z)**2;
      if(gap<distance){distance=gap;node=candidate}
    }
    return node;
  }
  function route(from,canPassPeople,tally){
    const col=Math.round((from.x-left)/spacing),row=Math.round((from.z-near)/spacing);
    const parents=new Int32Array(nodes.length).fill(-1),queue=[];
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const x=col+dx,z=row+dz;
      if(x<0||x>=width||z<0||z>=height)continue;
      const node=nodes[z*width+x];
      if(node&&clear(from,node,(x,z)=>free(x,z)&&canPassPeople(x,z))){
        parents[node.index]=node.index;
        queue.push(node);
      }
    }
    const possible=new Map();
    for(let i=0;i<queue.length;i++){
      const here=queue[i];
      for(const next of here.links){
        if(parents[next.index]===-1&&canPassPeople(next.x,next.z)
            &&canPassPeople((here.x+next.x)*.5,(here.z+next.z)*.5)){
          parents[next.index]=here.index;
          queue.push(next);
        }
      }
      const travel=Math.hypot(here.x-from.x,here.z-from.z);
      if(travel>=2.6&&travel<=14){
        if(!possible.has(here.area))possible.set(here.area,[]);
        possible.get(here.area).push(here);
      }
    }
    let candidates,best=Infinity;
    const currentArea=areaAt(from.x,from.z)?.id;
    for(const [area,group] of possible){
      const score=(tally.get(area)||0)*.62+Math.random()+(area===currentArea ? .80 : 0);
      if(score<best){best=score;candidates=group}
    }
    if(!candidates)return [];
    let goal=candidates[Math.floor(Math.random()*candidates.length)];
    tally.set(goal.area,(tally.get(goal.area)||0)+1);
    const path=[];
    while(true){
      path.push(goal);
      const parent=parents[goal.index];
      if(parent===goal.index)break;
      goal=nodes[parent];
    }
    return path.reverse();
  }
  function ground(x,z){
    let level=.005;
    for(const surface of world.rugs){
      if(surface.surface==='pod'&&surface.hi<=.12&&Math.abs(x-surface.x)<surface.w*.5
        &&Math.abs(z-surface.z)<surface.d*.5)level=Math.max(level,surface.hi);
    }
    return level;
  }
  return {route,nearest,free,clear,areaAt,ground};
}

function cafePedestrianShadow(app){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=48;
  const context=canvas.getContext('2d'),gradient=context.createRadialGradient(24,24,1,24,24,23);
  gradient.addColorStop(0,'rgba(39,34,29,.43)');
  gradient.addColorStop(.55,'rgba(39,34,29,.23)');
  gradient.addColorStop(1,'rgba(39,34,29,0)');
  context.fillStyle=gradient;
  context.fillRect(0,0,48,48);
  const texture=new pc.Texture(app.graphicsDevice,{width:48,height:48,mipmaps:false});
  texture.setSource(canvas);
  const material=new pc.StandardMaterial();
  material.diffuseMap=material.opacityMap=texture;
  material.opacityMapChannel='a';
  material.blendType=pc.BLEND_NORMAL;
  material.depthWrite=false;
  material.useLighting=false;
  material.update();
  return material;
}

window.createCafePedestrians=async function(app,world){
  const navigation=createOutdoorNavigation(world),shadowMaterial=cafePedestrianShadow(app);
  const people=await Promise.all([
    {name:'Matija',x:-2.43,z:1.04,speed:.98,yaw:67,wait:2.1},
    {name:'Danijel',x:6.62,z:1.37,speed:1.16,yaw:231,wait:.75}
  ].map(async start=>{
    const model='assets/kafici-likovi/'+start.name.toLowerCase()+'.glb';
    const resident=await createRiggedResident(app,{name:start.name,model,createPose:createCafePersonPose});
    const nearest=navigation.nearest(start.x,start.z);
    if(!nearest)throw new Error('Nedostaju prohodne putanje ispred kafića.');
    const shadow=new pc.Entity(start.name+' · sjena');
    shadow.addComponent('render',{type:'plane',material:shadowMaterial,castShadows:false});
    shadow.setLocalScale(.81,1,.62);
    world.root.addChild(resident.root);
    world.root.addChild(shadow);
    const ground=navigation.ground(nearest.x,nearest.z);
    resident.root.setPosition(nearest.x,ground,nearest.z);
    resident.root.setEulerAngles(0,start.yaw,0);
    shadow.setPosition(nearest.x,ground+.006,nearest.z);
    return {...start,...resident,x:nearest.x,z:nearest.z,ground,shadow,path:[],visits:new Map(),blocked:0,walking:false,poseTime:0};
  }));
  const angle=(a,b)=>((a-b+540)%360+360)%360-180;
  const gap=(x,z,other)=>Math.hypot(x-other.x,z-other.z);
  function update(dt,player){
    for(const person of people){
      const other=people.find(other=>other!==person);
      const distant=gap(person.x,person.z,player);
      const canPassPeople=(x,z)=>
        (gap(x,z,other)>=.63||gap(x,z,other)>gap(person.x,person.z,other)+.0001)&&
        (gap(x,z,player)>=.51||gap(x,z,player)>distant+.0001);
      const walkable=(x,z)=>navigation.free(x,z)&&canPassPeople(x,z);
      person.wait=Math.max(0,person.wait-dt);
      person.walking=false;
      if(distant<.59)person.wait=Math.min(person.wait,.27);
      if(!person.path.length&&person.wait<=0){
        person.path=navigation.route(person,canPassPeople,person.visits);
        if(!person.path.length)person.wait=.44+Math.random()*.54;
      }
      while(person.path.length&&gap(person.x,person.z,person.path[0])<.045)person.path.shift();
      if(person.path.length){
        // Skip a grid corner only if the physical segment remains clear.
        if(person.path.length>1&&gap(person.x,person.z,person.path[1])<.88
            &&navigation.clear(person,person.path[1],walkable))person.path.shift();
        const next=person.path[0],dx=next.x-person.x,dz=next.z-person.z;
        const desired=Math.atan2(dx,dz)*180/Math.PI;
        const heading=angle(desired,person.yaw);
        person.yaw+=heading*Math.min(1,dt*6.4);
        const speed=person.speed*Math.max(.23,1-Math.abs(heading)/143);
        const distance=Math.min(Math.hypot(dx,dz),speed*dt);
        const x=person.x+Math.sin(desired*Math.PI/180)*distance;
        const z=person.z+Math.cos(desired*Math.PI/180)*distance;
        if(walkable(x,z)){
          person.x=x;
          person.z=z;
          person.walking=distance>0;
          person.blocked=0;
        }else if((person.blocked+=dt)>.37){
          person.path=[];
          person.blocked=0;
          person.wait=.18+Math.random()*.39;
        }
        if(person.path.length===1&&gap(person.x,person.z,next)<.047){
          person.path=[];
          person.wait=1.6+Math.random()*4.6;
        }
      }
      person.ground+=(navigation.ground(person.x,person.z)-person.ground)*Math.min(1,dt*14);
      person.root.setPosition(person.x,person.ground,person.z);
      person.root.setEulerAngles(0,person.yaw,0);
      person.shadow.setPosition(person.x,person.ground+.006,person.z);
      const look=Math.atan2(player.x-person.x,player.z-person.z)*180/Math.PI;
      person.poseTime+=dt;
      // Distant poses are updated less often. Navigation always uses every frame.
      if(distant<12||person.poseTime>=1/25){
        person.animate(person.poseTime,{walking:person.walking,speed:person.speed,
          lookYaw:distant<2.8&&!person.walking?Math.max(-37,Math.min(37,angle(look,person.yaw))):0});
        person.poseTime=0;
      }
    }
  }
  const status=()=>people.map(({name,x,z,walking})=>({name,x,z,walking,area:navigation.areaAt(x,z)?.id}));
  return {update,status};
};
