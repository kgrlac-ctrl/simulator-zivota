// Local media elements own their playback independently. The video frames
// are uploaded to the laptop's actual mesh only while the player is seated.
window.createApartmentMedia = async function createApartmentMedia(app, audio, {laptopScreen:screen,radioPosition,portrait}, note) {
  const base='assets/dodaci/';
  const clips=await fetch(base+'psovke/popis.json').then(r=>{
    if(!r.ok)throw Error('Nedostaje popis snimki.');
    return r.json();
  });
  if(portrait){
    const image=new Image();image.src=base+'zid/slika_za_zid.webp';await image.decode();
    const wallTexture=new pc.Texture(app.graphicsDevice,{width:image.width,height:image.height,mipmaps:true,anisotropy:2});
    wallTexture.setSource(image);
    const wallMaterial=new pc.StandardMaterial();
    wallMaterial.diffuse.set(0,0,0);wallMaterial.emissiveMap=wallTexture;wallMaterial.emissiveIntensity=.77;
    wallMaterial.useLighting=false;wallMaterial.update();
    portrait.render.meshInstances.find(mesh=>mesh.material.name==='screen').material=wallMaterial;
  }
  let curse, radio, video, laptopSound, texture, picture;
  let radioOn=false,seated=false,suspended=false,muted=false,lastClip=-1;
  let videoCallback=null,frameReady=false,decodedFrame=-1;
  let context2d;
  const getAudio=(url, loop=false, position=null)=>{
    const element=new Audio();
    element.preload='none';element.loop=loop;element.src=url;audio.connectMedia(element,position);
    return element;
  };
  function stop(element){
    if(!element)return;
    element.pause();
    if(element.currentTime)element.currentTime=0;
  }
  function start(element, failure){
    element.play().catch(err=>{
      if(err.name==='AbortError'||element.paused&&suspended)return;
      failure();
    });
  }
  function toggleRadio(){
    if(radioOn){radioOn=false;stop(radio);return;}
    if(!radio)radio=getAudio(base+'radio/radio_pjesma.mp3',true,radioPosition);
    radioOn=true;
    start(radio,()=>{radioOn=false;note('Radio ne može učitati pjesmu.');});
  }
  function prepareLaptop(){
    video=document.createElement('video');video.preload='metadata';video.loop=true;video.playsInline=true;
    video.src=base+'laptop/laptop_video.mp4';
    audio.connectMedia(video);
    laptopSound=getAudio(base+'laptop/laptop_loop_zvuk.mp3',true);
    picture=document.createElement('canvas');picture.width=512;picture.height=304;
    context2d=picture.getContext('2d',{alpha:false});
    texture=new pc.Texture(app.graphicsDevice,{width:512,height:304,mipmaps:false,minFilter:pc.FILTER_LINEAR,
      magFilter:pc.FILTER_LINEAR,addressU:pc.ADDRESS_CLAMP_TO_EDGE,addressV:pc.ADDRESS_CLAMP_TO_EDGE});
    texture.setSource(picture);
    const material=new pc.StandardMaterial();
    material.diffuse.set(0,0,0);material.emissiveMap=texture;
    material.emissiveIntensity=1;material.useLighting=false;material.update();
    screen.render.meshInstances[0].material=material;
    video.addEventListener('error',()=>{if(seated)note('Video na laptopu nije dostupan.');});
  }
  function watchFrame(){
    videoCallback=video.requestVideoFrameCallback(()=>{
      if(!seated)return;
      frameReady=true;watchFrame();
    });
  }
  function setSeated(active){
    seated=active;
    if(active){
      if(!video)prepareLaptop();
      decodedFrame=-1;frameReady=true;
      if(video.requestVideoFrameCallback)watchFrame();
      start(video,()=>{if(seated)note('Video na laptopu nije dostupan.');});
      start(laptopSound,()=>{if(seated)note('Dodatni zvuk na laptopu nije dostupan.');});
    }else{
      if(screen)screen.enabled=false;
      if(videoCallback!==null){video.cancelVideoFrameCallback(videoCallback);videoCallback=null;}
      stop(video);stop(laptopSound);
    }
  }
  function update(){
    if(!seated||video.readyState<2)return;
    if(video.requestVideoFrameCallback){
      if(!frameReady)return;
      frameReady=false;
    }else{
      const current=video.getVideoPlaybackQuality().totalVideoFrames;
      if(decodedFrame===current)return;
      decodedFrame=current;
    }
    const scale=Math.min(picture.width/video.videoWidth,picture.height/video.videoHeight);
    const w=video.videoWidth*scale,h=video.videoHeight*scale;
    context2d.fillStyle='#08090b';context2d.fillRect(0,0,picture.width,picture.height);
    context2d.drawImage(video,(picture.width-w)*.5,(picture.height-h)*.5,w,h);
    texture.upload();screen.enabled=true;
  }
  function swear(){
    if(!clips.length||suspended)return;
    let index=Math.floor(Math.random()*(clips.length-(lastClip>=0&&clips.length>1?1:0)));
    if(lastClip>=0&&clips.length>1&&index>=lastClip)index++;
    lastClip=index;
    if(!curse)curse=getAudio(base+'psovke/'+clips[index]);
    else {
      curse.pause();curse.src=base+'psovke/'+clips[index];
    }
    if(!muted)start(curse,()=>note('Snimka psovke nije dostupna.'));
  }
  return {
    toggleRadio,setSeated,update,swear,
    isRadioOn:()=>radioOn,
    setMuted(value){muted=value;if(value)stop(curse);},
    pause(value){
      suspended=value;
      if(value){radio?.pause();stop(curse);}
      else if(radioOn)start(radio,()=>{radioOn=false;note('Radio ne može učitati pjesmu.');});
    },
    reset(){radioOn=false;stop(radio);stop(curse);setSeated(false);},
    status(){return {radioOn,radioTime:radio?.currentTime||0,videoTime:video?.currentTime||0,
      laptopSoundTime:laptopSound?.currentTime||0,videoPlaying:!!video&&!video.paused,
      laptopSoundPlaying:!!laptopSound&&!laptopSound.paused,screenOn:!!screen?.enabled,
      radioLoop:!!radio?.loop,videoLoop:!!video?.loop,laptopSoundLoop:!!laptopSound?.loop,
      videoMuted:!!video?.muted,clip:clips[lastClip]||null,clipPlaying:!!curse&&!curse.paused};}
  };
};
