// The guest uses the apartment's shared rig and a pose fitted to the dining chair.
window.SUIT_GUEST={
  id:'odijelo',name:'Gost u odijelu',model:'assets/npc-odijelo/gost.glb',
  voice:'assets/npc-odijelo/glas/',scale:1.9/1.813,createPose:createSuitPose
};

function createSuitPose(actor,scale){
  const {Vec3,Quat}=pc;
  const bone=name=>actor.findByName(name);
  const hips=bone('Hips'),spine=bone('Spine'),neck=bone('neck'),head=bone('Head');
  const bindHead=head.getWorldTransform().clone().invert();
  const headCenter=bindHead.transformPoint(new Vec3(0,1.650*scale,-.012*scale));
  const voiceCenter=bindHead.transformPoint(new Vec3(0,1.607*scale,.060*scale));
  const morph=actor.findComponents('render').flatMap(render=>render.meshInstances)
    .find(mesh=>mesh.morphInstance)?.morphInstance;

  function aimJoint(joint,child,direction){
    const from=new Vec3().sub2(child.getPosition(),joint.getPosition()).normalize();
    joint.setRotation(new Quat().setFromDirections(from,direction.normalize()).mul(joint.getRotation()));
  }
  const legs=['Left','Right'].map((side,i)=>{
    const thigh=bone(side+'UpLeg'),shin=bone(side+'Leg'),foot=bone(side+'Foot');
    return {thigh,shin,foot,sign:i===0?1:-1,restRotation:foot.getRotation().clone(),floorY:foot.getPosition().y};
  });
  hips.setPosition(hips.getPosition().x,.626,-.085);
  for(const {thigh,shin,foot,sign,restRotation,floorY} of legs){
    aimJoint(thigh,shin,new Vec3(sign*.105,-.145,1));
    const length=foot.getPosition().distance(shin.getPosition());
    const down=Math.max(-.998,(floorY-shin.getPosition().y)/length);
    const reach=Math.sqrt(Math.max(0,1-down*down));
    aimJoint(shin,foot,new Vec3(sign*.20*reach,down,-.98*reach));
    foot.setRotation(restRotation);
  }
  for(const [side,sign] of [['Left',1],['Right',-1]]){
    const upper=bone(side+'Arm'),fore=bone(side+'ForeArm'),hand=bone(side+'Hand');
    aimJoint(upper,fore,new Vec3(sign*.01,-1,.19));
    aimJoint(fore,hand,new Vec3(-sign*.25,-.85,.56));
  }
  const restSpine=spine.getLocalRotation().clone(),restNeck=neck.getLocalRotation().clone();
  const restHead=head.getLocalRotation().clone();
  const adjust=new Quat();
  const lapOffset=actor.getWorldTransform().clone().invert().transformPoint(new Vec3(0,.644,.135*scale));
  const torso=bone('Spine01');
  const hitHead=new Vec3(),speaker=new Vec3(),chest=new Vec3(),lap=new Vec3();
  const volumes=[
    [hitHead,.094,.154,.117],
    [chest,.198,.227,.103],
    [lap,.192,.117,.211]
  ];
  let time=0,look=0,jaw=0;
  function bend(joint,rest,x,y,z){
    adjust.setFromEulerAngles(x,y,z).mul(rest);
    joint.setLocalRotation(adjust);
  }
  function animate(dt,lookYaw,recoil,lineTime){
    time+=dt;
    look+=(Math.max(-47,Math.min(47,lookYaw))-look)*(1-Math.exp(-dt*3.1));
    const breathing=Math.sin(time*1.52),glance=Math.sin(time*.49)*4.5;
    const envelope=lineTime>=0?Math.min(1,lineTime*15)*(.43+.32*Math.sin(lineTime*31)+.17*Math.sin(lineTime*53)):0;
    jaw+=(envelope-jaw)*(1-Math.exp(-dt*19));
    bend(spine,restSpine,.8+breathing*.85-2.8*recoil,look*.12,-breathing*.40);
    bend(neck,restNeck,-2+breathing*.84-8*recoil+1.6*jaw,look*.80+glance,2*Math.sin(time*.54)+2*recoil);
    bend(head,restHead,1.15*jaw,0,-.7*Math.sin(time*.77));
    morph?.setWeight(0,jaw);
    head.getWorldTransform().transformPoint(headCenter,hitHead);
    head.getWorldTransform().transformPoint(voiceCenter,speaker);
    actor.getWorldTransform().transformPoint(lapOffset,lap);
    chest.copy(torso.getPosition()).lerp(torso.getPosition(),spine.getPosition(),.54);
  }
  return {animate,volumes,speaker};
}

async function createSuitGuest(app,root,seat,audio,caption){
  const config=SUIT_GUEST;
  const [rig,lines]=await Promise.all([
    createRiggedResident(app,config),
    fetch(config.voice+'replike.json').then(response=>{
      if(!response.ok)throw Error('Nedostaju replike gosta u odijelu.');
      return response.json();
    })
  ]);
  root.addChild(rig.root);
  rig.root.setPosition(seat.x,0,seat.z);
  rig.root.setEulerAngles(0,seat.yaw,0);
  rig.animate(0,0,0,-1);

  const player=new Audio(),delay=()=>8+Math.random()*11;
  let panner,remaining=4+Math.random()*4,pending=false,flinch=0,reactionKind='',kind='',line=-1;
  let busy=false,clip=0;
  const playing=()=>busy&&!player.paused&&!player.ended;
  player.addEventListener('ended',()=>{busy=false});
  function speak(group){
    const position=rig.speaker;
    panner??=audio.connectMedia(player,position,1.36);
    panner?.setPosition(position.x,position.y,position.z);
    kind=group;line=Math.floor(Math.random()*lines[group].length);
    const ticket=++clip;
    busy=true;
    player.src=config.voice+group+'-'+line+'.mp3';
    player.play().then(()=>{
      if(ticket===clip&&playing())caption(config.name,lines[group][line]);
    }).catch(()=>{if(ticket===clip)busy=false});
    remaining=delay();
  }
  return {
    id:config.id,yaw:seat.yaw,volumes:rig.volumes,
    react(action){
      flinch=1;reactionKind=action;
      if(busy)pending=true;else {pending=false;speak('reactions')}
    },
    update(dt,view,nearby){
      remaining-=dt;
      flinch=Math.max(0,flinch-dt*2.35);
      const {x,z}=rig.root.getPosition();
      const heading=Math.atan2(view.x-x,view.z-z)*180/Math.PI-seat.yaw;
      const look=nearby?(heading+540)%360-180:0;
      rig.animate(dt,look,flinch,playing()?player.currentTime:-1);
      if(busy){
        const {x,y,z}=rig.speaker;panner?.setPosition(x,y,z);
      }else if(pending){
        pending=false;speak('reactions');
      }else if(nearby&&remaining<=0)speak('idle');
    },
    stop(){
      clip++;busy=false;player.pause();pending=false;kind='';line=-1;remaining=delay();
    },
    status(){return {name:config.name,x:seat.x,z:seat.z,reactionKind,kind,line,playing:playing()}}
  };
}
