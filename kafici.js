// Plan in metres, reconstructed from the four exterior photos. X crosses
// the court from Millennium to Lap; lower Z leads towards the street.
const CAFE_AREAS=[
  {id:'millennium',name:'Caffe bar Millennium',rect:[-8.72,-4.55,-3.9,3.88]},
  {id:'lap',name:'Caffe bar Lap',rect:[7.6,-4.1,13.55,3.62]},
  {id:'terasa-millennium',name:'Terasa Millennium',rect:[-1.45,-4.25,1.12,3.35]},
  {id:'terasa-lap',name:'Terasa Lap',rect:[2.95,-4.75,6.20,3.87]},
  {id:'natkriveni-prolaz',name:'Natkriveni prolaz',rect:[-7.5,4.0,-3.9,6.45]},
  {id:'meduprostor',name:'Međuprostor',rect:[-3.9,-7.65,7.6,4.45],mapPoint:[2,-6.2]},
  {id:'prilaz',name:'Prilaz',rect:[-3.9,4.45,7.6,10.15],spawn:[-1.66,8.7,8]},
  ...RETAIL_AREAS
];
const CAFE_OPENINGS=[[-3.9,2.77,-3.9,3.71],[7.6,-.81,7.6,.18],[-3.9,4.0,-3.9,6.45],...RETAIL_OPENINGS];

async function buildCafes(app, root) {
  const {Builder,loadMaterials}=window.apartmentGeometry;
  const palette={
    paving:['#ece6dd','oplocnici'],facade:['#f5eee4','fasada'],oldFacade:['#e7e6dd','fasada-lap'],
    grayDeck:['#c4c6c5','daske-millennium'],woodDeck:['#d4cbb6','daske-lap'],
    rendered:['#aaaa9b'],moss:['#756e52'],edge:['#858780'],concrete:['#b8b2a1'],
    yellow:['#edb613'],lapFrame:['#354048'],sill:['#4c5150'],metal:['#a8a9a2'],
    glass:['#96a5a4','staklo'],upGlass:['#9fa9aa','gornje-staklo'],blind:['#787c75'],
    white:['#dcd8cb'],black:['#272a28'],woven:['#d2d3d4','pleter'],weave:['#535857'],blue:['#174b86'],
    greyTop:['#5f6361'],whiteTop:['#d8d1bd'],red:['#9d2830'],darkRed:['#7a2529'],
    green:['#244a35'],greenDark:['#20352b'],cream:['#c3bfa8'],bark:['#5c5446'],twig:['#786653'],
    shrub:['#4c5838'],shrubLight:['#5d6444'],leafFall:['#8a684f'],
    millLogo:['#ffffff','znak-millennium',.23],millName:['#ffffff','natpis-millennium',.25],
    lapLogo:['#ffffff','znak-lap',.23],panName:['#ffffff','znak-pan',.21],
    road:['#747875'],streetWhite:['#bab8ad'],roof:['#81504a'],
    roofLines:['#704741'],tunnel:['#494640','fasada-lap'],tunnelFloor:['#625c50','oplocnici'],
    clouds:['#ffffff','odraz']
  };
  const mats=await loadMaterials(app,palette,null,'assets/kafici/');
  mats.glass.blendType=pc.BLEND_NORMAL;mats.glass.opacity=.32;mats.glass.depthWrite=false;mats.glass.update();
  mats.clouds.useLighting=false;mats.clouds.emissiveMap=mats.clouds.diffuseMap;
  mats.clouds.diffuseMap=null;mats.clouds.diffuse.set(0,0,0);mats.clouds.emissiveIntensity=.9;mats.clouds.update();
  for(const key of ['millLogo','millName','lapLogo','panName','upGlass','glass']){
    const texture=mats[key].diffuseMap;
    texture.addressU=pc.ADDRESS_CLAMP_TO_EDGE;texture.addressV=pc.ADDRESS_CLAMP_TO_EDGE;
  }
  const solids=[],items=[],doors=[],rugs=[];
  let b=new Builder(app,mats,'Popločani prilaz',true);
  const box=(...args)=>b.box(...args),at=(...args)=>b.at(...args),rod=(...args)=>b.rod(...args);
  const block=(x,z,w,d,lo,hi,surface)=>solids.push({x,z,w,d,lo,hi,surface});
  const swap=name=>{b.finish(root);b=new Builder(app,mats,name,true)};
  function mass(key,x,y,z,w,h,d,surface){
    box(key,x,y,z,w,h,d);block(x,z,w,d,y-h/2,y+h/2,surface);
  }
  function floor(key,rect,y,rx=1,rz=1){
    const [x0,z0,x1,z1]=rect;
    b.grid(key,1,1,(u,v)=>{
      const x=x0+(x1-x0)*u,z=z1-(z1-z0)*v;
      return [[x,y,z],[0,1,0],[x*rx,z*rz]];
    });
  }
  function disk(key,x,y,z,rx,rz=rx){
    b.grid(key,24,1,(u,v)=>{
      const a=u*Math.PI*2,dx=Math.cos(a),dz=-Math.sin(a);
      return [[x+rx*dx*v,y,z+rz*dz*v],[0,1,0],[.5+dx*v*.5,.5+dz*v*.5]];
    });
  }
  function tabletop(key,x,z,r,h){
    b.lathe(key,x,0,z,[[r*.97,h-.045],[r,h-.038],[r,h-.009],[r*.97,h]],24);
    disk(key,x,h,z,r*.97);
  }
  function face(key,x,y,z,w,h){
    b.panel(key,x,y,z,w,h);
  }
  function badge(key,x,y,z,w,h){
    b.grid(key,28,1,(u,v)=>{
      const a=u*Math.PI*2,dx=Math.cos(a)*v,dy=Math.sin(a)*v;
      return [[x+dx*w/2,y+dy*h/2,z],[0,0,1],[.5+dx*.5,.5+dy*.5]];
    });
  }

  floor('paving',[-4,-7.7,7.72,10.2],.002,.47,.51);
  floor('road',[-12,-15.0,16,-7.69],-.045);
  box('concrete',1.85,.012,-7.65,11.8,.11,.15);
  box('sill',-.57,.008,7.15,.66,.017,.61);
  box('concrete',-2.68,.019,3.80,2.44,.048,.13);
  box('sill',-1.7,.009,-1.80,.62,.016,.54);

  const shadowImage=document.createElement('canvas');
  shadowImage.width=shadowImage.height=64;
  const shadowContext=shadowImage.getContext('2d');
  const shadowFalloff=shadowContext.createRadialGradient(32,32,4,32,32,31);
  shadowFalloff.addColorStop(0,'rgba(32,27,22,.48)');
  shadowFalloff.addColorStop(.52,'rgba(32,27,22,.26)');
  shadowFalloff.addColorStop(1,'rgba(32,27,22,0)');
  shadowContext.fillStyle=shadowFalloff;shadowContext.fillRect(0,0,64,64);
  const shadowTexture=new pc.Texture(app.graphicsDevice,{width:64,height:64});shadowTexture.setSource(shadowImage);
  const shadow=new pc.StandardMaterial();
  shadow.useLighting=false;shadow.diffuse.set(0,0,0);shadow.emissive.fromString('#1f1a16');
  shadow.opacityMap=shadowTexture;shadow.opacityMapChannel='a';shadow.blendType=pc.BLEND_NORMAL;shadow.depthWrite=false;shadow.update();
  mats.contact=shadow;
  function contact(x,z,rx,rz,y=.012){disk('contact',x,y,z,rx,rz)}
  contact(-3.73,2,.56,4.6);contact(7.43,-.45,.64,4.25);

  function front(data){
    const {name,x,yaw,near,far,start,bays,frame,wall,h,doorOpening,covered}=data;
    const zAt=u=>-Math.sin(yaw)*u;
    function wallPiece(u,y,w,height,depth=.24,key=wall){
      box(key,u,y,0,w,height,depth);
      block(x,zAt(u),depth,w,y-height/2,y+height/2,'zid');
    }
    function pane(u,y,w,height,blocking=true){
      const lip=.041;
      box(frame,u-w/2+lip/2,y,0,lip,height,.083);
      box(frame,u+w/2-lip/2,y,0,lip,height,.083);
      box(frame,u,y-height/2+lip/2,0,w,lip,.083);
      box(frame,u,y+height/2-lip/2,0,w,lip,.083);
      face('glass',u,y,.010,w-2*lip,height-2*lip);
      if(blocking)block(x,zAt(u),.075,w,y-height/2,y+height/2,'staklo');
    }
    function doorLeaf(w,height,base){
      const leafBuilder=new Builder(app,mats,'Vrata · '+name,true),before=b;
      b=leafBuilder;
      for(const u of [.035,w-.035])box(frame,u,height*.5,0,.07,height,.07);
      for(const y of [.052,1.02,height-.035])box(frame,w*.5,y,0,w,.07,.07);
      face('glass',w*.5,.535,0,w-.13,.83);
      face('glass',w*.5,(1.06+height-.064)*.5,0,w-.13,height-1.13);
      for(const side of [-1,1]){
        rod('metal',[w-.13,.97,side*.075],[w-.13,1.17,side*.075],.014,.014,7);
        for(const y of [.97,1.17])rod('metal',[w-.13,y,0],[w-.13,y,side*.075],.013,.013,6);
      }
      if(frame==='lapFrame')badge('lapLogo',w*.5,1.59,.015,.25,.25);
      const leaf=b.finish(root);
      b=before;
      leaf.setPosition(x,0,zAt(base));leaf.setEulerAngles(0,yaw*180/Math.PI,0);
      const door={x,z:zAt(base),w,h:height,base:yaw*180/Math.PI,swing:96,open:false,t:0,leaf,
        aim:{x,y:1.28,z:zAt(base+.55*w)}};
      doors.push(door);
      items.push({door,r:.53,label:()=> (door.open?'Zatvori vrata':'Otvori vrata')+' · '+name,
        act:ctx=>{door.open=!door.open;ctx.sound('door')}});
    }
    at(x,0,0,yaw,()=>{
      const gaps=[...bays];
      if(covered)gaps.push(covered);
      gaps.sort((a,b)=>a[0]-b[0]);
      let u=start;
      for(const [a,end,low,top,kind] of gaps){
        if(a>u)wallPiece((a+u)/2,h/2,a-u,h);
        if(low)wallPiece((a+end)/2,low/2,end-a,low);
        wallPiece((a+end)/2,(top+h)/2,end-a,h-top);
        if(kind==='vrata'){
          const [hinge,width,height]=doorOpening;
          if(hinge-a>.06)pane((hinge+a)/2,top/2,hinge-a,top);
          if(end-hinge-width>.06){
            pane((end+hinge+width)/2,height/2,end-hinge-width,height);
            box(frame,(end+hinge+width)/2,1.02,0,end-hinge-width,.06,.085);
          }
          pane((hinge+end)/2,(top+height)/2,end-hinge,top-height);
          box(frame,hinge-.025,height/2,0,.055,height,.092);
          doorLeaf(width,height,hinge);
        }else if(kind==='prozor'){
          pane((a+end)/2,(low+top)/2,end-a,top-low);
          box(frame,(a+end)/2,1.02,0,end-a,.047,.09);
          if(end-a>1.17)box(frame,(a+end)/2,(low+top)/2,0,.052,top-low,.094);
          box('sill',(a+end)/2,low-.014,.019,end-a+.08,.047,.20);
        }
        u=end;
      }
      if(far>u)wallPiece((u+far)/2,h/2,far-u,h);
      box(wall,(start+far)/2,(near+h)/2,0,far-start,near-h,.36);
      if(frame==='lapFrame')box('concrete',(start+far)/2,h+.006,.04,far-start,.085,.38);
      box('moss',(start+far)/2,.041,.134,far-start,.072,.012);
      const upper=frame==='yellow'?[-5.48,-1.84,.18,2.45,4.58]:[-3.3,-.74,2.16,4.38];
      for(const u of upper){
        box('concrete',u,4.16,.192,1.10,1.86,.044);
        face('upGlass',u,4.16,.219,.95,1.69);
        box('white',u,3.28,.27,1.14,.067,.196);
        box('white',u,4.05,.23,1.00,.046,.071);
        const blinds=frame==='yellow'&&u<-.9;
        if(blinds){
          box('blind',u,4.19,.233,.89,1.56,.048);
          for(let i=0;i<24;i++)box('metal',u,3.47+i*.061,.261,.87,.008,.013);
        }
      }
      if(frame==='yellow'){
        for(const u of [.18,2.46,4.58]){
          box('concrete',u,5.63,.40,1.78,.16,.79);
          for(const d of [-.65,.65])box('metal',u+d,5.93,.75,.029,.51,.027);
          box('metal',u,6.18,.75,1.37,.026,.031);
        }
        box('moss',-1.34,1.32,.15,.13,2.64,.15);
        box('blind',-1.34,4.49,.20,.075,3.73,.076);
        box('concrete',-1.31,2.79,.45,.082,.09,.75);
        at(-1.32,0,.74,Math.PI/2,()=>{
          badge('millLogo',0,3.00,.01,.62,.74);
          badge('millName',0,2.53,.014,.61,.20);
        });
        at(-1.32,0,.74,-Math.PI/2,()=>{
          badge('millLogo',0,3.00,.01,.62,.74);
          badge('millName',0,2.53,.014,.61,.20);
        });
      }else{
        for(const u of [-2.05,2.5]){
          box('white',u,2.96,.29,.61,.40,.34);
          box('blind',u-.11,2.96,.472,.28,.28,.023);
        }
        box('lapFrame',1.02,1.41,.17,.10,2.82,.095);
        box('blind',1.02,4.37,.17,.085,3.15,.088);
        badge('lapLogo',1.76,1.69,.06,.55,.55);
        badge('panName',1.76,.66,.059,.67,.36);
      }
    });
  }
  swap('Pročelje Millennium');
  front({name:'Millennium',x:-3.9,yaw:Math.PI/2,near:6.25,start:-10.15,far:7.45,h:2.81,wall:'facade',frame:'yellow',
    covered:[-6.45,-4,0,2.48,'prolaz'],
    bays:[[-3.74,-2.10,0,2.37,'vrata'],[-1.17,.54,.10,2.35,'prozor'],[.93,2.03,.10,2.32,'prozor'],[2.53,3.50,.11,2.31,'prozor']],
    doorOpening:[-3.71,.94,2.0]});
  at(-3.746,0,8.15,Math.PI/2,()=>{
    box('metal',0,.91,0,2.65,1.78,.065);
    for(let i=0;i<8;i++)box('edge',0,.12+i*.22,.043,2.67,.022,.036);
    for(const u of [-1.34,-.24,1.34])box('lapFrame',u,.91,.05,.035,1.83,.07);
  });
  box('sill',-3.76,.009,3.03,.63,.017,1.37);
  floor('tunnelFloor',CAFE_AREAS[4].rect,.006,.6,.6);
  mass('tunnel',-5.67,1.23,6.46,3.65,2.46,.21,'zid');
  mass('tunnel',-5.67,2.57,5.23,3.65,.18,2.5,'strop');
  floor('paving',[-10,4,-7.5,6.45],.005,.58,.54);

  swap('Pročelje Lap');
  front({name:'Lap',x:7.6,yaw:-Math.PI/2,near:6.12,start:-7.7,far:8.5,h:2.76,wall:'oldFacade',frame:'lapFrame',
    bays:[[-3.59,-2.08,.75,2.29,'prozor'],[-1.25,1.0,0,2.35,'vrata'],[1.13,2.37,.11,2.34,'prozor']],
    doorOpening:[-.81,.99,1.99]});

  function deck(area,key,courseX,courseZ){
    const [x0,z0,x1,z1]=area.rect,x=(x0+x1)/2,z=(z0+z1)/2;
    box('edge',x,.031,z,x1-x0,.064,z1-z0);
    floor(key,[x0+.025,z0+.025,x1-.025,z1-.025],.065,courseX,courseZ);
    rugs.push({x,z,w:x1-x0,d:z1-z0,lo:.034,hi:.065,surface:'pod'});
  }
  function table(x,z,style,h=.74,y=.065){
    const decorated=style==='mill',r=h>1?.27:decorated?.35:.36;
    at(x,y,z,0,()=>{
      const base=decorated?'whiteTop':h>1&&style==='blue'?'blue':'black';
      const profile=style==='blue'
        ?[[.226,0],[.226,.022],[.13,.052],[.126,.10],[.111,h-.045]]
        :[[.217,0],[.218,.023],[.055,.046],[.042,.125],[.041,h-.045]];
      b.lathe(base,0,0,0,profile,18);
      if(style==='blue')b.lathe('metal',0,0,0,[[.193,.092],[.210,.10],[.212,.12],[.195,.132]],18);
      if(decorated){
        for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])
          at(0,0,0,a,()=>rod(base,[0,.21,0],[.24,.023,0],.030,.018,7));
      }
      tabletop(decorated?'whiteTop':'greyTop',0,0,r,h);
    });
    block(x,z,r*2,r*2,0,h+y,'namještaj');contact(x,z,r*1.43,r*1.43,y+.006);
  }
  function chair(x,z,yaw,style){
    const lounge=style==='arm',w=lounge?.64:.50,d=lounge?.65:.54,y=.065;
    at(x,y,z,yaw,()=>{
      for(const a of [-1,1])for(const s of [-1,1]){
        rod('black',[a*w*.47,.013,s*d*.45],[a*w*.40,.405,s*d*.36],.016,.016,6);
      }
      box('woven',0,.424,0,w*.91,.069,d*.90,.021);
      b.grid('woven',10,3,(u,v)=>{
        const a=(u-.5)*Math.PI*.83;
        return [[w*.69*Math.sin(a),.44+.40*v,.038-d*.50*Math.cos(a)-.064*v],
          [Math.sin(a)*.5,.12,Math.cos(a)],[u*.43,v*.56]];
      });
      for(let j=0;j<7;j++){
        const h=.486+j*.05,z=-d*.456-.008*j;
        rod('weave',[-w*.35,h,z],[w*.35,h,z],.005,.005,4);
      }
      if(lounge)for(const side of [-1,1])box('woven',side*w*.456,.323,0,.058,.64,d*.88,.013);
      else for(const side of [-1,1]){
        rod('black',[side*w*.46,.61,-d*.39],[side*w*.49,.60,d*.30],.018,.017,5);
        rod('black',[side*w*.49,.60,d*.30],[side*w*.42,.43,d*.33],.016,.016,5);
      }
    });
    const cross=Math.abs(Math.sin(yaw))>.7;
    block(x,z,cross?d:w,cross?w:d,y,.905,'namještaj');contact(x,z,w*.70,d*.71,.072);
  }
  function group(x,z,style,sides){
    table(x,z,style);
    for(const dir of sides){
      const a=dir*Math.PI/2;
      chair(x+.64*Math.sin(a),z+.64*Math.cos(a),a+Math.PI,'table');
    }
  }
  function awning(x,z,w,d,key){
    const trim=key==='red'?'darkRed':'greenDark';
    const slope=key==='red'?.29:.20;
    b.grid(key,1,1,(u,v)=>[[x+(u-.5)*w,2.39+u*slope,z+(v-.5)*d],[0,1,0],[u,v]]);
    for(const sz of [-1,1])rod(trim,[x-w/2,2.38,z+sz*d/2],[x+w/2,2.38+slope,z+sz*d/2],.026,.026,6);
    box(trim,x-w/2,2.315,z,.042,.16,d);
    for(const sx of [-1,1]){
      for(const sz of [-1,1]){
        const px=x+sx*(w/2-.08),pz=z+sz*d/2,top=2.39+(sx+1)*slope/2;
        rod('white',[px,.065,pz],[px,top,pz],.037,.037,8);
        block(px,pz,.095,.095,.064,top,'stup');
        contact(px,pz,.16,.16,.073);
      }
    }
    contact(x,z,w*.64,d*.65,.070);
  }
  function planter(x,z,w,d,h){
    mass('black',x,h*.5+.066,z,w,h,d,'namještaj');
    box('edge',x,h+.067,z,w+.062,.053,d+.05,.006);
    for(let i=0;i<7;i++){
      const u=(i+.5)/7-.5;
      b.soft(i%3?'shrub':'shrubLight',x+u*w*.94,h+.288+.064*Math.sin(i*3),z+.11*Math.cos(i*2),
        w*.28,.40,d*.84,.6);
    }
  }
  function tree(x,z,seed){
    const ground=.065;
    block(x,z,.43,.43,ground,3.43,'stablo');
    rod('bark',[x,ground,z],[x+.14,2.11,z-.079],.239,.136,9);
    rod('bark',[x+.14,2.11,z-.079],[x+.28,4.89,z-.15],.137,.034,8);
    const random=i=>.5+.5*Math.sin(i*177.19+seed*3.71);
    for(let i=0;i<11;i++){
      const az=i*2.39+seed,dx=Math.sin(az),dz=Math.cos(az),y=1.97+i*.25,len=1.28+random(i)*1.12;
      const start=[x+.14,y,z-.12],fork=[x+dx*len*.66,y+.84,z+dz*len*.66];
      rod('bark',start,fork,.083-i*.005,.027,6);
      for(let j=0;j<4;j++){
        const a=az+(j-1.5)*.51,r=len*(.81+.16*j);
        const end=[x+Math.sin(a)*r,y+1.12+j*.22,z+Math.cos(a)*r];
        rod('twig',fork,end,.022,.005,5);
        for(const turn of [-1,1]){
          const tip=[end[0]+Math.sin(a+turn*.42)*.34,end[1]+.28,end[2]+Math.cos(a+turn*.42)*.34];
          rod('twig',end,tip,.005,.0015,4);
          if(seed===4&&(i+j)%3===0)b.soft('leafFall',tip[0],tip[1],tip[2],.063,.033,.055,.65);
        }
      }
    }
  }

  swap('Terasa Millennium');
  deck(CAFE_AREAS[2],'grayDeck',.70,.47);
  group(-.20,1.91,'mill',[1,3]);
  group(-.20,-1.64,'mill',[1,3,2]);
  awning(-.16,.45,2.37,5.22,'red');
  const valance=document.createElement('canvas');valance.width=1024;valance.height=96;
  const ink=valance.getContext('2d');
  ink.fillStyle='#9d2830';ink.fillRect(0,0,1024,96);
  ink.fillStyle='#eee6d4';ink.textAlign='center';ink.textBaseline='middle';ink.font='600 55px Arial';
  ink.fillText('Caffe bar MILLENNIUM',512,51);
  const awningTexture=new pc.Texture(app.graphicsDevice,{width:1024,height:96,mipmaps:true});awningTexture.setSource(valance);
  mats.valance=mats.red.clone();mats.valance.diffuseMap=awningTexture;mats.valance.diffuse.set(1,1,1);mats.valance.update();
  at(-1.369,0,.45,-Math.PI/2,()=>face('valance',0,2.315,0,5.18,.155));
  table(-3.52,1.16,'blue',1.016,0);
  planter(.40,-3.88,1.16,.49,.43);
  tree(.95,3.71,4);

  swap('Terasa Lap');
  deck(CAFE_AREAS[3],'woodDeck',.73,.59);
  group(4.64,-2.62,'lap',[0,1,3]);
  group(4.32,.18,'lap',[0,2]);
  group(4.57,2.38,'lap',[1,3]);
  awning(4.58,-1.30,2.85,3.88,'green');
  mass('grayDeck',5.49,.415,2.0,1.29,.71,.50,'namještaj');
  tree(5.43,-4.11,9);
  mass('woodDeck',5.45,.18,-4.13,1.00,.23,1.0,'namještaj');
  chair(3.30,2.91,Math.PI,'arm');
  chair(3.30,1.56,0,'arm');
  mass('greyTop',3.3,.52,2.24,.58,.056,.67,'namještaj');
  for(const dx of [-.23,.23])for(const dz of [-.27,.27])rod('black',[3.3+dx,.065,2.24+dz],[3.3+dx,.522,2.24+dz],.022,.022,6);
  at(6.10,0,2.97,0,()=>{
    b.lathe('cream',0,0,0,[[.06,.75],[.155,1.17],[.082,2.35],[.009,2.47]],10);
    rod('black',[0,.065,0],[0,2.43,0],.030,.027,8);
  });
  block(6.10,2.97,.23,.23,.065,2.48,'stup');
  table(7.19,-1.76,'lap',1.05,0);
  planter(3.41,-4.45,.71,.48,.41);

  swap('Rub ulice');
  // Broad silhouettes seen from the spawn photo. The street stays beyond
  // the playable court, and does not add another destination.
  function streetFront(x,w,h,key){
    box(key,x,h/2,-13.02,w,h,4.9);
    for(const s of [-1,1]){
      b.grid('roof',1,1,(u,v)=>[[x+(u-.5)*(w+.20),h+.05+v*1.28,-13.02+s*(1-v)*2.55],
        [0,.9,s*.35],[u,v]]);
      for(let i=0;i<13;i++)box('roofLines',x,h+.058+i*.091,-13.02+s*(2.55-i*.181),w+.18,.027,.039);
    }
    for(let i=0;i<Math.floor(w/1.76);i++){
      const u=x-w/2+1.06+i*1.77;
      box('white',u,1.34,-10.54,.78,1.05,.085);face('upGlass',u,1.36,-10.49,.66,.91);
    }
  }
  streetFront(-4.4,6.9,3.06,'streetWhite');
  streetFront(8.65,6.78,2.93,'streetWhite');
  floor('paving',[7.6,3.63,10.7,10.15],.002,.58,.54);
  // The adjoining wing starts at Lap's end wall, clear of the café itself.
  box('oldFacade',9.39,3.06,6.465,3.35,6.12,5.69);
  box('oldFacade',9.38,3.06,-6.09,3.35,6.12,3.95);
  // The sky is sampled from the spawn photograph and sits behind the roofs.
  // Mirror the photo at the seams of the distant ring.
  b.grid('clouds',64,1,(u,v)=>{
    const a=2*Math.PI*u;
    return [[2+39*Math.cos(a),-1+v*33,1+39*Math.sin(a)],
      [-Math.cos(a),0,-Math.sin(a)],[1-Math.abs((u*8)%2-1),1-v]];
  });
  b.finish(root);
  const [millennium,lap]=CAFE_AREAS;
  await buildCafeInteriors(app,root,solids,millennium.rect,lap.rect,mats);
  const restaurant=await buildCafeRetail(app,root,{solids,doors,items,rugs},mats);
  return {solids,doors,items,windowPanes:[],rugs,restaurant};
}
