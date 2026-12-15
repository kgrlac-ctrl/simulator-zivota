(() => {
  'use strict';
  const $=s=>document.querySelector(s),el=id=>document.getElementById(id);
  const canvas=el('svijet'),menu=el('menu'),panel=el('panel'),hud=el('hud'),enter=el('enter');
  const D=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),angleDiff=(a,b)=>((a-b+540)%360+360)%360-180;
  const roomAt=(x,z)=>world.rooms.find(({rect:[x0,z0,x1,z1]})=>x>=x0&&x<=x1&&z>=z0&&z<=z1);
  const defaults={quality:'low',sensitivity:90,sound:true,captions:true,fps:false};
  let prefs={...defaults};try{Object.assign(prefs,JSON.parse(localStorage.getItem('stan04.postavke')||'{}'))}catch{}
  const qualityNames={low:'Niska',medium:'Srednja',high:'Visoka',auto:'Auto'};
  if(!(prefs.quality in qualityNames))prefs.quality='low';
  function save(){try{localStorage.setItem('stan04.postavke',JSON.stringify(prefs))}catch{}}
  const locations=[
    {id:'stan',name:'Stan',thumbnail:'assets/stan/novi/pogled-soba.jpg',entry:'soba',build:buildApartment,
      rooms:STAN_ROOMS,openings:STAN_OPENINGS,button:'Uđi u stan',
      lead:'Prošeći stanom. Igra počinje u spavaćoj sobi.',map:'Tlocrt stana',
      mapNote:'Iz hodnika se ulazi u spavaću sobu i u otvoreni prostor s kuhinjom, blagovaonicom i dnevnim boravkom.',
      sky:[.725,.785,.80]},
    {id:'kafici',name:'Kafići',thumbnail:'assets/kafici/ulaz.jpg',entry:'prilaz',build:buildCafes,
      rooms:CAFE_AREAS,openings:CAFE_OPENINGS,button:'Idi do kafića',
      lead:'Prošeći do Lapa, Millenniuma, McDonald’sa i SuperSporta.',map:'Tlocrt kafića',
      mapNote:'McDonald’s je preko puta terasa, a SuperSport je desno na prilazu. Pritisni E kod vrata.',
      sky:[.65,.78,.89]}
  ];
  const loadedLocations=new Map();
  let state='menu',selectedLocation=locations[0],activeLocation,activeRoom='',currentPanel='',app,camera,world,npc;
  let fallbackMouse=false,resScale=1,frames=0,frameSeconds=0,slowTime=0,fps=0,lastAction='',elapsed=0,captionLeft=0;
  const player={x:0,z:0,yaw:0,pitch:-4,step:0,bob:0};
  const keys=new Set();let target=null,resident=null,voice,shadow,guest,restaurant,clickActions,urination,media,lastClick=null;
  let seated=false,seatMove=null,standingView=null,tableView=null;
  const audio=createGameAudio(caption),hands=createHands(el('hands'));hands.visible(false);
  const boss=createDalijaBattle();
  const battleEnding=()=>boss.ending||restaurant?.ending;
  const svg=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"></use></svg>';
  function caption(speaker,line){if(!prefs.captions)return;const s=el('subtitles');s.querySelector('strong').textContent=speaker;s.querySelector('span').textContent=line;s.hidden=false;captionLeft=clamp(1.7+line.length*.047,2.1,7)}
  function selectLocation(location){
    selectedLocation=location;menu.dataset.location=location.id;
    $('.lead').textContent=location.lead;
    enter.querySelector('span').textContent=location.button;
    $('.map-button span').textContent=location.map;
    el('entry-status').textContent='';
    for(const button of el('locations').children)button.setAttribute('aria-pressed',String(button.dataset.location===location.id));
  }
  for(const location of locations){
    const btn=document.createElement('button');btn.className='room';btn.dataset.location=location.id;
    btn.innerHTML='<img src="'+location.thumbnail+'" alt=""><span>'+location.name+'</span><svg class="tick" aria-hidden="true"><use href="#i-check"/></svg>';
    btn.onclick=()=>selectLocation(location);el('locations').append(btn);
  }
  selectLocation(selectedLocation);
  function soundUI(){audio.mute(!prefs.sound);media?.setMuted(!prefs.sound);el('sound-check').checked=prefs.sound;el('sound').innerHTML=svg(prefs.sound?'sound':'muted')+'<span>Zvuk '+(prefs.sound?'uključen':'isključen')+'</span>';el('sound').setAttribute('aria-label',prefs.sound?'Isključi zvuk':'Uključi zvuk')}
  function flipSound(){prefs.sound=!prefs.sound;soundUI();save()}
  el('sound').onclick=flipSound;el('sound-check').onchange=flipSound;soundUI();
  function resize(){
    if(!app)return;
    const cap=prefs.quality==='high'?1920:prefs.quality==='medium'?1536:prefs.quality==='auto'?1440:1152;
    const ratio=Math.min(resScale,cap/innerWidth,cap/(innerHeight*1.35));
    app.graphicsDevice.maxPixelRatio=1;app.graphicsDevice.resizeCanvas(Math.max(320,Math.round(innerWidth*ratio)),Math.max(200,Math.round(innerHeight*ratio)));
    canvas.style.width='100%';canvas.style.height='100%';
  }
  function quality(){resScale={low:.78,medium:.95,high:Math.min(devicePixelRatio,1.3),auto:.84}[prefs.quality];resize();
    el('quality-note').textContent={low:'Manja razlučivost za integriranu grafiku.',medium:'Viša razlučivost za jasniju sliku.',high:'Najviša razlučivost prikaza.',auto:'Razlučivost se prilagođava brzini prikaza.'}[prefs.quality];
    for(const e of el('quality').children)e.setAttribute('aria-pressed',String(e.dataset.q===prefs.quality));
  }
  for(const [q,n] of Object.entries(qualityNames)){const e=document.createElement('button');e.textContent=n;e.dataset.q=q;e.onclick=()=>{prefs.quality=q;quality();save()};el('quality').append(e)}quality();
  el('sensitivity').value=prefs.sensitivity;el('sens-val').textContent=prefs.sensitivity+'%';el('sensitivity').oninput=e=>{prefs.sensitivity=Number(e.target.value);el('sens-val').textContent=prefs.sensitivity+'%';save()};
  el('captions').checked=prefs.captions;el('captions').onchange=e=>{prefs.captions=e.target.checked;if(!prefs.captions)el('subtitles').hidden=true;save()};
  el('show-fps').checked=prefs.fps;el('show-fps').onchange=e=>{prefs.fps=e.target.checked;el('fps').hidden=!prefs.fps;save()};el('fps').hidden=!prefs.fps;
  window.addEventListener('resize',resize);
  function drawMap(){
    const preview=state==='menu',location=preview?selectedLocation:activeLocation;
    const {rooms,openings}=location;
    el('map').querySelector('h2').textContent=location.map;
    el('map').querySelector('p').textContent=location.mapNote;
    const c=el('plan'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);c.setAttribute('aria-label',location.map);
    const [left,near,right,far]=[
      Math.min(...rooms.map(r=>r.rect[0])),Math.min(...rooms.map(r=>r.rect[1])),
      Math.max(...rooms.map(r=>r.rect[2])),Math.max(...rooms.map(r=>r.rect[3]))
    ];
    const sc=Math.min(43,420/(right-left),458/(far-near)),px=x=>58+(x-left)*sc,pz=z=>41+(z-near)*sc;
    for(const r of [...rooms].reverse()){
      const [x0,z0,x1,z1]=r.rect,current=(preview?location.entry:activeRoom)===r.id;
      g.fillStyle=current?'#65543c':'#353a30';g.strokeStyle='#c3b9a2';g.lineWidth=3;
      g.fillRect(px(x0),pz(z0),(x1-x0)*sc,(z1-z0)*sc);g.strokeRect(px(x0),pz(z0),(x1-x0)*sc,(z1-z0)*sc);
    }
    g.lineWidth=6;g.strokeStyle='#4b4d40';for(const [x,z,x2,z2] of openings){g.beginPath();g.moveTo(px(x),pz(z));g.lineTo(px(x2),pz(z2));g.stroke()}
    const legendStep=rooms.length>7?29:37,legendTop=rooms.length>7?125:169;
    g.font='18px DM, sans-serif';
    for(const [i,r] of rooms.entries()){
      const [x0,z0,x1,z1]=r.rect,[cx,cz]=r.mapPoint||[(x0+x1)/2,(z0+z1)/2],x=px(cx),z=pz(cz);
      g.fillStyle='#edc182';g.beginPath();g.arc(x,z,13,0,Math.PI*2);g.fill();g.textAlign='center';
      g.fillStyle='#24261e';g.fillText(i+1,x,z+6);g.textAlign='left';g.fillStyle='#e7e5d7';g.fillText((i+1)+'.  '+r.name,505,legendTop+i*legendStep);
    }
    if(!preview){g.fillStyle='#b9db9a';g.beginPath();g.arc(px(player.x),pz(player.z),6,0,Math.PI*2);g.fill()}
  }
  function showPanel(id){currentPanel=id;document.querySelectorAll('.panel-section').forEach(e=>e.hidden=e.id!==id);if(!panel.open)panel.showModal();if(id==='map')drawMap();el('close').focus()}
  function closePanel(){if(state==='paused'){if(['predah','boss-intro','manager-intro'].includes(currentPanel))resume();else showPanel('predah')}else panel.close()}
  el('close').onclick=closePanel;panel.addEventListener('cancel',e=>{e.preventDefault();closePanel()});panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel()}});
  document.querySelectorAll('[data-panel]').forEach(e=>e.onclick=()=>showPanel(e.dataset.panel));
  function circleBox(x,z,r,o){const dx=Math.max(Math.abs(x-o.x)-o.w/2,0),dz=Math.max(Math.abs(z-o.z)-o.d/2,0);return dx*dx+dz*dz<r*r}
  function doorNear(x,z,d,r,t=d.t){
    const a=(d.base+d.swing*t)*D,dx=Math.cos(a),dz=-Math.sin(a),s=clamp((x-d.x)*dx+(z-d.z)*dz,0,d.w);
    return Math.hypot(x-d.x-dx*s,z-d.z-dz*s)<r+.042;
  }
  function pass(x,z,r,feet=0,height=1.73,skipDoors=false){
    if(!roomAt(x,z))return false;
    for(const s of world.solids)if(feet+height>s.lo+.004&&feet<s.hi-.006&&circleBox(x,z,r,s))return false;
    return skipDoors||!world.doors.some(d=>doorNear(x,z,d,r));
  }
  function pathTo(x,z,gx,gz,skipDoors=false,avoid=null,blocked=null){
    const {rooms}=world,step=.27,ox=Math.min(...rooms.map(r=>r.rect[0])),oz=Math.min(...rooms.map(r=>r.rect[1]));
    const w=2+Math.ceil((Math.max(...rooms.map(r=>r.rect[2]))-ox)/step);
    const h=2+Math.ceil((Math.max(...rooms.map(r=>r.rect[3]))-oz)/step);
    const ix=v=>Math.round((v-ox)/step),iz=v=>Math.round((v-oz)/step);
    const s=iz(z)*w+ix(x),prev=new Int16Array(w*h).fill(-1),q=[s];
    let dest=iz(gz)*w+ix(gx);
    if(s<0||s>=prev.length||dest<0||dest>=prev.length||blocked?.(gx,gz))return [];
    if(skipDoors&&!pass(ox+(dest%w)*step,oz+Math.floor(dest/w)*step,.235,0,1.73,true)){
      const nearest=[dest-1,dest+1,dest-w,dest+w].find(n=>n>=0&&n<prev.length&&
        pass(ox+(n%w)*step,oz+Math.floor(n/w)*step,.235,0,1.73,true));
      if(nearest!==undefined)dest=nearest;
    }
    prev[s]=s;
    for(let i=0;i<q.length;i++){const cur=q[i];if(cur===dest)break;
      for(const delta of [-1,1,-w,w]){const n=cur+delta;if(n<0||n>=prev.length||prev[n]!==-1||Math.abs(delta)===1&&Math.floor(n/w)!==Math.floor(cur/w))continue;const nx=ox+(n%w)*step,nz=oz+Math.floor(n/w)*step;
        if(!blocked?.(nx,nz)&&(!avoid||Math.hypot(nx-avoid.x,nz-avoid.z)>=.50)&&pass(nx,nz,.235,0,1.73,skipDoors)){prev[n]=cur;q.push(n)}
      }
    }
    if(prev[dest]===-1)return [];const path=[];for(let n=dest;n!==s;n=prev[n])path.push([ox+n%w*step,oz+Math.floor(n/w)*step]);return path.reverse();
  }
  // The slot behind the bookshelf and its opening by the mirror. The
  // shelves' front, the window-side seating and the TV aisle stay open.
  function inBookshelfPocket(x,z){
    return z<1.53&&((x<-3.32&&z>=-1.60)||(x<-3.06&&z>=.38));
  }
  function cornerExitPath(x,z){
    const exit=[-2.85,.89],opening=[-3.54,.83];
    // The slot between the back of the shelf and the wall is narrower
    // than one cell of the apartment pathfinder, even when it is passable.
    const routes=[[exit],[opening,exit],[[-3.563,z],[-3.563,.80],exit]];
    for(const route of routes){
      let px=x,pz=z,clear=true;
      for(const [nx,nz] of route){
        const samples=Math.max(1,Math.ceil(Math.hypot(nx-px,nz-pz)/.035));
        for(let i=1;i<=samples;i++){
          if(!pass(px+(nx-px)*i/samples,pz+(nz-pz)*i/samples,.217)){
            clear=false;
            break;
          }
        }
        if(!clear)break;
        px=nx;pz=nz;
      }
      if(clear)return route;
    }
    return [];
  }
  function leaveBookshelfPocket(g,dt){
    if(!g.cornerExit?.length)g.cornerExit=cornerExitPath(g.x,g.z);
    g.path=[];
    while(g.cornerExit.length&&Math.hypot(g.x-g.cornerExit[0][0],g.z-g.cornerExit[0][1])<.001)g.cornerExit.shift();
    if(!g.cornerExit.length)return g.yaw;
    const [x,z]=g.cornerExit[0],dx=x-g.x,dz=z-g.z,length=Math.hypot(dx,dz);
    const distance=Math.min(length,.73*dt);
    const nx=g.x+dx/length*distance,nz=g.z+dz/length*distance;
    const playerGap=Math.hypot(nx-player.x,nz-player.z);
    if(playerGap<.43&&playerGap<=Math.hypot(g.x-player.x,g.z-player.z))return g.yaw;
    if(!pass(nx,nz,.217)){g.cornerExit=[];return g.yaw}
    g.x=nx;g.z=nz;g.walking=distance>0;
    if(distance===length)g.cornerExit.shift();
    return Math.atan2(dx,dz)/D;
  }
  function walkNPC(dt){
    const g=resident,dx=player.x-g.x,dz=player.z-g.z,dist=Math.hypot(dx,dz);let facing=g.yaw;
    g.wait-=dt;g.reaction=Math.max(0,g.reaction-dt*(g.reactionKind==='udarac'?1.86:1.04));g.walking=false;
    if(boss.fighting){
      facing=boss.move(dt,g,player,bossNavigation);
      poseNPC(dt,facing,Math.atan2(player.x-g.x,player.z-g.z)/D,dist,1.47);
      return;
    }
    const avoidCorner=g.id==='dalija'?inBookshelfPocket:null;
    if(avoidCorner&&(avoidCorner(g.x,g.z)||g.cornerExit?.length)){
      facing=leaveBookshelfPocket(g,dt);
      poseNPC(dt,facing,Math.atan2(dx,dz)/D,dist,.86);
      return;
    }
    if(g.retreat>0){
      g.retreat=Math.max(0,g.retreat-dt);
      const away=Math.atan2(-dx,-dz);
      for(const turn of [0,.55,-.55,1.12,-1.12,1.58,-1.58]){
        const a=away+turn,x=g.x+Math.sin(a)*dt*1.35,z=g.z+Math.cos(a)*dt*1.35;
        if(!avoidCorner?.(x,z)&&pass(x,z,.22)&&Math.hypot(x-player.x,z-player.z)>.41){
          g.x=x;g.z=z;facing=a/D;g.walking=true;break;
        }
      }
    }else if(g.wait<=0&&!g.path.length){const spots=[...g.visits];while(spots.length&&!g.path.length){const [x,z]=spots.splice(Math.floor(Math.random()*spots.length),1)[0];if(Math.hypot(g.x-x,g.z-z)>1.2)g.path=pathTo(g.x,g.z,x,z,false,null,avoidCorner)}g.wait=g.path.length?0:2}
    if(g.retreat===0&&g.wait<=0&&g.path.length&&dist>.79){
      const [x,z]=g.path[0],vx=x-g.x,vz=z-g.z,len=Math.hypot(vx,vz),s=Math.min(len,.73*dt);
      if(len<.024){g.path.shift();if(!g.path.length)g.wait=2.3+Math.random()*4.1}
      else{
        const nx=g.x+vx/len*s,nz=g.z+vz/len*s;
        if(!avoidCorner?.(nx,nz)&&pass(nx,nz,.217)){g.x=nx;g.z=nz;facing=Math.atan2(vx,vz)/D;g.walking=true}
        else{g.path=[];g.wait=.6}
      }
    }
    const toPlayer=Math.atan2(dx,dz)/D;if(!g.walking&&dist<4.2)facing=toPlayer;
    poseNPC(dt,facing,toPlayer,dist,g.retreat>0?1.32:.86);
  }
  function poseNPC(dt,facing,toPlayer,dist,speed){
    const g=resident;
    g.yaw+=angleDiff(facing,g.yaw)*Math.min(1,dt*4.8);npc.root.setPosition(g.x,0,g.z);npc.root.setEulerAngles(0,g.yaw,0);
    shadow.setPosition(g.x,.035,g.z);npc.animate(dt,{walking:g.walking,speed,lookYaw:dist<4.4?angleDiff(toPlayer,g.yaw):0,
      reaction:g.reaction,reactionKind:g.reactionKind,reactionSide:g.reactionSide});
  }
  const bossNavigation={pass,roomAt,pathTo(x,z,gx,gz,avoid){
    return pathTo(x,z,gx,gz,world.doors.some(d=>!d.open),avoid);
  },openDoor(x,z){
    const door=world.doors.find(d=>!d.open&&doorNear(x,z,d,.218));
    if(door){door.open=true;audio.effect('door')}
  }};
  function movePlayer(dt){
    let f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),s=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
    const running=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=running?3.65:1.75,len=Math.hypot(f,s)||1;f/=len;s/=len;
    if(keys.has('ArrowLeft'))player.yaw+=dt*95;if(keys.has('ArrowRight'))player.yaw-=dt*95;
    if(keys.has('ArrowUp'))player.pitch=clamp(player.pitch+dt*80,-88,88);if(keys.has('ArrowDown'))player.pitch=clamp(player.pitch-dt*80,-88,88);
    const yaw=player.yaw*D,dx=(s*Math.cos(yaw)-f*Math.sin(yaw))*speed*dt,dz=(-f*Math.cos(yaw)-s*Math.sin(yaw))*speed*dt;
    const oldX=player.x,oldZ=player.z;
    const free=(x,z)=>{
      if(!pass(x,z,.205))return false;
      if(!resident)return true;
      const gap=Math.hypot(x-resident.x,z-resident.z);if(gap>.43)return true;
      if(!dx&&!dz)return false;
      // The roommate yields in narrow passages when the player walks into him.
      const away=Math.atan2(resident.z-z,resident.x-x),nudge=Math.max(.012,.445-gap);
      for(const turn of [0,.9,-.9,1.5,-1.5]){
        const nx=resident.x+Math.cos(away+turn)*nudge,nz=resident.z+Math.sin(away+turn)*nudge;
        if(!boss.fighting&&resident.id==='dalija'&&inBookshelfPocket(nx,nz))continue;
        if(pass(nx,nz,.21)){resident.x=nx;resident.z=nz;resident.path=[];resident.wait=.8;return true}
      }
      return false;
    };
    if(free(player.x+dx,player.z))player.x+=dx;if(free(player.x,player.z+dz))player.z+=dz;
    const travel=Math.hypot(player.x-oldX,player.z-oldZ);
    player.step+=travel;player.bob+=travel*6.7;if(player.step>(running?.87:.65)){audio.effect(running?'run':'step');player.step=0}
    const bounce=travel?Math.sin(player.bob)*.018:0;
    camera.setPosition(player.x,1.60+bounce,player.z);camera.setEulerAngles(player.pitch,player.yaw,0);
    hands.update(dt,travel>0?(running?1:.6):0);
  }
  function lineOfSight(end,ignore){
    const p=camera.getPosition(),dx=end.x-p.x,dy=end.y-p.y,dz=end.z-p.z,dist=Math.hypot(dx,dy,dz);
    for(let t=.10;t<dist-.16;t+=.095){const k=t/dist,x=p.x+dx*k,y=p.y+dy*k,z=p.z+dz*k;
      for(const o of world.solids){if(o===ignore||o.w>.18&&o.d>.18)continue;if(y>o.lo&&y<o.hi&&Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2)return false}
      if(world.doors.some(d=>d!==ignore&&doorNear(x,z,d,.012)))return false;
    }return true;
  }
  const npcTarget={r:.39,label:()=>`Razgovaraj · ${resident.name}`,act:()=>{resident.wait=5;voice.idle(npc.root.getPosition(),boss.fighting);lastAction='razgovor'}};
  function aim(){
    const p=camera.getPosition(),v=camera.forward;let best=null,score=Infinity;
    if(resident){npcTarget.x=resident.x;npcTarget.z=resident.z;npcTarget.y=1.37*resident.scale;}
    for(let i=0;i<world.items.length+(resident?1:0);i++){const t=world.items[i]||npcTarget;
      if(t.door){
        const d=t.door,a=(d.base+d.swing*d.t)*D;
        if(d.aim)Object.assign(t,d.aim);
        else {t.x=d.x+.69*d.w*Math.cos(a);t.y=1.27;t.z=d.z-.69*d.w*Math.sin(a)}
      }
      const x=t.x-p.x,y=t.y-p.y,z=t.z-p.z,d=Math.hypot(x,y,z),along=x*v.x+y*v.y+z*v.z;if(d>2.42||along<=0)continue;
      const miss=Math.sqrt(Math.max(0,d*d-along*along));if(miss>t.r+.04||miss/Math.max(.7,along)>.48||!lineOfSight(t,t.door))continue;
      const rank=miss/t.r+d*.15;if(rank<score){score=rank;best=t}
    }
    target=best;const hint=el('interact');hint.hidden=!best;el('crosshair').classList.toggle('active',!!best);if(best)hint.querySelector('span').textContent=best.label();
  }
  function action(kind){
    if(kind==='beer'&&boss.fighting){
      if(!boss.startDrink(keys.has('Space')||urination.status().flowing,seconds=>hands.play(kind,seconds)))return false;
      urination.clearStream();
    }else if(!hands.play(kind))return false;
    lastAction=kind;
    if(kind==='beer')audio.effect('gulp');if(kind==='smoke')audio.effect('ignite');
    return true;
  }
  function clickResult(kind, hit, guestId, surface){
    if(hit==='staff'){
      lastClick={kind,hit,surface};
      if(kind==='pljuvanje')restaurant.spit(surface);
      return;
    }
    lastClick=guestId?{kind,hit,guest:guestId}:{kind,hit};
    if(guestId){guest.react(kind);return}
    if(hit!=='resident')return;
    reactNpc(kind);
    voice.react(npc.root.getPosition(),boss.fighting);
  }
  function reactNpc(kind){
    const side=(player.x-resident.x)*Math.cos(resident.yaw*D)-(player.z-resident.z)*Math.sin(resident.yaw*D);
    resident.reactionSide=side>=0?-1:1;
    resident.reactionKind=kind;resident.reaction=1;resident.wait=kind==='udarac'?2.8:3.5;
  }
  function urineHit(speak,guestId){
    if(guestId){if(speak)guest.react('mokrenje');return}
    if(boss.fighting){
      if(speak)voice.react(npc.root.getPosition(),true);
      return;
    }
    if(resident.retreat<=0){
      resident.retreat=.72;
      resident.path=[];
    }
    if(speak||resident.reaction<.18)reactNpc('mokrenje');
    if(speak)voice.react(npc.root.getPosition());
  }
  function currentView(){
    return {p:camera.getPosition().clone(),yaw:camera.getEulerAngles().y,pitch:camera.getEulerAngles().x};
  }
  function setView(view){
    camera.setPosition(view.p);camera.setEulerAngles(view.pitch,view.yaw,0);
  }
  function viewToward(p,target){
    const to=target.clone().sub(p);
    return {p,yaw:Math.atan2(-to.x,-to.z)/D,pitch:Math.atan2(to.y,Math.hypot(to.x,to.z))/D};
  }
  function nextSugar(){return world.sugarLines.find(({line})=>line.enabled)}
  function tableHint(){
    el('hint').textContent=nextSugar()?'E  ·  Sljedeća linija   |   Esc  ·  Ustani':'E / Esc  ·  Ustani';
  }
  function useSugar(){
    const sugar=nextSugar();
    if(!sugar){tableHint();return}
    const point=new pc.Vec3(sugar.x,sugar.y,sugar.z);
    const near=viewToward(new pc.Vec3(sugar.x+.02,.926,sugar.z+.15),point);
    el('hint').textContent='Esc  ·  Ustani';
    seatMove={from:tableView,to:near,t:0,seconds:.56,done:()=>{
      audio.effect('sniff');
      seatMove={from:near,to:near,t:0,seconds:.26,done:()=>{
        seatMove={from:near,to:tableView,t:0,seconds:.43,done:()=>{
          sugar.line.enabled=false;lastAction='šećer';tableHint();
        }};
      }};
    }};
  }
  function takeSeat(kind){
    if(seated||seatMove)return;
    if(boss.drinking){boss.cancelDrink();hands.cancel('beer')}
    seated=kind;standingView={p:camera.getPosition().clone(),yaw:player.yaw,pitch:player.pitch};
    keys.clear();urination.stop();
    if(kind==='laptop'){
      const end=viewToward(new pc.Vec3(...world.laptopSeat),world.laptopScreen.getPosition());
      seatMove={from:standingView,to:end,t:0};
      media.setSeated(true);el('hint').textContent='E / Esc  ·  Ustani';
    }else{
      tableView=viewToward(new pc.Vec3(...world.tableSeat),new pc.Vec3(2.56,.795,.43));
      seatMove={from:standingView,to:tableView,t:0,done:useSugar};
      el('hint').textContent='Esc  ·  Ustani';
    }
    hands.visible(false);el('hands').hidden=true;el('interact').hidden=true;
    el('crosshair').hidden=true;
    // Esc is reserved by Chrome while pointer lock is active. Release the
    // lock while seated, then reacquire it from the stand-up key gesture.
    if(document.pointerLockElement)document.exitPointerLock();
  }
  function leaveSeat(immediately=false){
    if(!seated)return;
    if(seated==='laptop')media.setSeated(false);
    seated=false;keys.clear();
    if(immediately){setView(standingView);seatMove=null;}
    else {
      seatMove={from:currentView(),to:standingView,t:0};
      lock();canvas.focus();
    }
    el('crosshair').hidden=false;
    showHint();
  }
  function moveSeatedCamera(dt){
    if(!seatMove)return;
    const {from,to,seconds=.36,done}=seatMove;
    seatMove.t=Math.min(1,seatMove.t+dt/seconds);
    const s=seatMove.t**2*(3-2*seatMove.t);
    setView({p:new pc.Vec3().lerp(from.p,to.p,s),pitch:from.pitch+(to.pitch-from.pitch)*s,
      yaw:from.yaw+angleDiff(to.yaw,from.yaw)*s});
    if(seatMove.t===1){
      seatMove=null;
      if(!seated){hands.visible(true);el('hands').hidden=false;}
      done?.();
    }
  }
  const context={sound:name=>audio.effect(name),note:text=>caption('',text),beer:()=>action('beer'),smoke:()=>action('smoke'),
    laptop:()=>takeSeat('laptop'),table:()=>takeSeat('table'),radio:()=>media.toggleRadio()};
  function frame(dt){
    if(state!=='playing')return;const measured=Math.min(.40,dt);dt=Math.min(.070,dt);elapsed+=dt;
    if(boss.ending){
      if(boss.tick(dt,measured)==='normal'){restoreResident();showHint()}
      return;
    }
    if(restaurant?.ending){
      if(restaurant.tickResult(measured))showHint();
      return;
    }
    for(const d of world.doors){const next=clamp(d.t+(d.open?1:-1)*dt*2,0,1);if(next!==d.t&&!doorNear(player.x,player.z,d,.20,next)&&!(resident&&doorNear(resident.x,resident.z,d,.22,next))){d.t=next;d.leaf.setEulerAngles(0,d.base+d.swing*d.t,0)}}
    // Short substeps preserve wall contact at lower frame rates.
    if(!seated&&!seatMove){
      const steps=Math.ceil(dt/.026)||1;
      for(let i=0;i<steps;i++)movePlayer(dt/steps);
      aim();
    }else moveSeatedCamera(dt);
    if(resident){
      walkNPC(dt);
      const close=Math.hypot(player.x-resident.x,player.z-resident.z)<4.4;
      if(boss.fighting)boss.mouthPose(npc.headMatrix());
      voice.update(dt,npc.root.getPosition(),close&&lineOfSight({x:resident.x,y:1.43*resident.scale,z:resident.z}),boss.fighting);
    }
    if(guest){
      const position=guest.volumes[0][0];
      guest.update(dt,player,Math.hypot(player.x-position.x,player.z-position.z)<4.4&&lineOfSight(position));
    }
    const area=roomAt(player.x,player.z);
    if(voice||guest||world.pedestrians||restaurant&&area?.id==='mcdonalds'||media.isRadioOn())audio.placeListener(camera);
    restaurant?.update(dt,player,area?.id==='mcdonalds',clickActions.trace);
    world.pedestrians?.update(dt,player);
    media.update();clickActions.update(dt);
    urination.update(dt,!seated&&!seatMove&&!boss.drinking&&keys.has('Space'),
      boss.fighting?boss.aimRange(camera):undefined,boss.fighting?boss.contact:undefined);
    if(boss.tick(dt,measured)==='result'){
      keys.clear();urination.clearStream();hands.cancel('beer');voice.stop();guest?.stop();el('subtitles').hidden=true;
    }
    if(restaurant?.ending){
      keys.clear();clickActions.clearProjectiles();urination.clearStream();el('subtitles').hidden=true;
    }
    if(area&&area.id!==activeRoom){
      const restaurantChange=activeRoom==='mcdonalds'||area.id==='mcdonalds';
      activeRoom=area.id;el('room-tag').querySelector('span').textContent=area.name;
      if(restaurantChange)showHint();
    }
    if(captionLeft>0){captionLeft-=dt;if(captionLeft<=0)el('subtitles').hidden=true}
    frames++;frameSeconds+=measured;slowTime+=measured;
    if(frameSeconds>=1){fps=Math.round(frames/frameSeconds);el('fps').textContent=fps+' sl./s';frames=0;frameSeconds=0}
    if(prefs.quality==='auto'&&slowTime>3){slowTime=0;const next=clamp(resScale+(fps<30?-.09:fps>43?.045:0),.48,1);if(next!==resScale){resScale=next;resize()}}
  }
  function init(){
    if(!window.pc)throw Error('Nedostaje lokalni PlayCanvas.');
    app=new pc.Application(canvas,{graphicsDeviceOptions:{antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false}});
    app.autoRender=false;app.scene.ambientLight=new pc.Color(.92,.925,.93);app.scene.gammaCorrection=pc.GAMMA_SRGB;app.scene.toneMapping=pc.TONEMAP_LINEAR;
    camera=new pc.Entity('Pogled');camera.addComponent('camera',{fov:67,nearClip:.055,farClip:48,clearColor:new pc.Color(.725,.785,.80)});app.root.addChild(camera);
    const sun=new pc.Entity('Svjetlo prozora');sun.addComponent('light',{type:'directional',color:new pc.Color(1,.955,.89),intensity:.72,castShadows:false});sun.light.mask=1;sun.setEulerAngles(-54,24,0);app.root.addChild(sun);
    resize();app.on('update',frame);app.start();
  }
  async function activateLocation(location){
    if(!app)init();
    let scene=loadedLocations.get(location.id);
    if(!scene){
      const root=new pc.Entity(location.name);
      root.enabled=false;app.root.addChild(root);
      try{
        const world={...await location.build(app,root),root,rooms:location.rooms};
        const media=await createApartmentMedia(app,audio,world,context.note);
        const [character,guest,restaurant,pedestrians]=await Promise.all([
          world.resident?loadResident(root,world.resident):{},
          world.guestSeat?createSuitGuest(app,root,world.guestSeat,audio,caption):null,
          world.restaurant?createRestaurantStaff(app,root,world.restaurant,audio,caption):null,
          location.id==='kafici'?createCafePedestrians(app,world,audio,caption):null
        ]);
        if(pedestrians)world.pedestrians=pedestrians;
        const clickActions=createClickActions(app,world,camera,character.resident,hands,audio,clickResult,location.id==='stan'?boss:null,guest,restaurant);
        const urination=createUrination(app,camera,clickActions.trace,audio,urineHit,root);
        scene={world,media,clickActions,urination,guest,restaurant,...character};
        loadedLocations.set(location.id,scene);
      }catch(error){root.destroy();throw error}
    }
    if(world)world.root.enabled=false;
    ({world,media,clickActions,urination,resident,npc,voice,shadow,guest,restaurant}=scene);
    world.root.enabled=true;activeLocation=location;app.apartmentMedia=media;
    camera.camera.clearColor=new pc.Color(...location.sky);
    media.setMuted(!prefs.sound);
  }
  async function loadResident(root,{definition,x,z,visits}){
    const resident={id:definition.id,name:definition.name,x,z,yaw:5,wait:2.4,path:[],visits,reaction:0,reactionKind:'',reactionSide:1,walking:false,retreat:0,
      scale:definition.scale??1,hitWidth:definition.hitWidth??1};
    const createVoice=definition.createVoice||createIgiVoice;
    const [npc,voice]=await Promise.all([createRiggedResident(app,definition),createVoice(definition,audio,caption)]);
    root.addChild(npc.root);
    npc.root.setPosition(x,0,z);
    const img=document.createElement('canvas');img.width=img.height=64;const g=img.getContext('2d'),grad=g.createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,'rgba(40,29,17,.50)');grad.addColorStop(.48,'rgba(40,29,17,.29)');grad.addColorStop(1,'rgba(40,29,17,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);
    const tex=new pc.Texture(app.graphicsDevice,{width:64,height:64});tex.setSource(img);
    const mat=new pc.StandardMaterial();mat.diffuseMap=tex;mat.opacityMap=tex;mat.opacityMapChannel='a';mat.blendType=pc.BLEND_NORMAL;mat.depthWrite=false;mat.useLighting=false;mat.update();
    const shadow=new pc.Entity('Sjena cimera');shadow.addComponent('render',{type:'plane',material:mat,castShadows:false});shadow.setLocalScale(.85,1,.61);root.addChild(shadow);
    return {resident,npc,voice,shadow};
  }
  function lock(){
    fallbackMouse=false;
    try{const p=canvas.requestPointerLock();if(p?.catch)p.catch(()=>fallbackMouse=true)}catch{fallbackMouse=true}
  }
  const fallbackHint='Srednja tipka + miš za pogled · H za komande';
  const canStartBoss=()=>activeLocation?.id==='stan'&&resident?.id==='dalija'&&npc.headMatrix&&!boss.fighting&&!boss.ending;
  const canStartManager=()=>restaurant&&activeRoom==='mcdonalds'&&!restaurant.fighting&&!restaurant.ending;
  function showHint(){
    if(seated)return;
    el('hint').textContent=(fallbackMouse?fallbackHint:'H  ·  Komande')+(canStartBoss()||canStartManager()?'  |  Enter  ·  Boss bitka':'');
  }
  function restoreResident(){
    if(!resident)return;
    resident.path=[];resident.wait=2.4;resident.retreat=0;resident.reaction=0;resident.reactionKind='';resident.walking=false;
    resident.cornerExit=[];
    voice.stop();
  }
  function startBoss(){
    if(state!=='paused'||currentPanel!=='boss-intro'||!canStartBoss())return;
    hands.cancel();urination.clearStream();restoreResident();
    boss.start(world.rooms,pass);
    resume();
  }
  function startManager(){
    if(state!=='paused'||currentPanel!=='manager-intro'||!canStartManager())return;
    clickActions.clearProjectiles();restaurant.start();resume();
  }
  function playUI(){state='playing';menu.hidden=true;hud.hidden=false;el('hands').hidden=false;hands.visible(true);showHint();audio.pause(false);media.pause(false);app.autoRender=true;app.renderNextFrame=true;canvas.focus()}
  enter.onclick=async()=>{
    if(state!=='menu')return;
    const location=selectedLocation;state='loading';audio.unlock();lock();enter.disabled=true;
    enter.querySelector('span').textContent='Ulazak…';el('entry-status').textContent='Učitavanje lokacije…';
    try{await activateLocation(location);
      const [x,z,yaw]=location.rooms.find(r=>r.id===location.entry).spawn;Object.assign(player,{x,z,yaw,pitch:-5,step:0,bob:0});
      if(resident)resident.wait=2.4;
      activeRoom='';keys.clear();playUI();frame(.001);
      if(!document.pointerLockElement)lock();el('entry-status').textContent='';
    }catch(error){console.error(error);state='menu';document.exitPointerLock?.();el('entry-status').textContent='Lokacija se nije učitala. Provjeri je li u Chromeu uključeno grafičko ubrzanje pa ponovno učitaj igru.'}
    finally{enter.disabled=false;enter.querySelector('span').textContent=location.button}
  };
  function pause(id='predah'){if(state!=='playing'||battleEnding())return;state='paused';keys.clear();leaveSeat(true);seatMove=null;urination.stop();media.pause(true);voice?.stop();guest?.stop();world.pedestrians?.stop();restaurant?.stop();audio.pause(true);app.autoRender=false;hands.visible(false);el('hands').hidden=true;hud.hidden=true;if(document.pointerLockElement)document.exitPointerLock();el('pause-place').textContent=world.rooms.find(r=>r.id===activeRoom)?.name||'';showPanel(id)}
  function resume(){if(state!=='paused')return;lock();audio.unlock();panel.close();playUI()}
  el('resume').onclick=resume;el('pause').onclick=()=>pause();
  el('boss-start').onclick=startBoss;
  el('manager-start').onclick=startManager;
  el('home').onclick=()=>{if(boss.fighting){hands.cancel('beer');boss.reset();restoreResident()}restaurant?.reset();state='menu';panel.close();menu.hidden=false;hud.hidden=true;el('hands').hidden=true;el('subtitles').hidden=true;hands.visible(false);media.reset();audio.pause(true);app.autoRender=false;clickActions.reset();urination.reset();for(const {line} of world.sugarLines||[])line.enabled=true;if(resident)resident.retreat=0;lastClick=null;enter.focus()};
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&state==='playing'&&!seated&&!seatMove&&!fallbackMouse){
    if(battleEnding())fallbackMouse=true;else pause();
  }});
  document.addEventListener('pointerlockerror',()=>{fallbackMouse=true;showHint()});
  window.addEventListener('blur',()=>{keys.clear();pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  document.addEventListener('mousemove',e=>{if(state!=='playing'||battleEnding()||seated||seatMove||(!document.pointerLockElement&&!(fallbackMouse&&e.buttons===4)))return;
    player.yaw=(player.yaw-e.movementX*.00165*prefs.sensitivity)%360;player.pitch=clamp(player.pitch-e.movementY*.00165*prefs.sensitivity,-88,88)});
  document.addEventListener('contextmenu',e=>{if(state==='playing')e.preventDefault()});
  canvas.addEventListener('mousedown',e=>{
    if(state!=='playing'||battleEnding()||seated||seatMove)return;
    if(e.button===0&&clickActions.punch()){lastAction='udarac';lastClick=null;}
    if(e.button===2&&clickActions.spit()){lastAction='pljuvanje';lastClick=null;}
    if(e.button===1||e.button===2)e.preventDefault();
  });
  document.addEventListener('keydown',e=>{
    const topBattleIntro=state==='paused'&&['boss-intro','manager-intro'].includes(currentPanel);
    if(e.key==='Enter'&&(topBattleIntro||state==='playing'&&(canStartBoss()||canStartManager()))){
      e.preventDefault();
      if(!e.repeat){
        if(topBattleIntro){if(currentPanel==='boss-intro')startBoss();else startManager()}
        else pause(canStartBoss()?'boss-intro':'manager-intro');
      }
      return;
    }
    if(state!=='playing'||battleEnding())return;
    if(seated||seatMove){
      if(!e.ctrlKey&&!e.metaKey)e.preventDefault();
      if(!e.repeat&&seated){
        if(e.code==='Escape')leaveSeat();
        if(e.code==='KeyE'){
          if(seated==='laptop')leaveSeat();
          else if(!seatMove){if(nextSugar())useSugar();else leaveSeat()}
        }
      }
      if(!e.repeat&&seated&&(e.code==='KeyF'||e.code==='KeyR')){media.swear();lastAction='psovka';}
      return;
    }
    if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;
    switch(e.code){
      case 'Space':lastAction='mokrenje';break;
      case 'KeyE':if(target){lastAction=target.label();target.act(context)}break;
      case 'KeyB':action('beer');break;case 'KeyC':action('smoke');break;
      case 'KeyF':case 'KeyR':media.swear();lastAction='psovka';break;
      case 'KeyH':pause('controls');break;case 'Escape':pause();break;
    }
  });document.addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(state==='playing'&&e.code==='Space'){
      e.preventDefault();
      urination.stop();
    }
  });
  // Read-only diagnostics support repeatable checks on the target laptop.
  window.stanStatus=()=>({state,location:activeLocation?.id,room:activeRoom,player:{...player},resident:resident?{name:resident.name,x:resident.x,z:resident.z,walking:resident.walking,reaction:resident.reaction,reactionKind:resident.reactionKind,retreat:resident.retreat,voice:voice?.status()}:null,seated:!!seated,seatKind:seated||null,
    guest:guest?.status()??null,restaurant:restaurant?.status()??null,sugarRemaining:world?.sugarLines?.filter(({line})=>line.enabled).length,
    media:media?.status(),lastAction,lastClick,clickEffects:clickActions?.status(),urination:urination?.status(),boss:boss.status(),target:target?.label(),fps,quality:prefs.quality,resolution:app?[canvas.width,canvas.height]:null,doors:world?.doors.map(d=>({open:d.open,t:d.t})),drawCalls:app?.stats.drawCalls.total,
    pedestrians:world?.pedestrians?.status()??[]});
})();
