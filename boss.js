// The duel owns its clock, patrol and health. The apartment and player
// controls are shared with normal play.
window.createDalijaBattle=function createDalijaBattle(){
  const maxHealth=100,drain=1.67,dps=4.67,heal=5,drinkDuration=1,drinkCooldown=2;
  const hud=document.getElementById('boss-health');
  const result=document.getElementById('boss-result');
  const prompt=document.getElementById('boss-drink');
  const playerBar=document.getElementById('boss-player-health');
  const dalijaBar=document.getElementById('boss-dalija-health');
  const playerText=document.getElementById('boss-player-hp');
  const dalijaText=document.getElementById('boss-dalija-hp');
  const mouth=new pc.Vec3(),localStart=new pc.Vec3(),localDelta=new pc.Vec3(),inverse=new pc.Mat4();
  const lip=new pc.Vec3(-.004,1.567,.079);
  let round=null;

  function draw(){
    const {playerHP,dalijaHP,elapsed,nextDrink,drinking}=round;
    playerBar.value=playerHP;dalijaBar.value=dalijaHP;
    const playerHPText=Math.ceil(playerHP)+' HP',dalijaHPText=Math.ceil(dalijaHP)+' HP';
    if(playerText.textContent!==playerHPText)playerText.textContent=playerHPText;
    if(dalijaText.textContent!==dalijaHPText)dalijaText.textContent=dalijaHPText;
    const remaining=Math.ceil((nextDrink-elapsed)*10)/10;
    const hint=drinking>0?'Piješ pivo':remaining>0?'B · Pivo za '+remaining.toFixed(1).replace('.',',')+' s':'B · Pivo spremno';
    if(prompt.textContent!==hint)prompt.textContent=hint;
  }
  function reset(){
    round=null;hud.hidden=true;result.hidden=true;
    document.getElementById('crosshair').classList.remove('boss-contact');
  }
  function start(rooms,pass){
    const spots=rooms.map(room=>{
      const [x0,z0,x1,z1]=room.rect,points=[];
      for(let x=x0+.33;x<x1-.31;x+=.57)for(let z=z0+.33;z<z1-.31;z+=.57){
        if(pass(x,z,.238,0,1.73,true))points.push([x,z]);
      }
      return {id:room.id,points};
    }).filter(room=>room.points.length);
    round={phase:'fight',playerHP:100,dalijaHP:100,elapsed:0,nextDrink:0,drinking:0,
      contact:0,contactFlash:0,mouthReady:false,outcome:null,resultLeft:0,
      ai:{spots,mode:'close',modeLeft:5.1,turn:0,side:1,path:[],repath:0,speed:2.45,room:null,visits:new Map()}};
    hud.hidden=false;result.hidden=true;draw();
  }
  function startDrink(streaming,play){
    if(streaming||round.drinking>0||round.elapsed+1e-7<round.nextDrink||!play(drinkDuration))return false;
    round.drinking=drinkDuration;round.nextDrink=round.elapsed+drinkCooldown;
    draw();return true;
  }
  function cancelDrink(){if(round)round.drinking=0}
  function contact(interval){
    if(round?.phase!=='fight'||round.drinking>0)return;
    // Each droplet represents one emission interval. Drain the accumulated
    // contact at most as fast as real time, even when droplets arrive together.
    round.contact=Math.min(.09,round.contact+interval);
    round.contactFlash=.105;
  }
  function tick(dt,seconds){
    if(!round)return;
    if(round.phase==='result'){
      round.resultLeft-=seconds;
      if(round.resultLeft<=1e-6){reset();return 'normal'}
      return;
    }
    round.elapsed+=seconds;
    round.playerHP=Math.max(0,round.playerHP-drain*seconds);
    if(round.drinking>0){
      round.drinking=Math.max(0,round.drinking-dt);
      if(round.drinking<=1e-6){
        round.drinking=0;
        if(round.playerHP>0)round.playerHP=Math.min(maxHealth,round.playerHP+heal);
      }
    }
    const contactTime=Math.min(round.contact,seconds);
    round.contact-=contactTime;round.dalijaHP=Math.max(0,round.dalijaHP-contactTime*dps);
    round.contactFlash=Math.max(0,round.contactFlash-dt);
    document.getElementById('crosshair').classList.toggle('boss-contact',round.contactFlash>0);
    draw();
    if(round.playerHP>1e-6&&round.dalijaHP>1e-6)return;
    const victory=round.dalijaHP<=1e-6;
    round.phase='result';round.outcome=victory?'victory':'defeat';round.resultLeft=3;
    round.drinking=0;round.mouthReady=false;
    result.querySelector('strong').textContent=victory?'POBJEDA – PREŽIVIO SI DALIJU!':'PORAZ – DALIJA TE UNIŠTILA!';
    result.hidden=false;document.getElementById('crosshair').classList.remove('boss-contact');
    return 'result';
  }
  function mouthPose(matrix){
    matrix.transformPoint(lip,mouth);
    inverse.copy(matrix).invert();
    round.mouthReady=true;
  }
  function aimRange(camera){
    if(!round.mouthReady)return undefined;
    localStart.sub2(mouth,camera.getPosition());
    const depth=localStart.dot(camera.forward);
    if(depth<.50||depth>3.32||depth<localStart.length()*.9)return undefined;
    return depth;
  }
  function traceHead(start,delta){
    if(!round?.mouthReady||round.phase!=='fight')return null;
    inverse.transformPoint(start,localStart);inverse.transformVector(delta,localDelta);
    function sphere(centerX,centerY,centerZ,rx,ry,rz){
      const ox=(localStart.x-centerX)/rx,oy=(localStart.y-centerY)/ry,oz=(localStart.z-centerZ)/rz;
      const dx=localDelta.x/rx,dy=localDelta.y/ry,dz=localDelta.z/rz;
      const a=dx*dx+dy*dy+dz*dz,b=ox*dx+oy*dy+oz*dz,c=ox*ox+oy*oy+oz*oz-1,disc=b*b-a*c;
      if(a<=1e-9||disc<0)return Infinity;
      if(c<=0)return 0;
      const t=(-b-Math.sqrt(disc))/a;
      return t>=0&&t<=1?t:Infinity;
    }
    const lipHit=localDelta.z<-.27*localDelta.length()?sphere(lip.x,lip.y,lip.z,.070875,.034425,.0486):Infinity;
    const skull=sphere(0,1.647,-.036,.085,.134,.110);
    if(lipHit!==Infinity&&lipHit<=skull)return {t:lipHit,type:'resident',surface:'usta'};
    return skull===Infinity?null:{t:skull,type:'resident'};
  }

  function move(dt,npc,player,{pass,pathTo,roomAt,openDoor}){
    const ai=round.ai;
    const movementStep=dt*.8;
    const room=roomAt(npc.x,npc.z)?.id;
    if(room&&room!==ai.room){ai.room=room;ai.visits.set(room,(ai.visits.get(room)||0)+1)}
    ai.modeLeft-=dt;ai.repath-=dt;ai.turn-=dt;
    if(ai.modeLeft<=0){
      ai.mode=ai.mode==='close'?'dash':'close';
      ai.modeLeft=ai.mode==='dash'?2.05+Math.random()*1.08:5.0+Math.random()*1.65;
      ai.speed=2.24+Math.random()*.54;
      ai.path=[];ai.repath=0;
    }
    const dx=player.x-npc.x,dz=player.z-npc.z,d=Math.hypot(dx,dz)||.001;
    const facingPlayer=Math.atan2(dx,dz)*180/Math.PI;
    function step(x,z){
      if(Math.hypot(player.x-x,player.z-z)<.48)return false;
      if(!pass(x,z,.218)){
        if(pass(x,z,.218,0,1.73,true))openDoor(x,z);
        return false;
      }
      npc.x=x;npc.z=z;return true;
    }
    function follow(){
      while(ai.path.length&&Math.hypot(npc.x-ai.path[0][0],npc.z-ai.path[0][1])<.060)ai.path.shift();
      if(!ai.path.length)return facingPlayer;
      const [x,z]=ai.path[0],vx=x-npc.x,vz=z-npc.z,len=Math.hypot(vx,vz);
      const advance=Math.min(len,movementStep*ai.speed),heading=Math.atan2(vx,vz);
      for(const offset of [0,.57,-.57]){
        const a=heading+offset;
        if(step(npc.x+Math.sin(a)*advance,npc.z+Math.cos(a)*advance)){
          npc.walking=true;return a*180/Math.PI;
        }
      }
      ai.repath=Math.min(ai.repath,.23);
      return heading*180/Math.PI;
    }
    if(ai.mode==='dash'){
      if(!ai.path.length||ai.repath<=0){
        let best=Infinity;
        ai.path=[];
        for(const target of ai.spots){
          if(target.id===room)continue;
          const [x,z]=target.points[Math.floor(Math.random()*target.points.length)];
          const route=pathTo(npc.x,npc.z,x,z,player);
          const cost=route.length+(ai.visits.get(target.id)||0)*8+Math.random()*5;
          if(route.length&&cost<best){best=cost;ai.path=route}
        }
        ai.repath=ai.path.length?1.7+Math.random()*1.25:.55;
      }
      return follow();
    }
    if(ai.turn<=0){ai.side=Math.random()<.5?-1:1;ai.turn=.72+Math.random()*.88}
    const approach=Math.max(-.64,Math.min(1.75,(d-1.42)*2.1));
    const lateral=ai.side*(d<2.2?1.13:.35);
    const vx=(dx*approach-dz*lateral)/d,vz=(dz*approach+dx*lateral)/d;
    if(step(npc.x+vx*movementStep,npc.z+vz*movementStep)){
      npc.walking=Math.hypot(vx,vz)>.08;
      ai.path=[];return facingPlayer;
    }
    if(d<1.6){
      ai.side=-ai.side;
      npc.walking=step(npc.x+(dx*approach+dz*lateral)/d*movementStep,npc.z+(dz*approach-dx*lateral)/d*movementStep);
      return facingPlayer;
    }
    if(ai.repath<=0||!ai.path.length){
      ai.path=pathTo(npc.x,npc.z,player.x,player.z);
      ai.repath=.47;
    }
    return follow();
  }

  return {
    start,reset,tick,startDrink,cancelDrink,contact,mouthPose,aimRange,traceHead,move,
    get fighting(){return round?.phase==='fight'},
    get ending(){return round?.phase==='result'},
    get drinking(){return round?.drinking>0},
    status(){return round?{
      phase:round.phase,playerHP:round.playerHP,dalijaHP:round.dalijaHP,elapsed:round.elapsed,
      drinking:round.drinking,nextDrink:round.nextDrink,outcome:round.outcome,
      mouth:round.mouthReady?{x:mouth.x,y:mouth.y,z:mouth.z}:null
    }:null}
  };
};
