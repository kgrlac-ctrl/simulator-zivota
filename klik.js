// Short swept segments share collision geometry with the apartment.
window.createClickActions = function createClickActions(app, world, camera, goran, hands, audio, onResult, precision=null,guest=null,staff=null) {
  const {Vec3, Quat} = pc;
  const secondsToPunch = .108, spitDelay = .15, spitCooldown = .37;
  const headHeight = 1.63;
  const normalVolumes=[[headHeight,.132,.170,.130],[1.31,.282,.271,.153],[.96,.233,.22,.146],[.49,.192,.29,.118],[.21,.174,.26,.106]];
  const preciseBody=[[1.27,.254,.198,.130],...normalVolumes.slice(2)];
  const rotation = new Quat(), axis = new Vec3();
  const shots = [], marks = [];
  const surfaces = [...world.solids,...world.windowPanes];
  const liquidSurfaces=[...surfaces,...world.rugs];
  let punchTime = 0, spitTime = 0, cooldown = 0;

  function material(color, opacity, map) {
    const mat = new pc.StandardMaterial();
    mat.diffuse.set(0, 0, 0);
    mat.emissive.fromString(color);
    mat.opacity = opacity;
    mat.blendType = pc.BLEND_NORMAL;
    mat.depthWrite = false;
    mat.useLighting = false;
    if (map) { mat.opacityMap = map; mat.opacityMapChannel = 'a'; }
    mat.update();
    return mat;
  }
  function entity(name, type, mat) {
    const e = new pc.Entity(name);
    e.addComponent('render', {type, material: mat, castShadows: false, receiveShadows: false});
    world.root.addChild(e);
    e.enabled = false;
    return e;
  }
  function splashTexture() {
    const img = document.createElement('canvas');
    img.width = img.height = 64;
    const ctx = img.getContext('2d');
    for (const [x,y,rx,ry,angle] of [[30,33,16,10,.26],[20,27,6,9,-.6],[48,25,4,3,0],[44,41,4,2,.63],[17,46,3,3,0],[53,48,2,2,0],[27,14,2,4,0]]) {
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
      const gradient=ctx.createRadialGradient(-.12,-.20,.1,0,0,1);
      gradient.addColorStop(0,'rgba(255,255,255,.82)');
      gradient.addColorStop(.63,'rgba(212,228,228,.55)');
      gradient.addColorStop(1,'rgba(212,228,228,0)');
      ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    const tex = new pc.Texture(app.graphicsDevice,{width:64,height:64});
    tex.setSource(img);
    return tex;
  }
  const projectileMat = material('#cfdcd8', .78);
  const markMat = material('#869f99', .48, splashTexture());
  function align(entity, normal) {
    axis.set(normal.z,0,-normal.x);
    if (axis.lengthSq() < 1e-10) entity.setEulerAngles(normal.y > 0 ? 0 : 180,0,0);
    else entity.setRotation(rotation.setFromAxisAngle(axis.normalize(),Math.acos(normal.y)*180/Math.PI));
  }
  function acquire(stash, limit, create) {
    const free = stash.find(item => !item.active);
    if (free) return free;
    if (stash.length >= limit) return stash.reduce((a,b) => a.age > b.age ? a : b);
    const item = create();
    stash.push(item);
    return item;
  }

  // Slab intersection. The normal points back out of the side we entered.
  function boxHit(start, delta, min, max) {
    let enter = 0, leave = 1, hitAxis = -1, sign = 0;
    for (let i=0;i<3;i++) {
      if (Math.abs(delta[i]) < 1e-8) {
        if (start[i] < min[i] || start[i] > max[i]) return null;
        continue;
      }
      const a = (min[i]-start[i])/delta[i], b = (max[i]-start[i])/delta[i];
      if (Math.min(a,b) > enter) { enter=Math.min(a,b);hitAxis=i;sign=Math.sign(a-b); }
      leave = Math.min(leave,Math.max(a,b));
      if (enter>leave) return null;
    }
    if (hitAxis < 0) return null;
    const n = [0,0,0];n[hitAxis]=sign;
    return {t:enter, normal:new Vec3(...n)};
  }
  function characterHit(start, delta, precise) {
    if(!goran)return null;
    const angle = -goran.yaw*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
    const localX=start.x-goran.x, localZ=start.z-goran.z;
    const x=localX*c+localZ*s,z=localZ*c-localX*s;
    const dx=delta.x*c+delta.z*s,dz=delta.z*c-delta.x*s;
    let closest = 1;
    const scale=goran.scale??1,width=goran.hitWidth??1;
    for (const [cy,rx,ry,rz] of precise?preciseBody:normalVolumes) {
      const y=cy*scale,w=rx*width,h=ry*scale,d=rz*width;
      const ox=x/w,oy=(start.y-y)/h,oz=z/d;
      const a=dx*dx/(w*w)+(delta.y/h)**2+dz*dz/(d*d);
      const b=ox*dx/w+oy*delta.y/h+oz*dz/d;
      const discriminant=b*b-a*(ox*ox+oy*oy+oz*oz-1);
      if (discriminant<0 || !a) continue;
      const t=(-b-Math.sqrt(discriminant))/a;
      if(t>=0 && t<closest) closest=t;
    }
    return closest<1?{t:closest,type:'resident'}:null;
  }
  function guestHit(start,delta){
    if(!guest)return null;
    const angle=-guest.yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const dx=delta.x*c+delta.z*s,dz=delta.z*c-delta.x*s;
    let closest=1;
    for(const [center,rx,ry,rz] of guest.volumes){
      const x=start.x-center.x,z=start.z-center.z;
      const ox=(x*c+z*s)/rx,oy=(start.y-center.y)/ry,oz=(z*c-x*s)/rz;
      const vx=dx/rx,vy=delta.y/ry,vz=dz/rz;
      const a=vx*vx+vy*vy+vz*vz,b=ox*vx+oy*vy+oz*vz,k=ox*ox+oy*oy+oz*oz-1;
      const disc=b*b-a*k;
      if(a<=1e-9||disc<0)continue;
      const t=k<=0?0:(-b-Math.sqrt(disc))/a;
      if(t>=0&&t<closest)closest=t;
    }
    return closest<1?{t:closest,type:'resident',surface:'gost',guest:guest.id}:null;
  }
  function trace(start, delta, liquid=false, source='player') {
    const precise=liquid&&precision?.fighting;
    let hit = characterHit(start,delta,precise);
    function test(candidate,type,surface=type) {
      if(candidate && (!hit || candidate.t<=hit.t))hit={...candidate,type,surface};
    }
    if(precise){
      const head=precision.traceHead(start,delta);
      if(head)test(head,head.type,head.surface);
    }
    const seatedHit=guestHit(start,delta);
    if(seatedHit)test(seatedHit,seatedHit.type,seatedHit.surface);
    const worker=source==='burger'?null:staff?.trace(start,delta);
    if(worker)test(worker,worker.type,worker.surface);
    const origin=[start.x,start.y,start.z],move=[delta.x,delta.y,delta.z];
    const end=[start.x+delta.x,start.y+delta.y,start.z+delta.z];
    const limits=origin.map((v,i)=>[Math.min(v,end[i]),Math.max(v,end[i])]);
    for(const o of liquid?liquidSurfaces:surfaces) {
      const top = o.hi === 2.7 ? 1.1 : o.hi; // the balcony rail is below the walking barrier
      if(limits[0][1]<o.x-o.w/2||limits[0][0]>o.x+o.w/2||
        limits[1][1]<o.lo||limits[1][0]>top||limits[2][1]<o.z-o.d/2||limits[2][0]>o.z+o.d/2)continue;
      const surface=o.surface||(o.d===.032?'staklo':o.w>.18&&o.d>.18?'namještaj':'zid');
      test(boxHit(origin,move,[o.x-o.w/2,o.lo,o.z-o.d/2],[o.x+o.w/2,top,o.z+o.d/2]),'površina',surface);
    }
    for(const door of world.doors) {
      const angle=(door.base+door.swing*door.t)*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle);
      const x=start.x-door.x,z=start.z-door.z;
      const candidate=boxHit([x*c-z*s,start.y,x*s+z*c],[delta.x*c-delta.z*s,delta.y,delta.x*s+delta.z*c],
        [0,0,-.045],[door.w,door.h,.045]);
      if(candidate) {
        const n=candidate.normal;
        n.set(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
        test(candidate,'površina','vrata');
      }
    }
    const planes=[[.01,1,'pod']];
    if(world.ceiling)planes.push([world.ceiling,-1,'površina']);
    for(const [height,normalY,type] of planes) {
      if(delta.y*normalY>=0)continue;
      const t=(height-start.y)/delta.y;
      if(t<0||t>1)continue;
      const x=start.x+delta.x*t,z=start.z+delta.z*t;
      if(world.rooms.some(({rect:[x0,z0,x1,z1],id})=>(normalY>0||id!=='balkon')&&x>=x0&&x<=x1&&z>=z0&&z<=z1)){
        test({t,normal:new Vec3(0,normalY,0)},type,normalY>0?'pod':'strop');
      }
    }
    return hit;
  }
  function stain(point, normal) {
    const mark=acquire(marks,12,()=>({e:entity('Trag kapljica','plane',markMat)}));
    mark.age=0;mark.active=true;
    mark.e.enabled=true;
    mark.e.render.meshInstances[0].setParameter('material_opacity',.56);
    mark.e.setPosition(point.x+.008*normal.x,point.y+.008*normal.y,point.z+.008*normal.z);
    mark.e.setLocalScale(.108,1,.088);
    align(mark.e,normal);
  }
  function launchSpit() {
    const shot=acquire(shots,5,()=>({
      bead:entity('Kap pljuvačke','sphere',projectileMat),
      trail:entity('Kapljice u letu','sphere',projectileMat)
    }));
    shot.age=0;shot.active=true;
    shot.pos=camera.getPosition().clone();
    shot.pos.y-=.105;
    shot.vel=camera.forward.clone().mulScalar(11.5);
    shot.vel.y+=.36;
    shot.bead.setPosition(shot.pos);
    shot.bead.enabled=true;shot.trail.enabled=false;
  }
  function stop(shot) {
    shot.active=false;shot.bead.enabled=false;shot.trail.enabled=false;
  }
  function update(dt) {
    if(punchTime>0 && (punchTime-=dt)<=0) {
      const start=camera.getPosition().clone();start.y-=.075;
      const strike=trace(start,camera.forward.clone().mulScalar(1.29));
      if(strike?.type==='resident'){audio.effect('punch');onResult('udarac','resident',strike.guest);}
      else if(strike?.type==='staff'){audio.effect('punch');onResult('udarac','staff',undefined,strike.surface);}
      else onResult('udarac','prazno');
    }
    cooldown=Math.max(0,cooldown-dt);
    if(spitTime>0) {
      spitTime-=dt;
      if(spitTime<=0)launchSpit();
    }
    for(const shot of shots) {
      if(!shot.active)continue;
      shot.age+=dt;
      shot.vel.y-=8.8*dt;
      const delta=shot.vel.clone().mulScalar(dt), hit=trace(shot.pos,delta);
      if(hit) {
        if(hit.type!=='resident'&&hit.type!=='staff')stain(shot.pos.clone().add(delta.mulScalar(hit.t)),hit.normal);
        audio.effect('spitImpact');onResult('pljuvanje',hit.type,hit.guest,hit.surface);stop(shot);continue;
      }
      const old=shot.pos.clone();shot.pos.add(delta);
      if(shot.age>1.15){stop(shot);continue;}
      shot.bead.setLocalScale(.018,.064,.017);
      shot.bead.setPosition(shot.pos);align(shot.bead,shot.vel.clone().normalize());
      if(shot.age>.028){
        shot.trail.enabled=true;shot.trail.setLocalScale(.010,.027,.010);
        shot.trail.setPosition(old.lerp(old,shot.pos,.28));shot.trail.setRotation(shot.bead.getRotation());
      }
    }
    for(const mark of marks) {
      if(!mark.active)continue;
      mark.age+=dt;
      if(mark.age>7){mark.active=false;mark.e.enabled=false;}
      else if(mark.age>4)mark.e.render.meshInstances[0].setParameter('material_opacity',.56*(7-mark.age)/3);
    }
  }
  function clearProjectiles(){
    punchTime=0;spitTime=0;cooldown=0;
    shots.forEach(stop);
  }
  return {
    punch() {
      if(!hands.play('punch'))return false;
      punchTime=secondsToPunch;audio.effect('swing');return true;
    },
    spit() {
      if(cooldown>0)return false;
      cooldown=spitCooldown;spitTime=spitDelay;audio.effect('spit');return true;
    },
    update,trace,clearProjectiles,
    reset() {
      clearProjectiles();
      for(const mark of marks){mark.active=false;mark.e.enabled=false;}
    },
    status() {
      return {airborne:shots.filter(shot=>shot.active).length,marks:marks.filter(mark=>mark.active).length};
    }
  };
};
