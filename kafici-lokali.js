// Coordinates align with the replaced red building and the lateral edge of Prilaz.
const RETAIL_AREAS=[
  {id:'mcdonalds',name:"McDonald's",rect:[-.945,-17.35,5.245,-10.57]},
  {id:'terasa-mcdonalds',name:"Terasa McDonald's",rect:[-.945,-10.57,5.245,-7.65]},
  {id:'supersport',name:'SuperSport',rect:[11.26,9.42,15.87,15.52]},
  {id:'pred-supersportom',name:'Pred SuperSportom',rect:[5.8,9.32,11.26,15.52],mapPoint:[8.8,12.60]}
];
const RETAIL_OPENINGS=[[1.49,-10.57,2.60,-10.57],[11.26,11.54,11.26,12.60]];

async function buildCafeRetail(app,root,world,existing){
  const {Builder,loadMaterials}=window.apartmentGeometry;
  const {solids,doors,items,rugs}=world;
  const mats=await loadMaterials(app,{
    concrete:['#ddd9d2','lokali/beton'],wood:['#f5e5d2','lokali/drvo'],slat:['#f4dbc3','lokali/letvice'],
    parquet:['#f3eddf','lokali/parket'],tileFloor:['#d3cbc3','lokali/plocice'],ceiling:['#e6e5e3','lokali/strop'],
    pale:['#edebe5'],cream:['#eee4be'],graphite:['#333538'],dark:['#202426'],steel:['#a4a8a7'],
    aluminum:['#e0e0db'],yellow:['#f4bb25'],green:['#254f36'],red:['#c92023'],
    redDark:['#940f17'],grey:['#92908c'],plaster:['#eeeae5'],seat:['#55413a'],earth:['#5b5240'],
    foliage:['#495c32'],tileLine:['#9c928a'],counterGlass:['#cad5d6'],
    bulb:['#fff3d4',null,.51],panelLight:['#fff9f0',null,.62],
    sportSign:['#ffffff','lokali/supersport',.17],sportCounter:['#ffffff','lokali/supersport-iznad-pulta',.18],
    art:['#ffffff','lokali/strip-stolovi'],menu1:['#ffffff','lokali/ponuda-1',.58],
    menu2:['#ffffff','lokali/ponuda-2',.58],menu3:['#ffffff','lokali/ponuda-3',.58],
    screen:['#22262a']
  },null,'assets/kafici/');
  Object.assign(mats,{paving:existing.paving,contact:existing.contact,
    reflection:existing.glass,upperGlass:existing.upGlass});
  mats.counterGlass.blendType=pc.BLEND_NORMAL;
  mats.counterGlass.opacity=.115;mats.counterGlass.depthWrite=false;mats.counterGlass.update();
  for(const key of ['sportSign','sportCounter','art','menu1','menu2','menu3']){
    const texture=mats[key].diffuseMap;
    texture.addressU=pc.ADDRESS_CLAMP_TO_EDGE;texture.addressV=pc.ADDRESS_CLAMP_TO_EDGE;
  }
  const PI=Math.PI,TAU=PI*2;
  const mc={name:"McDonald's",x:2.15,z:-10.57,yaw:0,depth:6.78,span:[-3.095,3.095],hinge:-.66,doorZ:0,width:1.11};
  const ss={name:'SuperSport',x:10.72,z:12.45,yaw:-PI/2,depth:5.15,span:[-3.03,3.07],hinge:-.91,doorZ:-.54,width:1.06};

  function canvasMaterial(key,width,height,draw,{transparent=false,emission=0}={}){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    draw(canvas.getContext('2d'),width,height);
    const texture=new pc.Texture(app.graphicsDevice,{name:key,width,height,mipmaps:true});
    texture.setSource(canvas);
    texture.addressU=texture.addressV=pc.ADDRESS_CLAMP_TO_EDGE;
    const material=new pc.StandardMaterial();
    material.name=key;material.diffuse.set(1,1,1);material.diffuseMap=texture;
    if(emission){
      material.emissiveMap=texture;material.emissiveIntensity=emission;
    }
    if(transparent){
      material.opacityMap=texture;material.opacityMapChannel='a';
      material.blendType=pc.BLEND_NORMAL;material.depthWrite=false;
    }
    material.cull=pc.CULLFACE_NONE;material.update();
    mats[key]=material;
  }
  canvasMaterial('brandMc',1024,236,(ctx)=>{
    ctx.shadowColor='#272018';ctx.shadowBlur=6;ctx.shadowOffsetX=4;ctx.shadowOffsetY=6;
    ctx.strokeStyle='#ffcb10';ctx.lineWidth=27;
    ctx.beginPath();
    ctx.moveTo(61,188);ctx.bezierCurveTo(68,53,95,24,112,48);
    ctx.bezierCurveTo(132,70,139,112,142,179);
    ctx.bezierCurveTo(145,112,152,70,172,48);
    ctx.bezierCurveTo(189,24,216,53,223,188);ctx.stroke();
    ctx.fillStyle='#fffbf6';ctx.font='700 111px Arial';ctx.textBaseline='middle';
    ctx.fillText("McDonald's",267,122,712);
  },{transparent:true,emission:.16});
  canvasMaterial('football',256,256,(ctx)=>{
    const gradient=ctx.createRadialGradient(99,95,10,128,128,107);
    gradient.addColorStop(0,'#fffdf6');gradient.addColorStop(1,'#d7d4d0');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(128,128,103,0,TAU);ctx.fill();
    ctx.save();ctx.clip();ctx.fillStyle='#222226';ctx.strokeStyle='#656367';ctx.lineWidth=1.5;
    const pentagon=(x,y,r,a)=>{
      ctx.beginPath();for(let i=0;i<5;i++){
        const t=a+i*TAU/5,p=x+r*Math.cos(t),q=y+r*Math.sin(t);
        if(i)ctx.lineTo(p,q);else ctx.moveTo(p,q);
      }
      ctx.closePath();ctx.fill();
    };
    pentagon(123,123,33,.16);
    for(let i=0;i<5;i++){
      const a=i*TAU/5+.16,x=123+93*Math.cos(a),y=123+93*Math.sin(a);
      ctx.beginPath();ctx.moveTo(123+33*Math.cos(a),123+33*Math.sin(a));ctx.lineTo(x,y);ctx.stroke();
      pentagon(x,y,31,a+.43);
    }
    ctx.restore();
  },{transparent:true});
  const sportTitles=['NOGOMET','KOŠARKA','TENIS'];
  for(const [i,title] of sportTitles.entries()){
    canvasMaterial('sportScreen'+i,448,254,(ctx,w,h)=>{
      ctx.fillStyle='#132437';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#c92227';ctx.fillRect(0,0,w,40);
      ctx.font='bold 19px Arial';ctx.fillStyle='#fff';ctx.fillText('SuperSport',13,26);
      ctx.font='bold 16px Arial';ctx.textAlign='right';ctx.fillText(title,w-13,26);
      for(let j=0;j<6;j++){
        ctx.fillStyle=j%2?'#314967':'#283c56';ctx.fillRect(0,50+j*30,w,27);
        ctx.fillStyle='#e3eaf1';ctx.font='13px Arial';ctx.textAlign='left';
        ctx.fillText(['Pregled utakmica','Rezultati','Nadolazeći susreti','Pregled natjecanja','Raspored','Sportske vijesti'][j],13,69+j*30);
        ctx.textAlign='right';ctx.fillText(['DANAS','ZAVRŠENO','SUTRA'][j%3],w-12,69+j*30);
      }
    },{emission:.65});
  }

  class Venue extends Builder{
    constructor(site,label){
      super(app,mats,label,true);
      this.site=site;
      this.c=Math.round(Math.cos(site.yaw));this.s=Math.round(Math.sin(site.yaw));
      this.vertexTint=(x,y,z,key)=>{
        const d=site.yaw===0?site.z-z:x-site.x;
        if(d<=.12||key.startsWith('sportScreen')||key.startsWith('menu'))return [255,255,255];
        const light=.77+.23*Math.exp(-d*.53);
        return [Math.round(light*255),Math.round(light*252),Math.round(light*247)];
      };
    }
    world(x,z){
      return [this.site.x+x*this.c+z*this.s,this.site.z+z*this.c-x*this.s];
    }
    block(x,z,w,d,lo,hi,surface='namještaj'){
      const [wx,wz]=this.world(x,z);
      solids.push({x:wx,z:wz,w:this.s?d:w,d:this.s?w:d,lo,hi,surface});
    }
    mass(key,x,y,z,w,h,d,surface){
      this.box(key,x,y,z,w,h,d);
      this.block(x,z,w,d,y-h/2,y+h/2,surface);
    }
    build(fn){this.at(this.site.x,0,this.site.z,this.site.yaw,fn);this.finish(root)}
    level(key,[u0,v0,u1,v1],y,scale=1){
      this.grid(key,Math.ceil((u1-u0)*3),Math.ceil((v1-v0)*3),(u,v)=>{
        const x=u0+(u1-u0)*u,z=v1-(v1-v0)*v;
        return [[x,y,z],[0,1,0],[x*scale,z*scale]];
      });
    }
    round(key,x,y,z,r,rz=r,down=false){
      this.grid(key,20,1,(u,v)=>{
        const a=u*TAU,dx=Math.cos(a)*v,dz=-Math.sin(a)*v;
        return [[x+r*dx,y,z+rz*dz],[0,down?-1:1,0],[.5+dx*.5,.5+dz*.5]];
      });
    }
    shade(x,z,r,d,y=.018){this.round('contact',x,y,z,r,d)}
    pane(x,z,w,lo,hi,frame='graphite',surface='reflection'){
      for(const s of [-1,1]){
        this.box(frame,x+s*w/2,(lo+hi)/2,z,.06,hi-lo+.04,.08);
        this.box(frame,x,s===1?hi:lo,z,w,.058,.081);
      }
      this.panel(surface,x,(lo+hi)/2,z+.006,w-.047,hi-lo-.054);
      this.block(x,z,w,.085,lo,hi,'staklo');
    }
    room(wall,floor,ceiling,h){
      const {span:[left,right],depth}=this.site,w=right-left,x=(right+left)/2;
      this.level(floor,[left,-depth,right,0],.011,floor==='parquet'?.66:.72);
      for(const u of [left,right])this.mass(wall,u,h/2,-depth/2,.154,h,depth,'zid');
      this.mass(wall,x,h*.5,-depth,w,h,.166,'zid');
      this.mass(ceiling,x,h+.048,-depth/2,w+.155,.096,depth,'strop');
      for(const u of [left+.081,right-.081])this.box('graphite',u,.043,-depth/2,.025,.085,depth);
      this.box('graphite',x,.043,-depth+.086,w,.085,.023);
    }
    door(){
      const {name,hinge,doorZ,width,yaw}=this.site,h=2.09;
      const part=new Builder(app,mats,'Vrata · '+name,true);
      const key=yaw===0?'graphite':'aluminum';
      for(const u of [.035,width-.035])part.box(key,u,h/2,0,.07,h,.065,.003);
      for(const y of [.041,1.00,h-.032])part.box(key,width*.5,y,0,width,.062,.066,.003);
      part.panel('reflection',width*.5,.519,.004,width-.133,.87);
      part.panel('reflection',width*.5,1.54,.004,width-.133,1.00);
      for(const s of [-1,1]){
        part.rod('steel',[width-.132,1.06,s*.078],[width-.132,1.29,s*.078],.014,.014,7);
        for(const y of [1.06,1.29])part.rod('steel',[width-.132,y,0],[width-.132,y,s*.078],.012,.012,6);
      }
      const [x,z]=this.world(hinge,doorZ),[ax,az]=this.world(hinge+width*.50,doorZ);
      const leaf=part.finish(root);
      leaf.setPosition(x,0,z);leaf.setEulerAngles(0,yaw*180/PI,0);
      const door={x,z,w:width,h,base:yaw*180/PI,swing:97,open:false,t:0,leaf,aim:{x:ax,y:1.28,z:az}};
      doors.push(door);
      items.push({door,r:.53,label:()=> (door.open?'Zatvori vrata':'Otvori vrata')+' · '+name,
        act:ctx=>{door.open=!door.open;ctx.sound('door')}});
    }
    monitor(x,y,z,w,h,key){
      this.box('dark',x,y,z,w+.046,h+.043,.055,.010);
      this.panel(key,x,y,z+.030,w,h);
    }
    terminal(x,y,z){
      this.box('graphite',x,y+.016,z,.28,.033,.20,.006);
      this.box('dark',x,y+.11,z,.043,.19,.038,.007);
      this.monitor(x,y+.25,z,.269,.145,'screen');
    }
    pillar(x,z,w,h,key){this.mass(key,x,h/2,z,w,h,.26,'stup')}
    shadeLamp(x,z,y,top){
      this.rod('dark',[x,y+.11,z],[x,top,z],.007,.007,7);
      this.lathe('graphite',x,y-.068,z,[[.207,0],[.195,.017],[.081,.093],[.075,.20]],20);
      this.round('bulb',x,y-.063,z,.189,.189,true);
    }
    table(x,z,w,d,{key='pale',height=.76,posts=1,round=false}={}){
      if(round){
        this.lathe(key,x,0,z,[[w/2-.014,height-.044],[w/2,height-.033],[w/2,height-.009],[0,height]],24);
      }else this.box(key,x,height-.024,z,w,.048,d,.021);
      for(let i=0;i<posts;i++){
        const offset=posts===1?0:(i/(posts-1)-.5)*d*.67;
        this.lathe('graphite',x,0,z+offset,[[.205,.013],[.209,.027],[.058,.061],[.050,height-.048]],16);
      }
      this.block(x,z,w,d,0,height);this.shade(x,z,w*.63,d*.66,.019);
    }
    chair(x,z,yaw,seat='yellow'){
      this.at(x,0,z,yaw,()=>{
        for(const s of [-1,1])for(const a of [-1,1])
          this.rod('graphite',[s*.214,.016,a*.223],[s*.158,.427,a*.156],.013,.014,7);
        this.soft(seat,0,.459,.018,.455,.079,.456,.51);
        this.grid(seat,10,6,(u,v)=>{
          const a=(u-.5)*1.48;
          return [[.326*Math.sin(a),.446+.383*v-.024*Math.abs(u-.5)*v,-.233*Math.cos(a)-.071*v],
            [Math.sin(a)*.5,.10,Math.cos(a)],[u*.7,v*.7]];
        });
      });
      this.block(x,z,.49,.535,0,.85);this.shade(x,z,.302,.317);
    }
    stool(x,z){
      this.lathe('graphite',x,0,z,[[.191,.01],[.199,.023],[.120,.045],[.098,.080],[.098,.441]],18);
      for(let j=0;j<10;j++){
        const a=j*TAU/10,dx=.096*Math.cos(a),dz=.096*Math.sin(a);
        this.rod('aluminum',[x+dx,.063,z+dz],[x+dx,.420,z+dz],.008,.008,5);
      }
      this.lathe('seat',x,0,z,[[.193,.428],[.217,.447],[.221,.474],[.196,.502],[0,.505]],20);
      this.block(x,z,.44,.44,0,.505);this.shade(x,z,.30,.30);
    }
    bench(x,z,w,d){
      this.box('wood',x,.445,z,w,.064,d,.014);
      for(const s of [-1,1])this.box('graphite',x+s*(w/2-.082),.226,z,.069,.421,d*.91,.006);
      this.block(x,z,w,d,0,.477);this.shade(x,z,w*.60,d*.70);
    }
    planter(x,z,w,d,h){
      this.mass('graphite',x,h*.5,z,w,h,d);
      this.box('earth',x,h+.012,z,w-.067,.062,d-.066,.006);
      for(let i=0;i<6;i++)this.soft('foliage',x+(i-2.5)*w/6,h+.16+.036*Math.sin(i),z+.06*Math.cos(i),w*.25,.36,d*.9,.61);
    }
  }

  function mcdonalds(){
    const b=new Venue(mc,"McDonald's · ulica i blagovaonica");
    b.build(()=>{
      b.level('paving',[-3.095,0,3.095,2.92],.007,.47,.51);
      b.room('wood','parquet','ceiling',2.76);
      b.box('concrete',0,3.89,-.30,6.19,2.11,.60);
      b.box('concrete',0,4.87,-3.39,6.19,.25,6.78);
      b.box('graphite',0,4.13,.027,6.06,.53,.105);
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.753;
        b.panel(i%2?'upperGlass':'concrete',x,4.135,.088,.703,.447);
        if(i%2===0)for(let j=0;j<8;j++)b.box('grey',x,3.96+j*.05,.094,.701,.006,.008);
      }
      b.box('concrete',0,2.687,0,6.189,.294,.237);
      for(const x of [-3.02,3.02])b.pillar(x,0,.15,2.62,'concrete');
      for(const [x,w] of [[-2.38,1.32],[-1.1875,1.055],[.90,.90],[1.81,.92],[2.65,.72]]){
        b.pane(x,0,w,.091,2.55);
        b.box('graphite',x,1.01,.018,w,.042,.078);
      }
      // Door flanking glass uses the same bay widths as the façade frame.
      b.pane(-.105,0,1.11,2.09,2.55);
      b.box('graphite',0,.040,0,6.08,.080,.102);
      b.box('graphite',0,2.566,0,6.11,.065,.118);
      b.door();

      b.box('graphite',-.16,3.44,.076,5.72,1.36,.18);
      for(let j=0;j<20;j++)b.box('slat',-.16,2.806+j*.066,.20,5.68,.041,.092,.008);
      for(const x of [-2.98,2.66])b.box('slat',x,3.45,.21,.067,1.38,.127,.006);
      b.panel('brandMc',-.09,3.52,.263,4.8,1.11);
      b.grid('wood',1,1,(u,v)=>[[-2.98+5.64*u,2.804-v*.34,.132+.79*v],[0,1,.3],[u,v]]);
      for(let j=0;j<12;j++){
        const u=j/11;
        b.box('slat',-.16,2.81-u*.34,.133+.789*u,5.68,.034,.064,.005);
      }
      b.box('slat',-.16,2.466,.946,5.74,.073,.107,.008);
      for(const x of [-2.55,-.77,1.02,2.43])b.rod('slat',[x,2.455,.948],[x,2.80,.14],.032,.032,5);
      for(const x of [-2.38,-.6,1.12,2.41])b.round('bulb',x,2.485,.54,.055,.055,true);

      // Round picnic table at the left of the door and rectangular benches at right.
      b.table(-1.83,1.66,1.08,1.08,{key:'wood',round:true});
      for(const s of [-1,1]){
        b.grid('wood',14,1,(u,v)=>{
          const a=(s===1?-.22:PI-.22)+u*(PI-.62),r=.62+.24*v;
          return [[-1.83+r*Math.cos(a),.475,1.66+r*Math.sin(a)],[0,1,0],[u*1.7,v*.3]];
        });
        for(const a of (s===1?[.25,1.3,2.35]:[3.4,4.5,5.5])){
          const x=-1.83+.73*Math.cos(a),z=1.66+.73*Math.sin(a);
          b.box('graphite',x,.229,z,.052,.455,.060,.005);
        }
      }
      // The occupied outer span includes the curved benches, leaving a clear aisle.
      b.block(-1.83,1.66,1.73,1.73,0,.475);
      b.table(1.81,1.37,1.16,.52,{key:'wood'});
      b.bench(1.81,.81,1.16,.286);b.bench(1.81,1.97,1.16,.286);
      b.planter(2.46,2.56,.91,.40,.45);
      b.lathe('green',-2.80,0,.56,[[.032,.40],[.19,.89],[.166,1.21],[.061,2.19],[0,2.29]],12);
      b.rod('steel',[-2.8,.02,.56],[-2.8,2.24,.56],.024,.021,7);
      b.lathe('graphite',-2.80,0,.56,[[.232,.008],[.229,.045],[.063,.089]],16);
      b.block(-2.8,.56,.47,.47,0,2.2,'stup');
      const [px,pz]=b.world(0,1.46);
      rugs.push({x:px,z:pz,w:6.19,d:2.92,lo:.001,hi:.007,surface:'pod'});
    });

    const dining=new Venue(mc,"McDonald's · stolovi i pult");
    dining.build(()=>{
      const b=dining;
      b.box('wood',-1.84,2.683,-2.36,2.30,.164,4.57);
      for(const x of [-2.42,-.8,.82,2.36])for(const z of [-.89,-2.47,-4.13]){
        b.round('bulb',x,x<-.73?2.596:2.753,z,.058,.058,true);
      }
      for(let x=-.69;x<3.0;x+=.62)b.box('aluminum',x,2.748,-2.33,.012,.014,4.65);
      for(let z=-.63;z>-4.68;z-=.62)b.box('aluminum',1.23,2.748,z,3.65,.014,.012);
      for(const z of [-1.53,-2.80,-4.11])b.shadeLamp(1.96,z,2.20,2.754);
      b.mass('wood',-2.77,.271,-2.78,.53,.54,3.42);
      b.box('wood',-2.97,.659,-2.78,.144,.49,3.46,.055);
      b.block(-2.97,-2.78,.144,3.46,.405,.913);
      for(const z of [-1.63,-2.77,-3.91]){
        b.table(-2.08,z,.76,.73);b.chair(-1.40,z,-PI/2,z===-2.77?'yellow':'seat');
      }
      for(const z of [-1.93,-3.19]){
        b.at(-2.70,0,z,PI/2,()=>{
          b.box('aluminum',0,1.61,0,.770,1.03,.055,.010);
          b.panel('art',0,1.61,.031,.746,1.001);
          for(const s of [-1,1])b.rod('graphite',[s*.25,2.12,0],[s*.25,2.60,0],.014,.014,6);
        });
        b.block(-2.70,z,.07,.77,1.095,2.125);
      }
      b.table(1.82,-2.83,.89,2.30,{height:.91,posts:2});
      for(const z of [-2.02,-2.78,-3.54])b.stool(1.08,z);
      b.stool(2.60,-2.99);b.stool(2.60,-3.72);
      b.table(2.29,-.83,.56,.56);
      b.chair(2.22,-1.37,0,'yellow');
      b.table(-1.70,-.584,.65,.49);b.chair(-1.74,-1.074,0,'seat');
      for(const x of [-2.50,-1.87,1.47,2.09,2.68])b.box('wood',x,1.405,-.099,.39,.021,.036,.003);

      b.box('redDark',0,2.64,-5.19,6.04,.22,1.18);
      b.box('slat',0,2.52,-5.17,6.04,.056,1.21);
      for(const x of [-2.49,-1.64,-.79,.06,.91,1.76,2.61]){
        const i=Math.round((x+2.49)/.85);
        b.monitor(x,2.235,-5.18,.79,.405,'menu'+(1+i%3));
      }
      b.mass('cream',.08,.514,-5.03,5.37,1.028,.77);
      b.box('graphite',.08,.090,-4.633,5.39,.159,.058,.008);
      b.box('cream',.08,1.058,-5.035,5.46,.088,.878,.017);
      b.shade(.08,-5.01,2.83,.73);
      b.terminal(-1.78,1.102,-5.035);b.terminal(.48,1.102,-5.057);b.terminal(2.09,1.102,-5.048);
      b.mass('steel',.25,.51,-6.42,4.92,1.02,.58);
      b.box('aluminum',.25,1.037,-6.415,4.94,.054,.62,.007);
      b.mass('steel',2.33,1.38,-6.408,.67,.67,.51);
      b.box('graphite',2.33,1.395,-6.142,.49,.41,.035);
      for(let y=.43;y<2.6;y+=.38)b.box('tileLine',0,y,-6.69,6.01,.008,.012);
      for(let x=-2.72;x<3.0;x+=.38)b.box('tileLine',x,1.65,-6.69,.008,2.06,.012);
      b.box('pale',0,1.74,-6.718,6.17,1.96,.054);
      for(const x of [-1.66,0,1.65])b.box('panelLight',x,2.481,-5.49,.46,.017,.24,.004);
    });
  }

  function supersport(){
    const facade=new Venue(ss,'SuperSport · pročelje i prilaz');
    facade.build(()=>{
      const b=facade;
      b.level('paving',[-3.13,0,3.07,4.92],.008,.47,.51);
      b.level('paving',[-3.13,-.54,3.07,0],.009,.47,.51);
      // The pavement runs into a curb and a lower verge beyond the playable apron.
      b.level('paving',[3.07,-5.27,8.35,6.53],-.059,.47,.51);
      b.mass('concrete',3.052,.046,2.52,.118,.104,4.79,'rubnik');
      b.room('plaster','tileFloor','pale',2.67);
      b.box('concrete',0,3.67,-.29,6.10,1.95,.58);
      b.box('concrete',0,4.69,-2.57,6.26,.24,5.28);
      b.box('graphite',0,4.232,.012,5.97,.49,.076);
      for(let j=0;j<8;j++){
        const x=(j-3.5)*.736;
        b.panel(j%2?'upperGlass':'concrete',x,4.229,.056,.69,.416);
        if(j%2===0)for(let i=0;i<7;i++)b.box('grey',x,4.061+i*.052,.064,.687,.007,.01);
      }
      b.box('redDark',-.05,3.225,.081,5.24,.83,.082,.009);
      b.panel('sportSign',-.05,3.225,.126,5.18,.788);
      b.pillar(-2.958,0,.158,2.74,'concrete');b.pillar(2.997,0,.145,2.74,'concrete');
      b.pillar(.45,0,.291,2.74,'concrete');
      for(const [x,w] of [[-2.03,1.68],[1.21,1.10],[2.39,1.15]]){
        b.pane(x,0,w,.29,2.665,'aluminum');
        b.box('red',x,1.071,.024,w-.064,1.47,.020);
        b.panel('football',x,1.066,.037,.81,.81);
        b.box('aluminum',x,1.822,.051,w,.041,.042);
        b.mass('concrete',x,.146,0,w,.292,.142,'zid');
      }
      b.pane(-1.18,-.54,.54,0,2.59,'aluminum');
      b.pane(.283,-.54,.266,0,2.59,'aluminum');
      b.pane(-.38,-.54,1.06,2.09,2.59,'aluminum');
      b.mass('concrete',-1.437,1.286,-.27,.11,2.572,.55,'zid');
      b.mass('concrete',.445,1.286,-.27,.291,2.572,.55,'zid');
      b.box('concrete',-.5,2.643,-.267,1.78,.165,.67);
      for(let j=0;j<3;j++)b.box('grey',-.45,.014+j*.016,.03-j*.19,1.77,.031+j*.032,.21);
      b.door();
      b.table(2.20,1.19,1.12,.52,{key:'wood'});
      b.bench(2.20,.67,1.12,.30);b.bench(2.20,1.72,1.12,.30);
      b.planter(-2.36,.54,.92,.44,.52);
      b.planter(2.78,3.93,.48,.72,.44);
    });
    const room=new Venue(ss,'SuperSport · interijer');
    room.build(()=>{
      const b=room;
      for(const u of [-2.928,2.969]){
        b.box('grey',u,.54,-2.56,.052,1.06,5.0);
        b.box('red',u,1.087,-2.56,.056,.050,5.0);
      }
      for(let x=-2.45;x<2.95;x+=.60)b.box('grey',x,2.656,-2.55,.013,.012,5.10);
      for(let z=-.45;z>-5.06;z-=.61)b.box('grey',0,2.656,z,6.1,.012,.013);
      for(const x of [-1.24,1.25])for(const z of [-1.53,-3.33])
        b.box('panelLight',x,2.644,z,.562,.014,.571,.004);
      for(let x=-2.55;x<3.05;x+=.49)b.box('tileLine',x,.011,-2.56,.004,.002,5.10);
      for(let z=-.43;z>-5.12;z-=.49)b.box('tileLine',0,.011,z,6.08,.002,.004);
      b.mass('plaster',.42,.51,-3.89,4.48,1.02,.70);
      b.box('red',.42,.926,-3.529,4.51,.148,.029,.003);
      b.box('graphite',.42,1.044,-3.893,4.58,.066,.77,.013);
      b.box('graphite',.42,.045,-3.53,4.50,.09,.04,.003);
      b.shade(.42,-3.84,2.40,.64,.018);
      b.terminal(-.82,1.076,-3.875);
      for(const x of [-1.76,-.25,1.26,2.69]){
        b.rod('aluminum',[x,1.077,-3.63],[x,2.114,-3.63],.014,.014,7);
      }
      for(const [x,w] of [[-1.0,1.51],[.505,1.51],[1.98,1.43]])
        b.panel('counterGlass',x,1.61,-3.647,w-.032,1.028);
      b.box('red',0,2.371,-4.989,5.89,.51,.092,.009);
      b.panel('sportCounter',0,2.371,-4.938,5.83,.476);
      for(let i=0;i<3;i++)b.monitor(-.91+i*1.226,1.753,-5.026,1.082,.514,'sportScreen'+i);
      b.box('grey',-2.381,1.032,-5.017,.76,2.06,.080,.008);
      b.box('graphite',-2.156,1.021,-4.968,.094,.031,.022,.005);
      for(const s of [-1,1]){
        b.table(s*2.52,-1.91,.73,1.10,{key:'graphite',height:1.01});
        b.at(s*2.940,1.929,-2.57,s===1?-PI/2:PI/2,()=>{
          b.box('redDark',0,0,0,1.30,.722,.040,.009);
          b.panel('sportSign',0,0,.024,1.27,.612);
        });
      }
    });
  }
  mcdonalds();
  supersport();
  return {lane:[mc.x-2.02,mc.x+1.23,mc.z-5.77],manager:mc.x-.39,chief:[mc.x+2.18,mc.z-5.76]};
}
