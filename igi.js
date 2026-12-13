// Model, motion and voice live together so the resident can be placed in any
// level by reusing this definition and supplying a spawn and patrol points.
window.IGI = {
  id:'igi',
  name:'Igi',
  model:'assets/igi/igi.glb',
  motion:'assets/igi/hod.json',
  voice:'assets/igi/glas/'
};

window.createIgiVoice = async function createIgiVoice(definition,audio,caption){
  const lines=await fetch(definition.voice+'replike.json').then(r=>{
    if(!r.ok)throw Error('Nedostaju replike lika.');
    return r.json();
  });
  let player,panner,remaining=6+Math.random()*5,last=-1,playing=-1,order=[];
  const delay=()=>10+Math.random()*15;
  function speak(index,position){
    if(!player){player=new Audio();panner=audio.connectMedia(player,position,1.4);}
    player.pause();
    panner?.setPosition(position.x,position.y,position.z);
    playing=index;
    player.src=definition.voice+index+'.wav';
    caption(definition.name,lines[index]);
    player.play().catch(()=>{});
    remaining=delay();
  }
  function next(position){
    const count=lines.length-1;
    if(!order.length){
      order=Array.from({length:count},(_,i)=>i);
      for(let i=count-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
      }
      if(count>1&&order[count-1]===last)[order[0],order[count-1]]=[order[count-1],order[0]];
    }
    last=order.pop();speak(last,position);
  }
  return {
    update(dt,position,nearby){
      remaining-=dt;
      if(player&&!player.paused){panner?.setPosition(position.x,position.y,position.z);return true;}
      if(remaining<=0&&nearby){next(position);return true;}
      return false;
    },
    idle:next,
    react(position){speak(lines.length-1,position);},
    stop(){player?.pause();playing=-1;remaining=delay();},
    status(){return {line:playing,playing:!!player&&!player.paused};}
  };
};
