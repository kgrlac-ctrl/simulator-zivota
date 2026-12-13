/* Reference apartment. Dimensions in metres, estimated from the photographs.
   The room rectangles define the floor, map and first-person navigation. */
const STAN_ROOMS=[
  {id:'boravak',name:'Dnevni boravak',rect:[-3.85,-2.05,.80,2.45],spawn:[.22,1.77,29]},
  {id:'blagovaonica',name:'Blagovaonica',rect:[.80,-2.83,4.72,-.06],spawn:[1.23,-.83,-5]},
  {id:'kuhinja',name:'Kuhinja',rect:[.80,-.06,4.72,2.45],spawn:[3.38,1.69,-120]},
  {id:'hodnik',name:'Hodnik',rect:[.80,2.45,4.72,3.87],spawn:[1.05,3.17,-83]},
  {id:'soba',name:'Spavaća soba',rect:[-.55,3.87,3.94,7.62],spawn:[1.49,4.40,172]}
];
const STAN_OPENINGS=[[.80,-1.96,.80,2.39],[.83,-.06,4.67,-.06],[.88,2.45,2.86,2.45],[1.02,3.87,1.99,3.87]];
const STAN_LIGHTING={
  windows:[[-3.93,1.68,-.58,2.42,1.50,'x'],[2.62,1.78,-2.92,3.29,1.43,'z'],[1.69,1.67,7.71,2.26,1.62,'z']],
  lamps:[[-1.76,2.49,.22,.11],[2.12,2.05,.20,.16],[3.83,2.37,3.05,.16],[1.60,2.45,5.63,.19]],
  sun:[[-.74,.47,-.40],[-.65,.53,-.42],[-.69,.50,-.37]]
};
async function buildApartment(app,root=app.root){
  const {Builder,loadMaterials}=window.apartmentGeometry;
  const palette={
    plaster:['#f5f2ee','zbuka'],ivory:['#eeeae1'],trim:['#e8e8e5'],door:['#e9e9e3','vrata'],
    oak:['#fff1dc','novi/ormar'],birch:['#fff5e3','novi/breza'],walnut:['#a47962','novi/ormar'],woodFloor:['#ffffff','novi/parket'],
    tile:['#f2f1ec','novi/plocice'],grout:['#969691'],
    cloth:['#ece3d2','novi/tkanina'],linen:['#f4eee0','lan'],teal:['#29978a','novi/tkanina'],ochre:['#da9b52','novi/tkanina'],
    deskBlue:['#478894','novi/tkanina'],duvet:['#fffcf4','novi/posteljina'],
    rugBed:['#fffcf0','novi/tepih-soba'],rugLiving:['#fefff7','novi/tepih-boravak'],
    mural:['#ffffff','novi/tapeta'],muralEdge:['#ffffff','novi/tapeta-rub'],books:['#f1e4d7','novi/knjige'],
    black:['#292827'],charcoal:['#484440'],screen:['#1b2020'],tvOn:['#cbc6ae','planine',.37],
    chrome:['#c1c0b9'],steel:['#989b96'],glass:['#888f85'],pane:['#9cb6ba'],
    drape:['#f4f4ef','zavjesa'],blueDrape:['#d6e5ec','novi/zavjesa'],blind:['#9ba9ad'],
    bulb:['#fff8e7',null,.51],shade:['#2c2d2b','platno'],
    radio:['#eee3ce','novi/radio'],keyboard:['#e1e2e0','novi/tipkovnica'],
    ovenPhoto:['#d4cec1','pecnica'],water:['#9dcad3'],mirror:['#b8b7ac'],
    neighbourhood:['#ffffff','novi/pogled-vani']
  };
  const mats=await loadMaterials(app,palette,'novi/svjetlo.json'),H=2.69,PI=Math.PI,TAU=PI*2;
  const solids=[],windowPanes=[],rugs=[],items=[],doors=[];
  let b=new Builder(app,mats,'Zidovi stvarnog stana');
  const box=(...args)=>b.box(...args),soft=(...args)=>b.soft(...args),at=(...args)=>b.at(...args);
  const rod=(...args)=>b.rod(...args),lathe=(...args)=>b.lathe(...args);
  const block=(x,z,w,d,lo,hi)=>solids.push({x,z,w,d,lo,hi});
  const interaction=(x,y,z,r,label,act)=>items.push({x,y,z,r,label,act});
  const swap=name=>{b.finish(root);b=new Builder(app,mats,name)};
  function part(name,fn){const saved=b;b=new Builder(app,mats,name,true);fn();const e=b.finish(root);b=saved;return e;}
  function quad(key,x,y,z,w,h,step=.24){
    b.grid(key,Math.ceil(w/step),Math.ceil(h/step),(u,v)=>[[x+(u-.5)*w,y+(v-.5)*h,z],[0,0,1],[u,v]]);
  }
  function frame(key,w,h,y,depth=.035,gauge=.044,z=0){
    for(const s of [-1,1]){
      box(key,s*w/2,y,z,gauge,h+gauge,depth,.003);
      box(key,0,y+s*h/2,z,w,gauge,depth,.003);
    }
  }
  function wall(axis,c,a,end,holes=[]){
    const cuts=[a,...holes.flatMap(h=>h.slice(0,2)),end].sort((a,b)=>a-b);
    for(let i=0;i<cuts.length-1;i++){
      const l=cuts[i],r=cuts[i+1],m=(l+r)/2;
      if(r-l<.001)continue;
      const gap=holes.find(([lo,hi])=>m>lo&&m<hi);
      for(const [low,high] of gap?[[0,gap[2]],[gap[3],H]]:[[0,H]]){
        if(high-low<.002)continue;
        const x=axis==='x'?c:m,z=axis==='x'?m:c,w=axis==='x'?.125:r-l,d=axis==='x'?r-l:.125;
        box('plaster',x,(low+high)/2,z,w,high-low,d);block(x,z,w,d,low,high);
        if(low===0)box('trim',x,.031,z,w+(axis==='x'?.024:0),.062,d+(axis==='z'?.024:0),.003);
      }
    }
  }
  function radiator(x,z,angle,w,y=.43){
    at(x,0,z,angle,()=>{
      box('trim',0,y,0,w,.54,.092,.012);
      for(let j=0;j<Math.ceil(w/.068);j++)box('ivory',-w/2+.033+j*.068,y,.052,.044,.51,.074,.009);
      rod('trim',[-w*.49,.14,.026],[-w*.49,.047,.026],.014);
    });
  }
  function windowAt(x,z,angle,w,lo,hi,count,style){
    const y=(lo+hi)/2,h=hi-lo;
    windowPanes.push({x,z,w:angle===PI/2?.032:w,d:angle===PI/2?w:.032,lo,hi,surface:'staklo'});
    at(x,0,z,angle,()=>{
      frame('trim',w,h,y,.16,.069);
      const sash=w/count;
      for(let j=0;j<count;j++){
        const sx=(j+.5-count/2)*sash;
        at(sx,0,0,0,()=>{
          frame('trim',sash-.051,h-.077,y,.08,.046,.036);
          quad('pane',0,y,.022,sash-.102,h-.13,2);
          box('chrome',sash*.39,y+.024,.092,.019,.073,.018,.005);
        });
      }
      box('ivory',0,lo-.045,.044,w+.16,.066,.235,.011);
      for(let i=0;i<Math.floor(h*.55/.039);i++)box('blind',0,hi-.068-i*.039,-.055,w-.039,.034,.027,.003);
      if(!style)return;
      const key=style==='blue'?'blueDrape':'drape';
      const bottom=style==='blue'?.71:.10;
      box('trim',0,H-.035,.13,w+.28,.030,.078,.003);
      for(const side of [-1,1]){
        const span=w*.53;
        b.grid(key,42,12,(u,v)=>{
          const a=u*TAU*(style==='blue'?6:8)+side*.61;
          const fold=.026*Math.cos(a)+.008*Math.sin(v*5+u*7);
          return [[side*w*.251+(u-.5)*span,bottom+(H-.068-bottom)*v+.012*Math.sin(a),.21+fold],
            [.56*Math.sin(a),0,1],[u*(style==='blue'?3:1.55),v]];
        });
      }
    });
  }

  wall('x',-3.85,-2.05,2.45,[[-1.79,.63,.94,2.43]]);
  wall('z',-2.05,-3.85,.80);
  wall('x',.80,-2.83,-2.05);
  wall('z',-2.83,.80,4.72,[[.98,4.27,1.055,2.48]]);
  wall('x',4.72,-2.83,3.87);
  wall('z',2.45,-3.85,4.72,[[.88,2.86,0,2.31]]);
  wall('x',.80,2.45,3.87);
  wall('z',3.87,-.55,4.72,[[1.02,1.99,0,2.17]]);
  wall('x',-.55,3.87,7.62);wall('x',3.94,3.87,7.62);
  wall('z',7.62,-.55,3.94,[[.56,2.82,.88,2.50]]);
  // The actual wall finish carries across the short return beside the four-part window.
  quad('mural',-1.525,H/2,-1.983,4.65,H);
  at(.866,H/2,-2.418,PI/2,()=>quad('muralEdge',0,0,0,.72,H));
  windowAt(-3.85,-.58,PI/2,2.42,.94,2.43,2,'white');
  windowAt(2.625,-2.83,0,3.29,1.055,2.48,4);
  windowAt(1.69,7.62,PI,2.26,.88,2.50,2,'blue');
  radiator(-3.70,-.58,PI/2,1.71);
  radiator(2.625,-2.69,0,2.90,.47);
  radiator(1.69,7.47,PI,1.55,.39);

  function floor(rect,key){
    const [x0,z0,x1,z1]=rect;
    b.grid(key,Math.ceil((x1-x0)/.17),Math.ceil((z1-z0)/.17),(u,v)=>{
      const x=x0+(x1-x0)*u,z=z1-(z1-z0)*v,rate=key==='tile'?2.29:.405;
      return [[x,.004,z],[0,1,0],[x*rate,z*rate]];
    });
  }
  for(const r of STAN_ROOMS){
    const [x0,z0,x1,z1]=r.rect;
    if(r.id==='blagovaonica'){
      floor([x0,z0,x1,-.60],'woodFloor');floor([x0,-.60,x1,z1],'tile');
    }else floor(r.rect,r.id==='boravak'||r.id==='soba'?'woodFloor':'tile');
    box('ivory',(x0+x1)/2,H+.042,(z0+z1)/2,x1-x0,.084,z1-z0);
  }
  // Existing bedroom door opens inward. The entrance and visible hall door
  // are closed boundaries because the photographs do not show beyond them.
  function doorLeaf(w,h){
    box('door',w/2,h/2,0,w-.032,h-.036,.053,.008);
    for(const side of [-1,1]){
      box('chrome',w-.109,1.01,side*.037,.033,.128,.018,.004);
      rod('chrome',[w-.111,1.05,side*.047],[w-.111,1.05,side*.10],.010);
      rod('chrome',[w-.111,1.05,side*.10],[w-.224,1.05,side*.105],.013,.011);
    }
  }
  const door= {x:1.02,z:3.87,w:.97,h:2.17,base:0,swing:-94,open:true,t:1,
    leaf:part('Krilo vrata spavaće sobe',()=>doorLeaf(.97,2.17))};
  door.leaf.setPosition(door.x,0,door.z);door.leaf.setEulerAngles(0,-94,0);
  doors.push(door);items.push({r:.49,door,label:()=>door.open?'Zatvori vrata':'Otvori vrata',act:ctx=>{door.open=!door.open;ctx.sound('door')}});
  at(1.505,0,3.87,0,()=>frame('trim',1.015,2.17,1.083,.174,.059));
  at(4.643,0,3.17,-PI/2,()=>{
    frame('trim',.971,2.16,1.08,.054,.068);
    at(-.467,0,.022,0,()=>doorLeaf(.934,2.14));
    frame('trim',.726,1.86,1.072,.013,.028,.064);
    lathe('chrome',0,1.51,.059,[[.012,0],[.012,.013]],10);
  });
  interaction(4.55,1.14,3.17,.54,()=>'Provjeri ulazna vrata',ctx=>{ctx.sound('door');ctx.note('Ulazna vrata su zatvorena.')});
  at(3.43,0,3.79,PI,()=>{
    frame('trim',.79,2.08,1.04,.048,.052);
    at(-.369,0,.021,0,()=>doorLeaf(.738,2.05));
  });

  function rug(x,z,w,d,key){
    b.grid(key,Math.ceil(w/.19),Math.ceil(d/.19),(u,v)=>[[x+(u-.5)*w,.020,z+(.5-v)*d],[0,1,0],[u,v]]);
    rugs.push({x,z,w,d,lo:.009,hi:.021,surface:'pod'});
  }
  function cabinet(x,z,w,d,h,yaw,doorsCount=2,key='oak'){
    at(x,0,z,yaw,()=>{
      box(key,0,h/2,0,w,h,d,.013);
      box('walnut',0,.044,d*.42,w-.07,.087,.07,.004);
      for(let j=0;j<doorsCount;j++){
        const a=w/doorsCount,m=(j+.5-doorsCount/2)*a;
        box(key,m,h/2+.024,d/2+.014,a-.012,h-.071,.036,.006);
        if(h>1.3)soft('walnut',m+(j%2?-1:1)*a*.31,h*.484,d/2+.040,.029,.035,.027,.8);
        else rod('chrome',[m-.059,h*.68,d/2+.040],[m+.059,h*.68,d/2+.040],.008);
      }
    });const cross=Math.abs(Math.sin(yaw))>.7;block(x,z,cross?d:w,cross?w:d,0,h);
  }
  function shelves(x,z,angle,w,h,d,rows,columns,shoe=false){
    at(x,0,z,angle,()=>{
      box('walnut',0,h/2,-d*.445,w,h,.032);
      const base=shoe?.23:.09;
      box(shoe?'ivory':'oak',0,base/2,0,w,base,d,.007);
      for(let i=0;i<=columns;i++)box('oak',(i/columns-.5)*w,h/2,0,.040,h,d,.005);
      for(let i=0;i<=rows;i++)box('oak',0,base+i*(h-base)/rows,0,w,.038,d,.005);
      for(let i=0;i<columns;i++){
        quad('books',((i+.5)/columns-.5)*w,(base+h)/2,-d*.15,w/columns-.047,h-base-.057,1);
      }
    });const cross=Math.abs(Math.sin(angle))>.7;block(x,z,cross?d:w,cross?w:d,0,h);
  }
  function tv(x,y,z,angle,w,interactHere){
    const h=w*.59;
    at(x,y,z,angle,()=>{
      box('black',0,.022,.017,w*.45,.041,.19,.014);
      box('black',0,.073,.006,.165,.098,.058,.009);
      box('black',0,.104+h/2,0,w,h,.055,.013);
      quad('screen',0,.104+h/2,.029,w-.031,h-.030,1.4);
    });
    if(interactHere){
      const on=part('Prikaz na televizoru',()=>quad('tvOn',0,0,0,w-.032,h-.031,1.4));
      on.setPosition(x+.033*Math.sin(angle),y+.104+h/2,z+.033*Math.cos(angle));on.setEulerAngles(0,angle/PI*180,0);on.enabled=false;
      interaction(x,y+.104+h/2,z,.49,()=>on.enabled?'Ugasi televizor':'Upali televizor',
        ctx=>{on.enabled=!on.enabled;ctx.sound('tv')});
    }
  }
  function sofa(x,z,yaw,w,key,collide=true){
    at(x,0,z,yaw,()=>{
      soft(key,0,.278,0,w,.333,.86,.29);
      soft(key,0,.651,-.313,w*.91,.59,.22,.37);
      for(const s of [-1,1]){
        soft(key,s*w*.439,.472,.014,w*.14,.395,.85,.39);
        soft(key,s*w*.204,.451,.065,w*.415,.159,.64,.40,.006);
        soft(key,s*w*.204,.713,-.244,w*.425,.415,.213,.48,.012);
        for(const z of [-.283,.28])box('black',s*w*.37,.067,z,.061,.123,.064,.008);
      }
    });
    if(collide){const cross=Math.abs(Math.sin(yaw))>.7;block(x,z,cross?.87:w,cross?w:.87,0,1.0)}
  }
  function spot(x,z){
    lathe('trim',x,H-.04,z,[[0,0],[.084,0],[.084,.030],[0,.03]],18);
    for(let j=0;j<3;j++){
      const a=j*TAU/3,dx=Math.sin(a),dz=Math.cos(a);
      rod('ivory',[x+dx*.034,H-.035,z+dz*.034],[x+dx*.082,H-.122,z+dz*.082],.025,.028,10);
      soft('bulb',x+dx*.088,H-.124,z+dz*.088,.040,.026,.040,.7);
    }
  }
  function desk(x,z,yaw,w,d){
    at(x,0,z,yaw,()=>{
      box('oak',0,.742,0,w,.047,d,.013);
      for(const s of [-1,1])box('oak',s*(w*.5-.045),.355,0,.054,.708,d*.93,.006);
      box('oak',0,.50,-d*.43,w-.09,.27,.030,.005);
      box('oak',w*.27,.666,d*.28,w*.36,.111,.044,.007);
      rod('chrome',[w*.21,.667,d*.314],[w*.32,.667,d*.314],.009);
    });const cross=Math.abs(Math.sin(yaw))>.7;block(x,z,cross?d:w,cross?w:d,0,.77);
  }
  function officeChair(x,z,yaw){
    at(x,0,z,yaw,()=>{
      for(let i=0;i<5;i++){
        const a=i*TAU/5,xx=.28*Math.cos(a),zz=.28*Math.sin(a);
        rod('black',[0,.119,0],[xx,.064,zz],.018,.024,8);
        soft('black',xx,.045,zz,.059,.067,.053,.6);
      }
      rod('black',[0,.081,0],[0,.47,0],.028,.032);
      soft('deskBlue',0,.498,0,.49,.103,.47,.45);
      rod('black',[0,.46,-.08],[0,.68,-.20],.025);
      soft('deskBlue',0,.78,-.206,.481,.473,.123,.54);
    });block(x,z,.53,.53,0,.99);
  }

  swap('Dnevni boravak');
  sofa(-1.21,-1.54,0,2.43,'cloth');
  at(-1.44,.744,-1.34,.32,()=>soft('linen',0,0,0,.46,.39,.19,.54,.008));
  rug(-1.48,.23,2.88,2.21,'rugLiving');
  at(-1.30,0,.08,0,()=>{
    box('oak',0,.106,0,.99,.049,.61,.006);
    box('oak',0,.371,0,1.02,.054,.64,.008);
    for(const s of [-1,1])box('oak',s*.474,.229,0,.043,.258,.60,.008);
    box('walnut',0,.224,-.282,.918,.205,.048,.006);
    box('glass',0,.410,0,.943,.016,.562,.003);
  });block(-1.30,.08,1.03,.65,0,.418);
  shelves(-3.13,-.54,PI/2,2.04,1.07,.42,2,3,true);
  // A floor-standing cupboard and a rounded mirror flank the living-room window.
  cabinet(-3.42,1.76,.66,.63,2.19,PI/2,1);
  at(-3.770,1.415,.86,PI/2,()=>{
    b.grid('mirror',18,12,(u,v)=>{
      const y=(v-.5)*1.30;
      const width=.155*Math.sqrt(Math.max(.10,1-Math.max(0,Math.abs(y)-.38)**2/.285**2));
      return [[(2*u-1)*width,y,.020],[0,0,1],[u,v]];
    });
    for(const s of [-1,1])rod('walnut',[s*.148,-.48,.027],[s*.148,.48,.027],.014);
  });
  at(-1.77,0,2.11,PI,()=>{
    box('oak',0,.333,0,2.05,.54,.50,.013);
    box('chrome',0,.61,0,2.091,.055,.529,.006);
    box('oak',0,.647,0,2.09,.025,.53,.008);
    for(const s of [-1,1]){box('oak',-.67,.333+s*.128,.259,.65,.245,.034,.007);soft('chrome',-.67,.335+s*.128,.286,.034,.031,.019,.9);}
    box('walnut',.035,.336,.224,.627,.438,.044);
    box('oak',.035,.345,.264,.627,.053,.083);
    for(const x of [.550,.863]){
      box('glass',x,.34,.264,.302,.458,.032,.006);
      soft('chrome',x+(x<.7?.098:-.098),.346,.291,.042,.034,.019,.9);
    }
  });
  block(-1.77,2.11,2.10,.55,0,.68);
  tv(-1.82,.66,2.10,PI,1.26,true);
  at(-2.56,.66,2.06,PI-.18,()=>{
    box('walnut',0,.122,0,.292,.239,.131,.015);
    quad('radio',0,.117,.069,.267,.204,.3);
    box('charcoal',0,.244,0,.141,.020,.051,.003);
  });
  const radioPosition={x:-2.55,y:.79,z:1.97};
  interaction(radioPosition.x,radioPosition.y,radioPosition.z,.23,
    ()=>app.apartmentMedia?.isRadioOn()?'Ugasi radio':'Upali radio',ctx=>ctx.radio());
  at(-1.24,2.389,-1.895,0,()=>{
    box('ivory',0,0,0,.885,.247,.171,.037);
    box('charcoal',0,-.084,.082,.756,.023,.024,.004);
  });
  spot(-1.68,.37);

  swap('Blagovaonica');
  at(2.36,0,.16,0,()=>{
    const r=.689;
    lathe('oak',0,0,0,[[.291,.031],[.302,.069],[.309,.691],[r*.89,.710],[r,.735],[r,.758],[r*.98,.769]],48);
    b.grid('birch',48,10,(u,v)=>{
      const a=u*TAU,x=Math.cos(a)*r*.98*v,z=Math.sin(a)*r*.98*v;
      return [[x,.769,z],[0,1,0],[.5+x*.54,.5+z*.54]];
    });
    for(let j=0;j<38;j++){const a=j*TAU/38,dx=Math.cos(a),dz=Math.sin(a);rod('walnut',[dx*.300,.078,dz*.300],[dx*.310,.697,dz*.310],.0042,.0042,5);}
  });block(2.36,.16,1.30,1.31,0,.77);
  const sugarLines=Array.from({length:4},(_,i)=>{
    const x=2.488+i*.054,y=.773,z=.493;
    const line=part('Linija šećera '+(i+1),()=>{
      soft('ivory',0,.001,0,.023,.005,.129,.45);
      for(let j=0;j<20;j++){
        const grainX=Math.sin(j*12.39+i)*.0108,grainZ=(j/19-.5)*.123;
        box('trim',grainX,.003+(j%4)*.0004,grainZ,.0018,.0018,.0018);
      }
    });
    line.setPosition(x,y,z);
    return {line,x,y,z};
  });
  interaction(2.55,.783,.488,.54,
    ()=>sugarLines.some(({line})=>line.enabled)?'Sjedni za stol · Šećer':'Sjedni za stol',ctx=>ctx.table());
  function diningChair(x,z,yaw,key){
    at(x,0,z,yaw,()=>{
      for(const s of [-1,1])for(const t of [-1,1])rod('black',[s*.235,.018,t*.229],[s*.172,.444,t*.165],.012,.014,7);
      soft(key,0,.443,0,.558,.144,.51,.52);
      b.grid(key,28,8,(u,v)=>{
        const a=(u-.5)*PI*1.14, edge=Math.abs(u-.5)*2;
        return [[.283*Math.sin(a),.467+v*(.369-.142*edge),-.263*Math.cos(a)],[Math.sin(a),.18,-Math.cos(a)],[u*.83,v*.60]];
      });
      b.grid(key,28,8,(u,v)=>{
        const a=(u-.5)*PI*1.14, edge=Math.abs(u-.5)*2;
        return [[.271*Math.sin(a),.468+v*(.360-.139*edge),-.251*Math.cos(a)],[-Math.sin(a),.13,Math.cos(a)],[u*.83,v*.60]];
      });
    });block(x,z,.56,.52,0,.87);
  }
  diningChair(1.48,.72,PI*.71,'ochre');
  diningChair(2.68,.99,PI+.23,'teal');
  const guestSeat={x:2.87,z:-.69,yaw:-.41*180/PI};
  diningChair(guestSeat.x,guestSeat.z,-.41,'teal');
  sofa(2.92,-1.98,0,.81,'teal');
  lathe('teal',2.92,0,-1.28,[[.246,.029],[.251,.073],[.256,.345],[.231,.381],[0,.39]],28);
  block(2.92,-1.28,.49,.49,0,.39);
  desk(1.10,-1.79,PI/2,.82,.59);
  officeChair(1.71,-1.76,-PI/2);
  rod('black',[2.36,H-.013,.16],[2.36,2.36,.16],.006);
  b.grid('shade',44,13,(u,v)=>{
    const a=TAU*u,r=Math.max(.025,v),wave=.094*Math.cos(a*2)+.052*Math.sin(a);
    return [[2.36+.495*r*Math.cos(a),2.376-r*.209+r*r*wave+.004*Math.cos(a*39)*r,.16+r*.386*Math.sin(a)],
      [0,-1,0],[u*2,v]];
  });
  soft('bulb',2.36,2.220,.16,.116,.127,.116,.79);

  swap('Kuhinjski elementi');
  at(4.335,0,.555,-PI/2,()=>{
    const w=2.97;
    box('charcoal',0,.061,0,w,.114,.51);
    box('black',0,.425,0,w,.613,.576,.007);
    const tx=-.32,opening=.299,halfDepth=.195;
    for(const [a,end,z,d] of [[-1.496,tx-opening,0,.67],[tx+opening,1.496,0,.67],
      [tx-opening,tx+opening,-(.335+halfDepth)/2,.335-halfDepth],[tx-opening,tx+opening,(.335+halfDepth)/2,.335-halfDepth]]){
      box('birch',(a+end)/2,.905,z,end-a,.045,d,.005);
    }
    const divisions=[[-1.19,.58,'steel'],[-.595,.58,'black'],[0,.585,'black'],[.602,.587,'steel'],[1.19,.565,'black']];
    for(const [x,span,key] of divisions){
      box(key,x,.477,.317,span,.739,.038,.007);
      if(x===.602){
        quad('ovenPhoto',x,.475,.345,.493,.446,.6);
        box('steel',x,.778,.345,.552,.111,.025,.006);
        for(const s of [-1,1])soft('charcoal',x+s*.142,.779,.365,.035,.036,.023,.78);
      }
      rod('chrome',[x-.081,.813,.361],[x+.081,.813,.361],.009);
    }
    const superellipse=(s,p)=>Math.sign(s)*Math.abs(s)**p;
    b.grid('steel',40,8,(u,v)=>{
      const a=-u*TAU,c=Math.cos(a),s=Math.sin(a);
      return [[tx+(.344-.102*v)*superellipse(c,.16),.936-.165*v**2,(.228-.068*v)*superellipse(s,.16)],
        [v*c*.52,1,v*s*.52],[u,v]];
    });
    box('steel',tx,.767,0,.488,.018,.33,.017);
    lathe('charcoal',tx,.779,0,[[0,0],[.030,0],[.031,.003]],20);
    let p=[tx+.16,.944,-.238];
    for(let i=1;i<=16;i++){
      const t=i/16,q=[tx+.16,.944+.296*Math.sin(t*PI*.72),-.238+.234*t];rod('chrome',p,q,.011,.011,7);p=q;
    }
    box('black',.61,.937,0,.57,.018,.48,.012);
    for(const s of [-1,1])for(const t of [-1,1]){
      lathe('steel',.61+s*.126,.949,t*.119,[[.067,0],[.066,.008],[.047,.013],[0,.014]],16);
      box('charcoal',.61+s*.126,.963,t*.119,.147,.011,.018,.003);
    }
    for(let j=0;j<9;j++)for(let i=0;i<3;i++)box('tile',-w/2+.164+j*.328,1.043+i*.238,-.30,.323,.233,.025,.002);
    for(let i=0;i<5;i++){
      const x=-1.195+i*.595;
      box('birch',x,2.021,-.078,.581,.851,.432,.006);
      box('birch',x,2.014,.149,.577,.822,.037,.005);
      rod('chrome',[x-.082,1.655,.177],[x+.082,1.655,.177],.008);
    }
    box('steel',.608,1.59,.096,.61,.061,.398,.006);
    for(let j=0;j<4;j++)rod('trim',[-1.46,2.495+j*.039,-.25],[1.45,2.495+j*.039,-.25],.009);
  });
  block(4.335,.555,.68,2.98,0,.935);
  cabinet(4.352,-1.576,.82,.65,2.41,-PI/2,1,'birch');
  at(4.001,0,-1.576,-PI/2,()=>{
    box('black',0,1.119,0,.54,.295,.050,.009);
    box('chrome',0,1.117,.028,.501,.258,.014,.006);
    box('screen',-.053,1.117,.039,.330,.219,.009,.006);
    for(const y of [1.035,1.105,1.170])soft('charcoal',.187,y,.039,.032,.029,.022,.8);
  });
  const water=part('Voda iz slavine',()=>rod('water',[0,0,0],[0,.384,0],.005,.004,7));
  water.setPosition(4.342,.779,.395);water.enabled=false;
  interaction(4.24,1.14,.395,.33,()=>water.enabled?'Zatvori slavinu':'Otvori slavinu',
    ctx=>{water.enabled=!water.enabled;ctx.sound('water');ctx.note(water.enabled?'Voda teče.':'Slavina je zatvorena.')});
  interaction(4.04,1.87,-1.576,.42,()=>'Uzmi hladno pivo',ctx=>ctx.beer());

  swap('Spavaća soba i hodnik');
  rug(1.66,6.14,1.73,2.20,'rugBed');
  cabinet(2.44,4.217,.87,.564,2.19,0,2);
  shelves(3.105,4.167,0,.43,2.12,.47,5,1);
  cabinet(3.615,4.217,.586,.568,2.19,0,2);
  sofa(3.414,4.990,-PI/2,.84,'cloth');
  lathe('linen',2.682,0,4.96,[[.188,.013],[.201,.036],[.207,.378],[.194,.432],[0,.441]],28);
  block(2.682,4.96,.405,.405,0,.45);
  box('oak',3.309,.279,6.493,.949,.236,2.072,.014);
  for(const s of [-1,1])for(const t of [-1,1])box('walnut',3.309+s*.394,.124,6.493+t*.943,.076,.246,.071,.008);
  box('oak',3.309,.437,7.479,.970,.57,.104,.018);
  soft('linen',3.309,.454,6.52,.958,.230,2.004,.34);
  soft('duvet',3.303,.572,6.42,1.025,.185,1.850,.41,.017);
  at(3.32,0,7.18,.08,()=>soft('linen',0,.642,0,.713,.160,.425,.56,.009));
  block(3.309,6.506,1.021,2.10,0,.651);
  desk(-.192,6.52,PI/2,1.614,.614);
  officeChair(.461,6.48,-PI/2);
  tv(-.349,.769,6.559,PI/2,1.08,false);
  at(-.023,.769,6.414,PI/2,()=>{
    box('charcoal',0,.012,.014,.357,.021,.256,.004);
    b.grid('keyboard',1,1,(u,v)=>[[(u-.5)*.341,.024,(.5-v)*.240+.015],[0,1,0],[u,v]]);
    box('charcoal',0,.132,-.120,.356,.226,.018,.005);
    quad('screen',0,.135,-.109,.330,.196,.5);
  });
  const laptopScreen=part('Video na zaslonu laptopa',()=>quad('screen',0,0,0,.329,.195,.5));
  laptopScreen.setPosition(-.130,.904,6.414);laptopScreen.setEulerAngles(0,90,0);
  laptopScreen.enabled=false;
  interaction(-.075,.898,6.414,.27,()=>'Sjedni za laptop',ctx=>ctx.laptop());
  const portrait=part('Uokvirena slika',()=>{
    box('walnut',0,0,-.013,.751,.751,.031,.009);
    box('ivory',0,0,.006,.711,.711,.007);
    frame('walnut',.737,.737,0,.027,.020,.008);
    quad('screen',0,0,.012,.652,.652,1);
  });
  portrait.setPosition(-.466,1.616,5.439);portrait.setEulerAngles(0,90,0);
  spot(1.67,5.72);spot(3.55,3.20);
  b.finish(root);
  const bedroomLight=new pc.Entity('Rasvjeta spavaće sobe');
  bedroomLight.addComponent('light',{type:'omni',color:new pc.Color(1,.943,.84),intensity:.24,range:3.26,castShadows:false});
  bedroomLight.light.mask=2;bedroomLight.setPosition(1.67,2.48,5.72);root.addChild(bedroomLight);
  interaction(1.67,2.55,5.72,.34,()=>bedroomLight.enabled?'Ugasi svjetlo':'Upali svjetlo',
    ctx=>{bedroomLight.enabled=!bedroomLight.enabled;ctx.sound('switch')});

  b=new Builder(app,mats,'Vanjski pogled');
  // A small photo of the facade seen in the dining windows. The apartment
  // remains real geometry, including the sashes, reveals and shutters.
  for(const [x,z,a,w] of [[2.4,-9,0,14],[-9,-.6,PI/2,12],[1.7,14,PI,13]]){
    at(x,0,z,a,()=>quad('neighbourhood',0,1.65,0,w,6.8,20));
  }
  b.finish(root);
  return {solids,windowPanes,rugs,items,doors,ceiling:H,laptopScreen,radioPosition,portrait,sugarLines,
    guestSeat,
    tableSeat:[2.68,1.155,.985],
    laptopSeat:[.56,1.155,6.414],
    resident:{definition:window.DALIJA,x:-.31,z:1.04,visits:[
      [-.67,1.39],[-2.66,.84],[-.40,-.66],[.29,.19],[-2.57,-.39],
      [3.38,1.69],[1.23,-.83],[2.43,3.22],[1.49,4.40]
    ]}};
}
