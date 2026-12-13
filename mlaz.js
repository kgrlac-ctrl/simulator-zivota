// The stream, spray and wet marks share one dynamic mesh. Water particles
// use the same swept collision segments as the two mouse actions.
window.createUrination = function createUrination(app,camera,trace,audio,onGoranHit,root=app.root) {
  const {Vec3}=pc;
  const interval=.030, gravity=8.9, wetLife=8, maxQuads=88;
  const drops=[],splash=[],marks=[];
  const source=new Vec3(),velocity=new Vec3(),travel=new Vec3(),viewSide=new Vec3();
  const sweepStart=new Vec3(),sweepEnd=new Vec3();
  const delta=new Vec3(),across=new Vec3(),along=new Vec3(),center=new Vec3();
  let flowing=false,mesh,entity,phase=0,serial=0,wave=0,splashWait=0,voiceWait=0,guestVoiceWait=0,wetTime=0;
  let lastHit=null,impacts=0,quads=0;
  let xyz,uv,colors,indices;

  function makeMesh() {
    const canvas=document.createElement('canvas');
    canvas.width=64;canvas.height=128;
    const ctx=canvas.getContext('2d');
    const band=ctx.createLinearGradient(0,0,64,0);
    for(const [x,a] of [[0,0],[.15,.22],[.4,.78],[.56,1],[.84,.46],[1,0]])band.addColorStop(x,`rgba(255,255,255,${a})`);
    ctx.fillStyle=band;ctx.fillRect(0,0,64,62);
    for(const [x,y,rx,ry,a] of [[31,94,24,17,.75],[25,85,11,8,.50],[47,81,5,4,.46],[17,109,4,4,.62],[50,104,4,3,.56],[40,117,6,2,.48],[13,91,3,2,.38]]){
      ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
      const falloff=ctx.createRadialGradient(0,0,.12,0,0,1);
      falloff.addColorStop(0,`rgba(255,255,255,${a})`);
      falloff.addColorStop(.58,`rgba(255,255,255,${a*.78})`);
      falloff.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=falloff;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    const tex=new pc.Texture(app.graphicsDevice,{width:64,height:128,mipmaps:false,addressU:pc.ADDRESS_CLAMP_TO_EDGE,addressV:pc.ADDRESS_CLAMP_TO_EDGE});
    tex.setSource(canvas);
    const vertexShader=`
      attribute vec3 aPosition;
      attribute vec2 aUv;
      attribute vec4 aColor;
      uniform mat4 matrix_viewProjection;
      varying vec2 uv0;
      varying vec4 tint;
      void main(void) {
        uv0=aUv;
        tint=aColor;
        gl_Position=matrix_viewProjection*vec4(aPosition,1.0);
      }`;
    const fragmentShader=`
      uniform sampler2D uShape;
      varying vec2 uv0;
      varying vec4 tint;
      void main(void) {
        gl_FragColor=vec4(tint.rgb,tint.a*texture2D(uShape,uv0).a);
      }`;
    const shader=pc.createShaderFromCode(app.graphicsDevice,vertexShader,fragmentShader,'mlaz-cestice',
      {aPosition:pc.SEMANTIC_POSITION,aUv:pc.SEMANTIC_TEXCOORD0,aColor:pc.SEMANTIC_COLOR});
    const mat=new pc.Material();
    mat.shader=shader;mat.setParameter('uShape',tex);
    mat.blendType=pc.BLEND_NORMAL;mat.depthWrite=false;mat.cull=pc.CULLFACE_NONE;
    mesh=new pc.Mesh(app.graphicsDevice);
    mesh.clear(true,true,maxQuads*4,maxQuads*6);
    xyz=new Float32Array(maxQuads*12);uv=new Float32Array(maxQuads*8);
    colors=new Uint8Array(maxQuads*16);indices=new Uint16Array(maxQuads*6);
    for(let i=0;i<maxQuads;i++){
      const v=i*4;indices.set([v,v+1,v+2,v+2,v+1,v+3],i*6);
    }
    const instance=new pc.MeshInstance(mesh,mat);instance.cull=false;
    entity=new pc.Entity('Mlaz i mokri tragovi');
    entity.addComponent('render',{meshInstances:[instance],castShadows:false,receiveShadows:false});
    root.addChild(entity);
  }
  function quad(a,b,right,rgb,opacity,wet=false){
    if(quads>=maxQuads)return;
    const j=quads++;
    xyz.set([a.x-right.x,a.y-right.y,a.z-right.z,a.x+right.x,a.y+right.y,a.z+right.z,
      b.x-right.x,b.y-right.y,b.z-right.z,b.x+right.x,b.y+right.y,b.z+right.z],j*12);
    const top=wet?.54:.03,bottom=wet?.97:.46;
    uv.set([.03,top,.97,top,.03,bottom,.97,bottom],j*8);
    for(let i=0;i<4;i++)colors.set([...rgb,opacity],j*16+i*4);
  }
  const streamColor=[222,194,88],sprayColor=[216,191,116],markColor=[101,83,43];
  function streak(a,b,width,color,opacity) {
    delta.sub2(b,a);
    if(delta.lengthSq()<1e-8)return;
    viewSide.sub2(camera.getPosition(),a);
    across.cross(delta,viewSide).normalize().mulScalar(width);
    quad(a,b,across,color,opacity);
  }
  function render() {
    if(!drops.length&&!splash.length&&!marks.length){if(entity)entity.enabled=false;return;}
    if(!entity)makeMesh();
    quads=0;
    for(const m of marks){
      const opacity=Math.round(134*(1-m.age/wetLife)**.72);
      along.copy(m.up).mulScalar(m.size);
      across.copy(m.right).mulScalar(m.size*1.04);
      delta.sub2(m.pos,along);center.add2(m.pos,along);
      quad(delta,center,across,markColor,opacity,true);
    }
    for(let i=0;i<drops.length;i++){
      const p=drops[i], next=drops[i+1];
      if(next&&next.id===p.id+1&&p.pos.distance(next.pos)<.58){
        streak(p.pos,next.pos,p.width,streamColor,211);
      }else if(!next&&flowing&&p.id===serial&&p.pos.distance(source)<.64){
        streak(p.pos,source,p.width,streamColor,218);
      }else{
        center.copy(p.pos).addScaled(p.vel,-.009);
        streak(p.pos,center,p.width*.79,streamColor,187);
      }
    }
    for(const p of splash){
      center.copy(p.pos).addScaled(p.vel,-.018);
      streak(p.pos,center,p.width,sprayColor,Math.round(210*(1-p.age/.25)));
    }
    if(!quads){entity.enabled=false;return;}
    const vertices=quads*4;
    mesh.setPositions(xyz,3,vertices);
    mesh.setUvs(0,uv,2,vertices);
    mesh.setColors32(colors,vertices);
    mesh.setIndices(indices,quads*6);
    mesh.update(pc.PRIMITIVE_TRIANGLES,false);
    entity.enabled=true;
  }
  function nozzle(range) {
    source.copy(camera.getPosition()).addScaled(camera.up,-.49).addScaled(camera.forward,.24);
    velocity.copy(camera.forward).mulScalar(6.6);
    if(range===undefined)velocity.y+=.31;
    else {
      // Zero the duel's arc at the current depth, along the view ray. The
      // player still has to align that ray with the moving target.
      const flight=(range-.24)/6.6;
      velocity.addScaled(camera.up,.49/flight);
      velocity.y+=.5*gravity*flight;
    }
  }
  function traceArc(range){
    // Sample the same ballistic arc against the current pose. Visible drops
    // still travel normally, so animation latency does not require lead aim.
    const time=(range-.24+.13)/6.6;
    sweepStart.copy(source);
    for(let i=1;i<=5;i++){
      const t=time*i/5;
      sweepEnd.copy(source).addScaled(velocity,t);
      sweepEnd.y-=.5*gravity*t*t;
      travel.sub2(sweepEnd,sweepStart);
      const hit=trace(sweepStart,travel,true);
      if(hit)return hit.surface==='usta';
      sweepStart.copy(sweepEnd);
    }
    return false;
  }
  function emit(dt,range,onContact){
    nozzle(range);
    phase+=dt;
    let contact;
    while(phase>=interval){
      phase-=interval;wave+=.77;
      const v=velocity.clone().addScaled(camera.right,.07*Math.sin(wave));
      drops.push({pos:source.clone(),vel:v,age:0,width:.010+.0019*Math.sin(wave),id:++serial,zeroed:range!==undefined});
      if(onContact&&range!==undefined){
        contact??=traceArc(range);
        if(contact)onContact(interval);
      }
    }
  }
  function addMark(point,normal){
    const old=marks.find(mark=>mark.pos.distance(point)<.19&&mark.normal.dot(normal)>.95);
    if(old){old.age=0;old.size=Math.min(.143,old.size+.010);return;}
    if(marks.length>=15)marks.shift();
    const right=new Vec3().cross(normal,Math.abs(normal.y)>.8?Vec3.FORWARD:Vec3.UP).normalize();
    const up=new Vec3().cross(right,normal).normalize();
    marks.push({pos:point.clone().addScaled(normal,.007),normal,right,up,age:0,size:.070});
  }
  function impact(hit,point,p) {
    lastHit=hit.surface||hit.type;
    impacts++;
    wetTime=.10;
    if(hit.type==='resident'){
      const speak=(hit.guest?guestVoiceWait:voiceWait)<=0;
      if(speak){
        if(hit.guest)guestVoiceWait=2.65;else voiceWait=2.65;
      }
      onGoranHit(speak,hit.guest);
    }else if(hit.normal)addMark(point,hit.normal);
    if(splashWait>0)return;
    splashWait=.065;
    const normal=hit.normal||p.vel.clone().normalize().mulScalar(-1);
    for(let i=0;i<4;i++){
      if(splash.length>=26)splash.shift();
      const v=new Vec3(Math.random()-.5,.2+Math.random()*.55,Math.random()-.5).mulScalar(1.7);
      v.addScaled(normal,.45+Math.random()*.95);
      splash.push({pos:point.clone().addScaled(normal,.027),vel:v,age:0,width:.004+Math.random()*.004});
    }
  }
  function update(dt,held,range,onContact) {
    if(flowing!==held){
      flowing=held;audio.urine(held);phase=interval;serial++;
    }
    if(!flowing&&!drops.length&&!splash.length&&!marks.length&&voiceWait<=0&&guestVoiceWait<=0)return;
    splashWait=Math.max(0,splashWait-dt);voiceWait=Math.max(0,voiceWait-dt);
    guestVoiceWait=Math.max(0,guestVoiceWait-dt);
    wetTime=Math.max(0,wetTime-dt);
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i];
      p.age+=dt;p.vel.y-=gravity*dt;
      travel.copy(p.vel).mulScalar(dt);
      if(p.zeroed)travel.y+=.5*gravity*dt*dt;
      const hit=trace(p.pos,travel,true);
      if(hit){impact(hit,p.pos.clone().addScaled(travel,hit.t),p);drops.splice(i,1);}
      else if(p.age>.88||p.pos.y<-.3)drops.splice(i,1);
      else p.pos.add(travel);
    }
    if(flowing)emit(dt,range,onContact);
    for(let i=splash.length-1;i>=0;i--){
      const p=splash[i];
      p.age+=dt;p.vel.y-=gravity*dt;
      p.pos.addScaled(p.vel,dt);
      if(p.age>=.25||p.pos.y<0)splash.splice(i,1);
    }
    for(let i=marks.length-1;i>=0;i--){
      marks[i].age+=dt;
      if(marks[i].age>=wetLife)marks.splice(i,1);
    }
    if(flowing)audio.urineContact(wetTime>0);
    render();
  }
  return {
    update,
    stop(){flowing=false;audio.urine(false);},
    clearStream(){
      this.stop();drops.length=splash.length=0;voiceWait=guestVoiceWait=splashWait=wetTime=0;
      if(entity)render();
    },
    reset(){
      this.stop();drops.length=splash.length=marks.length=0;lastHit=null;impacts=0;
      voiceWait=guestVoiceWait=splashWait=wetTime=0;
      if(entity)entity.enabled=false;
    },
    status(){return {flowing,particles:drops.length,spray:splash.length,marks:marks.length,lastHit,impacts};}
  };
};
