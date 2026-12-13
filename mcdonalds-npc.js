// The restaurant reuses the shared skinned figures and mouse projectiles.
// The manager fight owns its score and only runs inside McDonald's.
window.createRestaurantStaff=async function createRestaurantStaff(app,root,layout,audio,caption){
  const {Vec3,Quat,Mat4}=pc;
  const assets='assets/mcdonalds-npc/',limit=15,throwInterval=1.5,gravity=8.9;
  const hud=document.getElementById('manager-score');
  const result=document.getElementById('manager-result');
  const playerScore=document.getElementById('manager-player');
  const bojanScore=document.getElementById('manager-bojan');
  const [lines,chiefRig,managerRig]=await Promise.all([
    fetch(assets+'replike.json').then(response=>{
      if(!response.ok)throw Error('Nedostaju replike iz McDonald’sa.');
      return response.json();
    }),
    createRiggedResident(app,{name:'Šef McDonald’sa',model:assets+'sef.glb',motion:'assets/character/hod.json',scale:.972}),
    createRiggedResident(app,{name:'Bojan',model:assets+'bojan.glb',motion:'assets/character/hod.json',scale:1.9/1.8125})
  ]);
  const [minX,maxX,laneZ]=layout.lane;
  const staff=[
    person('sef','Šef',chiefRig,layout.chief[0],layout.chief[1],1.90,7.8),
    person('bojan','Bojan',managerRig,layout.manager,laneZ,1.30,2.4)
  ];
  const [chief,bojan]=staff;
  const arm=managerRig.root.findByName('RightArm');
  const elbow=managerRig.root.findByName('RightForeArm');
  const hand=managerRig.root.findByName('RightHand');
  const q=new Quat(),turn=new Quat(),from=new Vec3(),toward=new Vec3();
  const localStart=new Vec3(),localDelta=new Vec3(),delta=new Vec3(),origin=new Vec3();
  const burgers=[];
  let round=null,inside=false;

  function person(id,name,rig,x,z,volume,remaining){
    root.addChild(rig.root);
    rig.root.setPosition(x,0,z);
    const sound=new Audio();
    const morph=rig.root.findComponents('render').flatMap(render=>render.meshInstances)
      .find(mesh=>mesh.morphInstance)?.morphInstance;
    return {id,name,rig,x,z,volume,remaining,sound,morph,yaw:0,recoil:0,jaw:0,lastLine:-1,order:[],
      panner:null,head:new Vec3(),inverse:new Mat4(),source:new Vec3(),ticket:0};
  }
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const playing=p=>!p.sound.paused&&!p.sound.ended;
  const dashSpeed=()=>.8*(2.24+Math.random()*.54); // Same pace as Dalija's dash.
  const angleTo=(p,x,z)=>Math.atan2(x-p.x,z-p.z)*180/Math.PI;
  const angleDiff=(to,from)=>((to-from+540)%360+360)%360-180;

  function speak(p){
    const choices=lines[p.id];
    if(!p.order.length){
      p.order=choices.map((_,i)=>i);
      for(let i=p.order.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [p.order[i],p.order[j]]=[p.order[j],p.order[i]];
      }
      if(p.order.at(-1)===p.lastLine)[p.order[0],p.order[p.order.length-1]]=[p.order.at(-1),p.order[0]];
    }
    const index=p.order.pop(),ticket=++p.ticket;
    p.lastLine=index;
    p.panner??=audio.connectMedia(p.sound,p.source,p.volume);
    p.panner?.setPosition(p.source.x,p.source.y,p.source.z);
    p.sound.src=assets+p.id+'-'+index+'.mp3';
    p.sound.play().then(()=>{
      if(ticket===p.ticket&&playing(p))caption(p.name,choices[index]);
    }).catch(()=>{});
    p.remaining=p===chief?10+Math.random()*9:round?.phase==='fight'?1.9+Math.random()*2.2:5.5+Math.random()*6.5;
  }
  function stop(){
    for(const p of staff){
      p.ticket++;p.sound.pause();p.remaining=p===chief?5.8:1.75;
    }
  }
  function pose(p,dt,player){
    const hostile=p===bojan&&round?.phase==='fight';
    const talking=playing(p);
    const face=p===chief&&talking?angleTo(p,bojan.x,bojan.z):angleTo(p,player.x,player.z);
    const look=clamp(angleDiff(face,0),-52,52);
    const body=p===chief&&talking?clamp(look,-36,36):clamp(look,-26,26);
    p.yaw+=angleDiff(body,p.yaw)*Math.min(1,dt*4.8);
    p.recoil=Math.max(0,p.recoil-dt*3.1);
    p.rig.root.setPosition(p.x,0,p.z);
    p.rig.root.setEulerAngles(0,p.yaw,0);
    p.rig.animate(dt,{walking:hostile,speed:1.47,lookYaw:look-p.yaw,reaction:p.recoil,reactionKind:'pljuvanje'});
    const t=p.sound.currentTime;
    const speech=talking?.46+.33*Math.sin(t*35)+.14*Math.sin(t*58):0;
    p.jaw+=(speech-p.jaw)*(1-Math.exp(-dt*20));
    p.morph?.setWeight(0,p.jaw);
    const matrix=p.rig.headMatrix();
    matrix.transformPoint(origin.set(0,1.653,-.018),p.head);
    matrix.transformPoint(origin.set(0,1.575,.066),p.source);
    p.inverse.copy(matrix).invert();
    if(talking)p.panner?.setPosition(p.source.x,p.source.y,p.source.z);
  }
  for(const p of staff)pose(p,0,{x:p.x,z:p.z+1});

  function intersection(x,y,z,dx,dy,dz,rx,ry,rz){
    const ox=x/rx,oy=y/ry,oz=z/rz,vx=dx/rx,vy=dy/ry,vz=dz/rz;
    const a=vx*vx+vy*vy+vz*vz,b=ox*vx+oy*vy+oz*vz,c=ox*ox+oy*oy+oz*oz-1;
    const d=b*b-a*c;
    if(a<=1e-10||d<0)return Infinity;
    if(c<=0)return 0;
    const t=(-b-Math.sqrt(d))/a;
    return t>=0&&t<=1?t:Infinity;
  }
  function trace(start,movement){
    if(!inside||start.z>-10.36||start.z<-17.52)return null;
    let hit=null;
    for(const p of staff){
      if(Math.abs(start.x-p.x)>Math.abs(movement.x)+.43||
        Math.abs(start.z-p.z)>Math.abs(movement.z)+.37)continue;
      p.inverse.transformPoint(start,localStart);
      p.inverse.transformVector(movement,localDelta);
      const head=intersection(localStart.x,localStart.y-1.651,localStart.z+.016,
        localDelta.x,localDelta.y,localDelta.z,.105,.161,.132);
      const body=intersection(start.x-p.x,start.y-1.13,start.z-p.z+.027,
        movement.x,movement.y,movement.z,p===bojan?.302:.252,.445,.152);
      const t=Math.min(head,body);
      if(t!==Infinity&&(!hit||t<hit.t))hit={t,type:'staff',surface:p.id+(head<=body?'-glava':'-tijelo')};
    }
    return hit;
  }
  function setJoint(joint,child,x,y,z,weight){
    from.sub2(child.getPosition(),joint.getPosition()).normalize();
    toward.set(x,y,z).normalize();
    turn.setFromDirections(from,toward);
    q.setFromEulerAngles(0,0,0).slerp(q,turn,weight).mul(joint.getRotation());
    joint.setRotation(q);
  }
  function throwPose(until,player){
    if(until>.40||until<-.25)return;
    const side=clamp((player.x-bojan.x)*.22,-.62,.62);
    const pull=clamp((.40-until)/.17,0,1);
    const reach=clamp((.13-until)/.13,0,1);
    const weight=pull*(until>=0?1:1+until/.25);
    setJoint(arm,elbow,-.72+reach*(.62+side),.37-reach*.45,-.58+1.53*reach,weight);
    setJoint(elbow,hand,-.12+reach*side,.96-.89*reach,-.44+1.38*reach,weight);
  }
  function makeBurger(){
    const sectors=18;
    const profile=[
      [.004,-.046,[160,88,36]],[.071,-.046,[163,88,39]],[.086,-.035,[202,127,59]],
      [.086,-.019,[215,147,72]],[.080,-.016,[158,83,35]],
      [.091,-.011,[97,123,46]],[.086,-.006,[115,154,57]],
      [.086,-.003,[113,40,25]],[.087,.011,[111,47,29]],
      [.088,.015,[226,156,40]],[.081,.018,[211,137,38]],
      [.088,.022,[182,103,42]],[.080,.039,[207,138,63]],[.060,.057,[220,159,79]],
      [.034,.063,[221,165,83]],[.001,.066,[220,155,73]]
    ];
    const positions=[],indices=[],colors=[];
    for(let j=0;j<profile.length;j++){
      const [radius,y,color]=profile[j];
      for(let i=0;i<sectors;i++){
        const a=i*Math.PI*2/sectors,ruffle=j===5||j===6?.0038*Math.sin(i*9.1):0;
        positions.push(Math.sin(a)*(radius+ruffle),y+ruffle,Math.cos(a)*(radius+ruffle));
        const patina=j>=11&&i%5===1&&j%2===0?17:(i%4-2)*2;
        colors.push(...color.map(c=>c+patina),255);
        if(j>0){
          const end=j*sectors,next=(i+1)%sectors;
          indices.push(end-sectors+i,end-sectors+next,end+i,end-sectors+next,end+next,end+i);
        }
      }
    }
    const mesh=new pc.Mesh(app.graphicsDevice);
    mesh.setPositions(positions);
    mesh.setNormals(pc.calculateNormals(positions,indices));
    mesh.setColors32(new Uint8Array(colors));
    mesh.setIndices(indices);
    mesh.update();
    const material=new pc.StandardMaterial();
    material.diffuse.set(1,1,1);
    material.diffuseVertexColor=true;
    material.shininess=14;
    material.update();
    for(let i=0;i<3;i++){
      const entity=new pc.Entity('Hamburger u letu');
      entity.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,material)],castShadows:false,receiveShadows:false});
      root.addChild(entity);
      entity.enabled=false;
      burgers.push({entity,pos:new Vec3(),vel:new Vec3(),age:0,turn:0});
    }
  }
  function draw(){
    playerScore.textContent=round.player+' / '+limit;
    bojanScore.textContent=round.bojan+' / '+limit;
    document.getElementById('manager-player-bar').value=round.player;
    document.getElementById('manager-bojan-bar').value=round.bojan;
  }
  function clearBurgers(){for(const burger of burgers)burger.entity.enabled=false}
  function reset(){
    round=null;clearBurgers();hud.hidden=true;result.hidden=true;
    bojan.x=layout.manager;bojan.recoil=0;
    document.getElementById('crosshair').classList.remove('boss-contact');
  }
  function start(){
    clearBurgers();
    if(!burgers.length)makeBurger();
    round={phase:'fight',player:0,bojan:0,elapsed:0,until:throwInterval,thrown:0,
      direction:Math.random()<.5?-1:1,speed:dashSpeed(),flash:0,resultLeft:0,outcome:null};
    bojan.remaining=.7;
    hud.hidden=false;result.hidden=true;draw();
  }
  function point(who){
    if(round?.phase!=='fight')return;
    round[who]++;
    if(who==='player'){bojan.recoil=.74;round.flash=.18}
    draw();audio.effect('burgerHit');
    if(round[who]<limit)return;
    round.phase='result';round.outcome=who==='player'?'victory':'defeat';round.resultLeft=3;
    clearBurgers();stop();
    result.querySelector('strong').textContent=who==='player'?'POBJEDA – NADIGRAO SI MENADŽERA!':'PORAZ – BOJAN JE POBIJEDIO!';
    result.hidden=false;
    document.getElementById('crosshair').classList.remove('boss-contact');
  }
  function launch(player){
    const burger=burgers.find(p=>!p.entity.enabled);
    if(!burger)return;
    burger.pos.copy(hand.getPosition());
    burger.pos.y=Math.max(1.48,burger.pos.y);
    burger.pos.z=Math.max(burger.pos.z+.08,laneZ+.24);
    const dx=player.x-burger.pos.x,dz=player.z-burger.pos.z;
    const time=clamp(Math.hypot(dx,dz)/7.8,.40,.82);
    burger.vel.set(dx/time,(1.28-burger.pos.y)/time+.5*gravity*time,dz/time);
    burger.age=0;burger.turn=round.thrown*78;
    burger.entity.setPosition(burger.pos);
    burger.entity.enabled=true;round.thrown++;
    audio.effect('burgerThrow');
  }
  function collideBurgers(dt,player,traceWorld){
    for(const burger of burgers){
      if(!burger.entity.enabled)continue;
      burger.age+=dt;
      burger.vel.y-=gravity*dt;
      delta.copy(burger.vel).mulScalar(dt);
      delta.y+=.5*gravity*dt*dt;
      const hit=traceWorld(burger.pos,delta,false,'burger');
      const body=intersection(burger.pos.x-player.x,burger.pos.y-1.03,burger.pos.z-player.z,
        delta.x,delta.y,delta.z,.285,.70,.285);
      if(body!==Infinity&&(!hit||body<hit.t)){
        burger.entity.enabled=false;point('bojan');
      }else if(hit||burger.age>1.45){
        burger.entity.enabled=false;
      }else{
        burger.pos.add(delta);burger.entity.setPosition(burger.pos);
        burger.entity.setEulerAngles(burger.age*330,burger.turn+burger.age*140,burger.age*220);
      }
    }
  }
  function update(dt,player,inRestaurant,traceWorld){
    if(!inRestaurant){
      if(inside){stop();reset()}
      inside=false;return;
    }
    inside=true;
    if(round?.phase==='fight'){
      round.elapsed+=dt;round.until-=dt;
      bojan.x+=round.direction*round.speed*dt;
      if(bojan.x<minX||bojan.x>maxX){
        bojan.x=clamp(bojan.x,minX,maxX);round.direction*=-1;round.speed=dashSpeed();
      }
    }
    for(const p of staff){p.remaining-=dt;pose(p,dt,player)}
    if(!staff.some(playing)){
      const next=chief.remaining<bojan.remaining?chief:bojan;
      if(next.remaining<=0)speak(next);
    }
    if(round?.phase!=='fight')return;
    throwPose(round.until,player);
    if(round.until<=0){
      launch(player);round.until+=throwInterval;
    }else if(round.until>throwInterval-.25)throwPose(round.until-throwInterval,player);
    collideBurgers(dt,player,traceWorld);
    if(round.phase==='fight'){
      round.flash=Math.max(0,round.flash-dt);
      document.getElementById('crosshair').classList.toggle('boss-contact',round.flash>0);
    }
  }
  return {
    start,reset,update,trace,stop,
    spit(surface){if(surface==='bojan-glava')point('player')},
    get fighting(){return round?.phase==='fight'},
    get ending(){return round?.phase==='result'},
    tickResult(seconds){round.resultLeft-=seconds;if(round.resultLeft<=1e-6){reset();return true}return false},
    status(){return {
      chief:{x:chief.x,z:chief.z,line:chief.lastLine,playing:playing(chief)},
      bojan:{x:bojan.x,z:bojan.z,line:bojan.lastLine,playing:playing(bojan),
        head:{x:bojan.head.x,y:bojan.head.y,z:bojan.head.z}},
      round:round?{phase:round.phase,player:round.player,bojan:round.bojan,elapsed:round.elapsed,
        direction:round.direction,speed:round.speed,lane:layout.lane,thrown:round.thrown,
        burgers:burgers.filter(p=>p.entity.enabled).length,outcome:round.outcome}:null
    }}
  };
};
