// The interiors share the apartment's batched meshes and collision volumes.
// The glazed fronts, entrances and outdoor walkways belong to kafici.js.
async function buildCafeInteriors(app,root,solids,millRect,lapRect,exterior){
  const {Builder,loadMaterials}=window.apartmentGeometry;
  const mats=await loadMaterials(app,{
    lapFloor:['#c9cac9','lap-pod'],lapPlaster:['#c3baac','lap-zid'],lapWood:['#fff0d9','lap-drvo'],
    lapLeather:['#d4d4d4','lap-koza'],lapColumn:['#baa798','lap-stup'],
    lapCeiling:['#393938'],lapBar:['#393b3b'],lapNiche:['#545450'],lapTrim:['#292b2c'],
    millFloor:['#d1ced0','mill-pod'],millWood:['#fff3df','mill-drvo'],millPanel:['#f5eee5','mill-panel'],
    olive:['#fff6b8','mill-tkanina'],millStone:['#b8b7b9','mill-stol'],millTile:['#fff8ed','mill-strop'],
    millPlaster:['#d2c8b7'],millTrim:['#e8dfd1'],millAccent:['#313237'],millBarEdge:['#484947'],
    champagne:['#b89a60'],black:['#282827'],chrome:['#bcbdb9'],stainless:['#989996'],
    white:['#ede4d3'],screen:['#1b2024'],milk:['#ede3ce'],bottleGreen:['#46654b'],bottleBrown:['#6d4a2d'],
    label:['#d5c6a9'],lit:['#fff0cf',null,.52],goldStrip:['#ffd796',null,.43],
    letter:['#e2cb92',null,.18]
  },null,'assets/kafici/');
  Object.assign(mats,{contact:exterior.contact,glass:exterior.glass,yellow:exterior.yellow,
    lapFrame:exterior.lapFrame,tunnel:exterior.tunnel});
  const PI=Math.PI,TAU=PI*2;

  class Interior extends Builder{
    constructor(name,facade,windows){
      super(app,mats,name,true);
      this.vertexTint=(x,y,z,key)=>{
        const depth=Math.abs(x-facade),nearWindow=Math.max(...windows.map(u=>Math.exp(-((z-u)**2)/3.3)));
        const daylight=Math.exp(-depth*.51)*(.33+.67*nearWindow);
        const floorLight=(key==='lapFloor'||key==='millFloor')?.11*daylight:0;
        const value=Math.min(1,.73+.27*daylight+floorLight);
        return [Math.round(value*255),Math.round(value*(.976+.024*daylight)*255),
          Math.round(value*(.94+.06*daylight)*255)];
      };
    }
    block(x,z,w,d,lo,hi,surface='namještaj'){solids.push({x,z,w,d,lo,hi,surface})}
    mass(key,x,y,z,w,h,d,surface){
      this.box(key,x,y,z,w,h,d);this.block(x,z,w,d,y-h/2,y+h/2,surface);
    }
    // UVs remain in world units on the room planes instead of stretching
    // with an individual wall or floor segment.
    floor(key,[x0,z0,x1,z1],y,scale=1){
      this.grid(key,Math.ceil((x1-x0)*5),Math.ceil((z1-z0)*5),(u,v)=>{
        const x=x0+(x1-x0)*u,z=z1-(z1-z0)*v;
        return [[x,y,z],[0,1,0],[x*scale,z*scale]];
      });
    }
    wall(key,x0,z0,x1,z1,y0,y1,thickness=.14){
      const x=(x0+x1)/2,z=(z0+z1)/2,w=Math.hypot(x1-x0,z1-z0),h=y1-y0,y=(y0+y1)/2;
      this.at(x,y,z,-Math.atan2(z1-z0,x1-x0),()=>{
        for(const s of [-1,1])this.grid(key,Math.ceil(w*4),Math.ceil(h*3),(u,v)=>
          [[(u-.5)*w,(v-.5)*h,s*thickness/2],[0,0,s],[u*w,v*h]]);
      });
      this.block(x,z,x0===x1?thickness:w,z0===z1?thickness:w,y0,y1,'zid');
    }
    skirting(key,x0,z0,x1,z1,y=.047,h=.094,d=.033){
      const w=Math.hypot(x1-x0,z1-z0);
      this.at((x0+x1)/2,y,(z0+z1)/2,-Math.atan2(z1-z0,x1-x0),()=>this.box(key,0,0,0,w,h,d));
    }
    disc(key,x,y,z,rx,rz=rx,down=false){
      this.grid(key,18,1,(u,v)=>{
        const a=u*TAU,dx=Math.cos(a)*v,dz=-Math.sin(a)*v;
        return [[x+rx*dx,y,z+rz*dz],[0,down?-1:1,0],[.5+dx*.5,.5+dz*.5]];
      });
    }
    shade(x,z,rx,rz,y=.015){this.disc('contact',x,y,z,rx,rz)}
    tiledFloor(key,grout,rect,span,scale){
      this.floor(key,rect,.008,scale);
      const [x0,z0,x1,z1]=rect;
      for(let x=x0+span;x<x1;x+=span)this.box(grout,x,.008,(z0+z1)/2,.0038,.0015,z1-z0);
      for(let z=z0+span;z<z1;z+=span)this.box(grout,(x0+x1)/2,.008,z,x1-x0,.0015,.0038);
    }
    ceiling(key,[x0,z0,x1,z1],h){
      this.grid(key,Math.ceil((x1-x0)*3),Math.ceil((z1-z0)*3),(u,v)=>{
        const x=x0+(x1-x0)*u,z=z0+(z1-z0)*v;
        return [[x,h,z],[0,-1,0],[x,z]];
      });
      this.block((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,h,h+.11,'strop');
    }
    // Round-corner caps and edging are real meshes with a finished underside.
    slab(key,x,z,w,d,r,lo,hi){
      const ring=[];
      for(let corner=0;corner<4;corner++){
        const mx=corner===0||corner===3?1:-1,mz=corner<2?1:-1;
        for(let i=0;i<=6;i++){
          const a=(corner+i/6)*PI/2;
          ring.push([mx*(w/2-r)+r*Math.cos(a),mz*(d/2-r)+r*Math.sin(a),Math.cos(a),Math.sin(a)]);
        }
      }
      for(const [y,normal] of [[lo,-1],[hi,1]]){
        this.grid(key,ring.length,1,(u,v,i)=>{
          const [dx,dz]=ring[i%ring.length];return [[x+v*dx,y,z+v*dz],[0,normal,0],[.5+v*dx/w,.5+v*dz/d]];
        });
      }
      this.grid(key,ring.length,1,(u,v,i)=>{
        const [dx,dz,nx,nz]=ring[i%ring.length];return [[x+dx,lo+(hi-lo)*v,z+dz],[nx,0,nz],[u*w*1.6,v*(hi-lo)]];
      });
    }
    screen(x,y,z,yaw,w){
      this.at(x,y,z,yaw,()=>{
        this.box('black',0,0,0,w,w*.57,.066,.013);
        this.box('screen',0,.007,.036,w*.942,w*.515,.012,.007);
        this.box('stainless',0,-w*.273,.042,.034,.006,.003);
      });
      const d=Math.abs(Math.sin(yaw))>.7;
      this.block(x,z,d?.09:w,d?w:.09,y-w*.285,y+w*.285);
    }
    closedServiceDoor(x,z,yaw,frame,fill){
      this.at(x,0,z,yaw,()=>{
        this.box(fill,0,1.015,0,.79,2.025,.068,.008);
        for(const s of [-1,1])this.box(frame,s*.411,1.046,.043,.039,2.11,.062);
        this.box(frame,0,2.094,.043,.861,.041,.067);
        this.rod('chrome',[.27,1.03,.040],[.27,1.03,.082],.011,.011,7);
        this.rod('chrome',[.27,1.03,.082],[.16,1.03,.082],.010,.010,7);
      });
    }
    coffeeMachine(x,z,yaw){
      this.at(x,1.06,z,yaw,()=>{
        this.box('black',0,.164,0,.52,.33,.32,.021);
        this.box('stainless',0,.203,.166,.49,.164,.035,.012);
        this.box('chrome',0,.027,.198,.56,.05,.22,.014);
        for(const t of [-.126,.126]){
          this.box('black',t,.156,.198,.086,.055,.069,.011);
          this.rod('black',[t,.144,.222],[t,.142,.294],.012,.013,6);
        }
        this.box('stainless',0,.339,0,.48,.023,.264,.006);
        this.cup(-.112,.352,-.034);
        this.cup(.013,.352,-.037);
      });
    }
    cup(x,y,z){
      this.lathe('milk',x,y,z,[[.025,0],[.033,.01],[.039,.061],[.036,.063],[.032,.053]],12);
      this.disc('label',x,y+.016,z,.026);
    }
    bottle(key,x,y,z){
      this.lathe(key,x,y,z,[[.032,0],[.033,.108],[.024,.139],[.014,.166],[.014,.22]],10);
      this.lathe('label',x,y,z,[[.034,.038],[.034,.082]],10);
      this.lathe('champagne',x,y,z,[[.015,.205],[.015,.224],[0,.224]],10);
    }
    tabletop(key,leg,x,z,w,d){
      this.slab(key,x,z,w,d,.039,.717,.759);
      this.lathe(leg,x,0,z,[[.214,.006],[.215,.024],[.052,.049],[.046,.715]],16);
      this.block(x,z,w,d,0,.759);this.shade(x,z,w*.64,d*.68);
    }
    lapChair(x,z,yaw){
      const w=.51,d=.55;
      this.at(x,0,z,yaw,()=>{
        for(const side of [-1,1]){
          const sx=side*.236;
          this.box('lapTrim',sx,.022,0,.029,.035,.53,.003);
          this.box('lapTrim',sx,.247,.245,.031,.439,.032,.003);
          this.rod('lapTrim',[sx,.036,-.252],[sx,.917,-.305],.016,.016,5);
          this.box('lapTrim',sx,.611,-.026,.034,.036,.488,.003);
          this.box('lapTrim',sx,.533,.197,.028,.170,.026,.003);
        }
        this.box('lapLeather',0,.451,.007,.475,.095,.493,.033);
        this.box('lapLeather',0,.698,-.258,.485,.423,.076,.029);
        for(const edge of [-.16,0,.16]){
          this.rod('lapTrim',[edge,.505,-.217],[edge,.895,-.217],.0025,.0025,4);
        }
      });
      const cross=Math.abs(Math.sin(yaw))>.7;
      this.block(x,z,cross?d:w,cross?w:d,0,.92);this.shade(x,z,.35,.36);
    }
    milChair(x,z,yaw){
      const w=.50,d=.54;
      this.at(x,0,z,yaw,()=>{
        for(const s of [-1,1])for(const a of [-1,1])
          this.rod('millWood',[s*.218,.006,a*.234],[s*.158,.427,a*.169],.017,.024,7);
        this.soft('olive',0,.444,.015,.479,.106,.477,.44);
        this.grid('olive',12,7,(u,v)=>{
          const a=(u-.5)*1.46,roll=.03*Math.abs(u-.5)*2;
          return [[.35*Math.sin(a),.444+.403*v-roll*v,-.257*Math.cos(a)-.064*v],
            [Math.sin(a)*.5,.1,Math.cos(a)],[u*.76,v*.72]];
        });
        this.rod('olive',[-.221,.812,-.250],[.221,.812,-.250],.016,.016,8);
      });
      const cross=Math.abs(Math.sin(yaw))>.7;
      this.block(x,z,cross?d:w,cross?w:d,0,.863);this.shade(x,z,.35,.35);
    }
    stool(x,z,yaw,mill){
      this.at(x,0,z,yaw,()=>{
        if(mill){
          for(const s of [-1,1])for(const a of [-1,1])
            this.rod('chrome',[s*.181,.008,a*.186],[s*.146,.730,a*.144],.012,.013,7);
          for(let i=0;i<14;i++){
            const point=j=>{const a=j/14*PI;return [.168*Math.cos(a),.695+.286*Math.sin(a),-.154-.025*Math.sin(a)]};
            this.rod('chrome',point(i),point(i+1),.012,.012,6);
          }
        }else this.lathe('lapTrim',0,0,0,[[.208,.007],[.210,.021],[.079,.051],[.057,.085],[.059,.733]],18);
        this.lathe('chrome',0,0,0,[[.184,.219],[.197,.226],[.195,.240],[.181,.244]],20);
        this.lathe(mill?'olive':'lapLeather',0,0,0,[[.182,.718],[.200,.732],[.202,.768],[.186,.782],[0,.785]],20);
      });
      this.block(x,z,.40,.41,0,mill?.99:.79);this.shade(x,z,.29,.29);
    }
    lamp(x,z,y,top,mill){
      this.rod(mill?'champagne':'lapTrim',[x,y+.13,z],[x,top,z],.005,.005,5);
      if(mill){
        this.lathe('lit',x,y-.108,z,[[0,0],[.047,.042],[.045,.168],[0,.216]],14);
        for(let j=0;j<7;j++){
          this.at(x,y,z,j*TAU/7,()=>{
            const curve=t=>[.034+.087*Math.sin(PI*t),-.119+.243*t,0];
            for(let i=0;i<12;i++)this.rod('millTrim',curve(i/12),curve((i+1)/12),.009,.009,5);
          });
        }
      }else{
        this.lathe('lapTrim',x,y-.115,z,[[.159,0],[.146,.035],[.089,.125],[.072,.162],[.072,.237]],20);
        this.disc('lit',x,y-.111,z,.144,.144,true);
      }
    }
  }

  function millennium(){
    const b=new Interior('Interijer Millennium',-3.90,[-1.42,.24,2.92]);
    const [x0,z0,x1,z1]=millRect,h=2.72;
    b.tiledFloor('millFloor','millAccent',millRect,.49,.91);
    b.ceiling('millTile',millRect,h);
    b.wall('millPanel',x0,z0,x0,z1,0,h);
    b.wall('millWood',x0,z0,x1,z0,0,h);
    // The corner glazing faces the roofed side passage shown in mil4.
    const wx0=-7.34,wx1=-5.80;
    b.wall('millAccent',x0,z1,wx0,z1,0,h);
    b.wall('millPlaster',wx1,z1,x1,z1,0,h);
    b.wall('millPlaster',wx0,z1,wx1,z1,0,.86);
    b.wall('millPlaster',wx0,z1,wx1,z1,2.43,h);
    b.at((wx0+wx1)/2,0,z1,0,()=>{
      const w=wx1-wx0;
      for(const u of [-w/2,0,w/2])b.box('yellow',u,1.644,0,.050,1.57,.097);
      for(const y of [.86,2.43])b.box('yellow',0,y,0,w,.052,.095);
      for(const s of [-1,1])b.panel('glass',s*w/4,1.644,0,w/2-.053,1.519);
      b.box('millStone',0,.834,-.021,w+.08,.047,.227,.006);
    });
    b.block((wx0+wx1)/2,z1,wx1-wx0,.073,.86,2.43,'staklo');
    b.skirting('millBarEdge',x0+.084,z0+.064,x0+.084,z1-.064);
    b.skirting('millBarEdge',x0+.074,z1-.087,x1-.138,z1-.087);
    b.skirting('millBarEdge',x0+.074,z0+.087,x1-.113,z0+.087);
    for(let x=x0+.62;x<x1-.04;x+=.62)b.box('champagne',x,h-.012,(z0+z1)/2,.013,.012,z1-z0);
    for(let z=z0+.62;z<z1-.05;z+=.62)b.box('champagne',(x0+x1)/2,h-.012,z,x1-x0,.012,.013);

    // Tiered soffit and the rounded pale-wood bar occupy the far short wall.
    b.slab('millTrim',-6.16,-3.04,3.55,2.67,.67,2.58,2.725);
    b.slab('millPlaster',-6.22,-3.13,3.38,2.46,.63,2.494,2.589);
    for(const [x,z] of [[-7.56,-2.14],[-4.79,-2.19],[-5.02,-4.0]])b.disc('lit',x,2.488,z,.050,.050,true);
    for(const x of [-7.36,-6.32,-5.27])b.lamp(x,-2.38,2.06,2.50,true);
    b.slab('millPanel',-6.45,-2.56,3.19,.96,.44,.058,1.015);
    b.slab('millBarEdge',-6.45,-2.56,3.20,.962,.44,.021,.081);
    b.slab('millBarEdge',-6.45,-2.56,3.31,1.007,.46,.923,1.052);
    b.slab('chrome',-6.45,-2.56,3.39,1.074,.47,1.046,1.070);
    b.slab('millStone',-6.45,-2.56,3.37,1.055,.46,1.069,1.085);
    b.block(-6.45,-2.56,2.49,1.05,0,1.085);
    for(const s of [-1,1]){
      b.block(-6.45+s*1.37,-2.56,.28,.92,0,1.085);
      b.block(-6.45+s*1.56,-2.56,.16,.58,0,1.085);
    }
    for(const x of [-7.37,-6.48,-5.60])b.box('millBarEdge',x,.508,-2.064,.043,.903,.024);
    b.shade(-6.45,-2.56,1.9,.78);
    b.coffeeMachine(-6.27,-2.63,0);
    b.bottle('bottleGreen',-5.39,1.085,-2.45);b.bottle('bottleBrown',-5.27,1.085,-2.59);
    b.box('millPanel',-6.38,.47,-4.28,2.81,.94,.37);
    b.box('millStone',-6.38,.959,-4.27,2.88,.047,.419,.01);
    b.block(-6.38,-4.28,2.88,.42,0,.987);
    for(const [x,y,w] of [[-6.47,1.31,2.50],[-6.12,1.64,2.16],[-6.35,1.96,2.57],[-6.55,2.24,2.83]]){
      b.box('millWood',x,y-.025,-4.307,w,.050,.34,.014);
      b.box('millTrim',x,y-.023,-4.135,w-.032,.019,.013,.004);
      for(const dx of [-.36,.36])b.box('millBarEdge',x+dx*w,y-.074,-4.383,.039,.096,.134);
      b.cup(x+w*.33,y,-4.243);b.cup(x+w*.40,y,-4.26);
    }
    b.bottle('bottleBrown',-7.15,1.31,-4.31);b.bottle('bottleGreen',-6.62,1.64,-4.32);
    b.closedServiceDoor(-8.14,-4.461,0,'millTrim','millAccent');
    b.screen(-4.52,1.839,-4.403,0,1.03);
    b.box('millTrim',-4.58,2.43,-4.344,1.03,.232,.203,.043);
    b.box('millBarEdge',-4.58,2.362,-4.227,.85,.038,.021,.006);
    for(const x of [-7.31,-6.48,-5.65,-4.94])b.stool(x,-1.69,PI,true);

    b.tabletop('millStone','millBarEdge',-4.59,.66,.63,.66);
    b.milChair(-4.61,1.33,PI);b.milChair(-4.61,-.015,0);
    b.tabletop('millStone','millBarEdge',-7.61,.62,.75,.70);
    b.milChair(-7.60,1.36,PI);b.milChair(-7.60,-.11,0);
    b.tabletop('millStone','millBarEdge',-7.13,2.78,.79,.69);
    b.milChair(-7.92,2.78,PI/2);b.milChair(-6.35,2.78,-PI/2);
    b.screen(-7.86,1.58,3.78,PI,1.19);
    b.box('millStone',-4.075,1.03,-1.40,.33,.067,1.05,.012);
    b.block(-4.075,-1.40,.33,1.05,.91,1.08);
    b.stool(-4.56,-1.21,PI/2,true);
    b.finish(root);
  }

  function lap(){
    const b=new Interior('Interijer Lap',7.60,[-2.81,-.32,1.76]);
    const [x0,z0,x1,z1]=lapRect,h=2.66;
    b.tiledFloor('lapFloor','lapNiche',lapRect,.57,.60);
    b.ceiling('lapCeiling',lapRect,h);
    b.wall('lapNiche',x0,z1,x1,z1,0,h);
    b.wall('lapPlaster',x0,z0,x1,z0,0,h);
    b.wall('lapPlaster',x1,z0,x1,.78,0,h);
    b.wall('lapCeiling',x1,.78,x1,z1,0,h);
    for(const [lo,hi] of [[-4.10,-3.59],[-2.08,-1.25],[1.00,1.13],[2.37,3.62]]){
      b.mass('lapNiche',7.733,h/2,(lo+hi)/2,.048,h,hi-lo,'zid');
    }
    b.mass('lapNiche',7.732,(h+2.36)/2,-.23,.046,h-2.36,5.60,'zid');
    b.skirting('lapTrim',x0+.12,z0+.085,x1-.09,z0+.085);
    b.skirting('lapTrim',x1-.085,z0+.08,x1-.085,z1-.08);
    b.skirting('lapTrim',x0+.12,z1-.085,x1-.09,z1-.085);
    b.box('lapCeiling',10.52,2.552,2.27,5.86,.218,.268);
    b.box('lapCeiling',8.49,2.544,-.27,.241,.234,4.90);
    b.box('white',10.02,2.553,1.17,.65,.165,.65,.034);
    b.box('lapNiche',10.02,2.46,1.17,.46,.019,.46);
    for(let j=0;j<8;j++)b.box('black',10.02,2.445,1.17+(j-3.5)*.052,.383,.009,.013);
    for(const [x,z] of [[7.99,1.04],[7.99,-1.54]]){
      b.lathe('lapColumn',x,0,z,[[.131,0],[.126,.09],[.127,2.65]],20);
      b.block(x,z,.26,.26,0,h,'stup');
    }
    for(const [x,z] of [[8.0,1.95],[8.0,-2.85],[10.49,-1.19],[12.72,-1.33]]){
      b.rod('lapTrim',[x,2.42,z],[x,2.66,z],.004,.004,5);
      b.soft('lit',x,2.388,z,.079,.102,.079,.73);
    }

    b.mass('lapBar',10.77,.514,2.36,3.95,1.028,.77);
    b.box('lapTrim',10.77,.05,1.960,3.97,.092,.032,.008);
    b.box('goldStrip',10.77,1.014,1.967,3.92,.013,.024);
    b.slab('lapWood',10.77,2.36,4.08,.88,.064,1.023,1.078);
    b.mass('lapBar',8.82,.511,2.92,.364,1.021,.64);
    b.slab('lapWood',8.82,2.94,.45,.704,.058,1.019,1.078);
    b.shade(10.67,2.35,2.18,.69);
    for(const x of [9.37,10.15,10.93,11.71,12.49])b.stool(x,1.38,0,false);
    for(const x of [9.32,10.35,11.38,12.41])b.lamp(x,2.34,2.139,2.467,false);
    b.coffeeMachine(11.25,2.32,PI);
    b.at(9.03,1.079,2.36,PI,()=>{
      b.box('lapTrim',0,.019,0,.205,.03,.146,.012);
      b.box('lapTrim',0,.126,.025,.024,.20,.030);
      b.box('lapTrim',0,.266,.045,.30,.195,.037,.011);
      b.box('screen',0,.269,.069,.276,.165,.012,.009);
    });
    b.box('lapBar',10.72,.495,3.40,3.90,.99,.32);
    b.box('lapWood',10.72,1.002,3.392,3.94,.044,.366,.009);
    b.block(10.72,3.40,3.94,.366,0,1.024);
    for(const [x,y,w] of [[10.5,1.35,3.25],[10.5,1.68,3.25],[10.5,2.015,3.25]]){
      b.box('lapWood',x,y,3.403,w,.044,.312,.007);
      b.box('goldStrip',x,y-.024,3.306,w-.065,.009,.016);
      if(y<1.90){
        b.cup(9.26,y+.025,3.34);b.cup(9.38,y+.025,3.33);b.cup(10.78,y+.025,3.37);
      }else{
        b.bottle('bottleBrown',9.42,y+.026,3.33);b.bottle('bottleGreen',9.68,y+.026,3.36);
        b.bottle('bottleBrown',10.50,y+.026,3.37);b.bottle('bottleGreen',11.29,y+.026,3.34);
      }
    }
    b.closedServiceDoor(13.458,2.56,-PI/2,'lapTrim','lapCeiling');

    const sign=document.createElement('canvas');sign.width=512;sign.height=128;
    const ink=sign.getContext('2d');ink.fillStyle='#dbc393';ink.font='italic 49px Georgia';
    ink.textAlign='center';ink.textBaseline='middle';ink.fillText('Caffe bar Lap',256,66);
    const textTexture=new pc.Texture(app.graphicsDevice,{width:512,height:128,mipmaps:true});
    textTexture.setSource(sign);
    const letter=mats.letter;
    letter.opacityMap=textTexture;letter.opacityMapChannel='a';letter.blendType=pc.BLEND_NORMAL;letter.depthWrite=false;letter.update();
    b.at(10.32,.779,1.971,PI,()=>b.panel('letter',0,0,0,1.20,.30));

    b.tabletop('lapWood','lapTrim',8.40,1.76,.56,.69);
    b.lapChair(8.44,2.46,PI);b.lapChair(9.02,1.92,-PI/2);
    b.tabletop('lapWood','lapTrim',8.47,-2.90,.60,.69);
    b.lapChair(8.48,-3.61,0);b.lapChair(8.48,-2.18,PI);
    b.tabletop('lapWood','lapTrim',10.55,-2.55,1.11,.72);
    b.lapChair(9.64,-2.55,PI/2);b.lapChair(10.56,-1.83,PI);b.lapChair(10.56,-3.27,0);
    b.tabletop('lapWood','lapTrim',12.46,-2.53,1.04,.74);
    b.lapChair(12.46,-1.79,PI);b.lapChair(12.46,-3.29,0);
    b.box('lapNiche',9.81,1.27,-4.015,2.01,2.13,.098);
    for(const [x,y,w] of [[9.76,1.47,1.66],[9.69,1.87,1.47],[9.58,2.224,1.23]]){
      b.box('lapWood',x,y,-3.87,w,.116,.309,.007);
    }
    for(const x of [9.21,9.52,9.89]){
      b.box('black',x,1.593,-3.884,.171,.129,.143,.008);
      b.soft('bottleGreen',x,1.729,-3.888,.24,.155,.20,.61);
    }
    b.finish(root);
  }
  millennium();
  lap();
}
