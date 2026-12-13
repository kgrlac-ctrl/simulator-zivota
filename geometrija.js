// Small, material-batched mesh builder. All dimensions in metres.
(() => {
  const TAU=Math.PI*2;
  const normal=(a,b,c)=>{const l=Math.hypot(a,b,c)||1;return [a/l,b/l,c/l]};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const colors={
    plaster:['#f4f0e9','zbuka'],oak:['#fff3e4','drvo'],walnut:['#bd9478','drvo'],trim:['#e5e0d8'],door:['#f0ede6','vrata'],
    cloth:['#ece7df','platno'],pillow:['#bdad91','lan'],linen:['#ece4d5','lan'],duvet:['#e8e7e5','posteljina'],rug:['#ede7db','tepih'],
    stone:['#b6ad9e','zbuka'],ivory:['#eee9dc'],tile:['#e6dfce'],grout:['#c1b6a4'],steel:['#989b96'],chrome:['#bfbbb1'],
    charcoal:['#333632'],black:['#191b1a'],screen:['#1b2020'],shade:['#ffdcac','lan',.31],bulb:['#fff0d4',null,.48],cream:['#eee2cb'],
    drape:['#faf8f3','zavjesa'],pane:['#b8c5c6'],leaf:['#41563a'],leafLight:['#667755'],stem:['#605d3b'],soil:['#39332a'],terra:['#a06f53'],
    lake:['#f5eadd','grafika'],mountain:['#f3eadc','planine'],books:['#e2cbaf','knjige'],
    brass:['#b09a6b'],red:['#9e6148'],sage:['#78826c'],navy:['#48586a'],
    glass:['#8c9b8c'],bottle:['#6d7045'],amber:['#c59840'],coffee:['#453528'],paper:['#e4d8b8'],water:['#a1c8cc'],tvOn:['#cbc6ae','planine',.37],
    redFruit:['#af543c'],orange:['#d99955'],balcony:['#ccbdac'],brick:['#b48869'],
    quilt:['#f6f4f1','pokrivac'],ovenPhoto:['#efece3','pecnica'],fridgePhoto:['#ece6dc','hladnjak'],
    neighbourhood:['#ffffff','okolis'],sofaStripe:['#fff8ed','jastuk-pruge'],throw:['#fff8ed','deka'],teaTowel:['#fff8ed','krpa'],wicker:['#fff8ed','pleter']
  };
  for(const name of ['boravak','kuhinja','hodnik','soba','balkon']) colors['floor'+name]=['#ffffff','pod-'+name];
  async function loadMaterials(app, palette=colors, lightFile='svjetlo.json', folder='assets/stan/') {
    const textures={},materials={};
    const lighting=lightFile?fetch(folder+lightFile).then(r=>r.ok?r.json():{}).catch(()=>({})):{};
    await Promise.all([...new Set([...Object.values(palette).map(v=>v[1]).filter(Boolean),'odraz'])].map(async name=>{
      const img=new Image();img.src=folder+name+'.jpg';await img.decode();
      const tex=new pc.Texture(app.graphicsDevice,{name,width:img.width,height:img.height,mipmaps:true,anisotropy:2});
      tex.setSource(img);tex.addressU=pc.ADDRESS_REPEAT;tex.addressV=pc.ADDRESS_REPEAT;textures[name]=tex;
    }));
    for(const [name,[hex,tex,glow]] of Object.entries(palette)){
      const mat=new pc.StandardMaterial();mat.name=name;mat.diffuse.fromString(hex);mat.diffuseVertexColor=true;mat.diffuseTint=true;
      if(tex){mat.diffuseMap=textures[tex];mat.diffuseTint=true}
      if(glow){mat.emissive.fromString(hex);mat.emissiveIntensity=glow;if(tex)mat.emissiveMap=textures[tex]}
      const gloss=['chrome','steel','screen','tile','glass','water','amber','brass'].includes(name);
      mat.specular.set(gloss?.34:.045,gloss?.33:.04,gloss?.31:.035);mat.shininess=gloss?55:10;
      const reflection={chrome:.60,steel:.32,screen:.13,glass:.17,brass:.26,water:.26,tile:.045,fridgePhoto:.055}[name];
      if(reflection){mat.sphereMap=textures.odraz;mat.reflectivity=reflection;mat.specular.set(.47,.46,.43)}
      if(name==='drape'||name==='blueDrape'||name==='pane'){
        mat.blendType=pc.BLEND_NORMAL;mat.opacity=name==='pane'?.075:.68;mat.depthWrite=false;
        if(name!=='pane'){mat.opacityVertexColor=true;mat.opacityVertexColorChannel='a'}
      }
      if(name==='neighbourhood'){
        mat.useLighting=false;mat.diffuseMap=null;mat.diffuseVertexColor=false;mat.diffuse.set(0,0,0);
        mat.emissiveMap=textures[tex];mat.emissiveIntensity=.9;
      }
      mat.cull=pc.CULLFACE_NONE;mat.update();materials[name]=mat;
    }
    materials.bakedLight=await lighting;
    return materials;
  }
  class Builder{
    constructor(app,mats,name,local=false){this.app=app;this.mats=mats;this.name=name;this.local=local;this.groups=new Map();this.frame=[0,0,0,0];this.identifier=0}
    at(x,y,z,angle,fn){
      const f=this.frame,[ox,oy,oz,a]=f,c=Math.cos(a),s=Math.sin(a);
      this.frame=[ox+x*c+z*s,oy+y,oz+z*c-x*s,a+angle];fn();this.frame=f;
    }
    group(key){if(!this.groups.has(key))this.groups.set(key,{p:[],n:[],uv:[],col:[],i:[]});return this.groups.get(key)}
    vertex(g,p,n,uv,key){
      const [x,y,z,a]=this.frame,c=Math.cos(a),s=Math.sin(a);
      const X=x+p[0]*c+p[2]*s,Y=y+p[1],Z=z+p[2]*c-p[0]*s;
      g.p.push(X,Y,Z);g.n.push(n[0]*c+n[2]*s,n[1],n[2]*c-n[0]*s);g.uv.push(uv[0],1-uv[1]);
      if(key==='drape'||key==='blueDrape'){
        const facing=Math.abs(n[2]);
        const value=Math.round(191+60*facing);
        g.col.push(value,value,value,Math.round(244-75*facing));
      }else{
        const tint=this.vertexTint?.(X,Y,Z,key,n);
        g.col.push(tint?.[0]??255,tint?.[1]??255,tint?.[2]??255,255);
      }
      return g.p.length/3-1;
    }
    grid(key,cols,rows,fn){
      const g=this.group(key),base=g.p.length/3;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const [p,n,uv]=fn(i/cols,j/rows,i,j);this.vertex(g,p,n,uv,key);
      }
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const a=base+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;
        g.i.push(a,b,c,b,d,c);
      }
    }
    box(key,x,y,z,w,h,d,r=0){
      const center=[x,y,z],half=[w/2,h/2,d/2];r=Math.min(r,...half);
      const faces=[[0,1,2,-1,1,1],[0,-1,2,1,1,1],[1,1,0,1,2,-1],[1,-1,0,1,2,1],[2,1,0,1,1,1],[2,-1,0,-1,1,1]];
      for(const [axis,sign,au,su,av,sv] of faces){
        const spans=size=>{
          const spacing=['plaster','rug','ivory','oak','trim','tile','walnut'].includes(key)?.22:.38;
          const count=!this.local&&size>.24?Math.ceil(size*2/spacing):1;
          const edges=Array.from({length:count+1},(_,i)=>(2*i/count-1)*(size-r));
          return r?[-size,...edges,size]:edges;
        };
        const U=spans(half[au]),V=spans(half[av]);
        this.grid(key,U.length-1,V.length-1,(u,v,i,j)=>{
          const q=[0,0,0];q[axis]=sign*half[axis];q[au]=U[i]*su;q[av]=V[j]*sv;
          let n=[0,0,0];n[axis]=sign;
          if(r){const core=q.map((v,k)=>clamp(v,-half[k]+r,half[k]-r));n=normal(...q.map((v,k)=>v-core[k]));q.forEach((v,k)=>q[k]=core[k]+n[k]*r)}
          let uv=[U[i]+half[au],V[j]+half[av]];
          // Lay the grain along the longest face dimension of each timber.
          if(key==='oak'||key==='walnut'||key==='birch'){
            if(half[au]>half[av])uv.reverse();
            uv=[uv[0]*1.55+x*.53,uv[1]*1.28+z*.39];
          }
          return [q.map((v,k)=>v+center[k]),n,uv];
        });
      }
    }
    // Surface of revolution with a profiled radius, suitable for pottery,
    // lamp shades, turned legs and bottle shoulders.
    lathe(key,x,y,z,profile,sides=20,aspect=1){
      for(let k=0;k<profile.length-1;k++){
        const [r0,h0]=profile[k],[r1,h1]=profile[k+1],dr=r1-r0,dh=h1-h0;
        this.grid(key,sides,1,(u,v)=>{
          const a=-u*TAU,r=r0+dr*v;
          return [[x+r*Math.cos(a),y+h0+dh*v,z+r*Math.sin(a)*aspect],normal(dh*Math.cos(a),-dr,dh*Math.sin(a)/aspect),[u*2,v]];
        });
      }
    }
    rod(key,a,b,r1,r2=r1,sides=10){
      const dir=normal(...b.map((v,i)=>v-a[i]));
      let side=normal(dir[2],0,-dir[0]);if(Math.abs(dir[1])>.999)side=[1,0,0];
      const up=[dir[1]*side[2]-dir[2]*side[1],dir[2]*side[0]-dir[0]*side[2],dir[0]*side[1]-dir[1]*side[0]];
      this.grid(key,sides,1,(u,v)=>{
        const n=side.map((val,i)=>val*Math.cos(TAU*u)+up[i]*Math.sin(TAU*u)),r=r1+(r2-r1)*v;
        return [n.map((n,i)=>a[i]+(b[i]-a[i])*v+r*n),n,[u,v]];
      });
    }
    soft(key,x,y,z,w,h,d,p=.49,ruffle=0){
      const m=2/p,sizes=[w,h,d],center=[x,y,z];
      for(const [axis,sign,au,su,av,sv] of [[0,1,2,-1,1,1],[0,-1,2,1,1,1],[1,1,0,1,2,-1],[1,-1,0,1,2,1],[2,1,0,1,1,1],[2,-1,0,-1,1,1]]){
        const count=side=>Math.min(20,Math.max(4,Math.ceil(side/.095)));
        this.grid(key,count(sizes[au]),count(sizes[av]),(u,v)=>{
          const q=[0,0,0];q[axis]=sign;q[au]=(2*u-1)*su;q[av]=(2*v-1)*sv;
          const scale=Math.pow(q.reduce((sum,k)=>sum+Math.pow(Math.abs(k),m),0),-1/m);
          const pos=q.map((k,i)=>center[i]+k*scale*sizes[i]/2);
          const n=normal(...q.map((k,i)=>Math.sign(k)*Math.pow(Math.abs(k),m-1)/sizes[i]));
          pos[1]+=ruffle*(.6*Math.sin(q[0]*9+q[2]*3)+.4*Math.cos(q[2]*10-q[0]*4))*Math.max(n[1],0);
          // On the overhanging duvet edge, carry the weave down the side.
          const drapeEdge=Math.max(0,.84-q[1]*scale)*.10;
          const uv=key==='duvet'?[(q[0]*scale+1)*.52,(1-q[2]*scale)*.68]:
            key==='quilt'?
            [.5+q[0]*scale*(.48-drapeEdge),.5-q[2]*scale*(.48-drapeEdge)]:
            key==='sofaStripe'?[u,v]:[q[au]*scale*sizes[au]*1.7+x,q[av]*scale*sizes[av]*1.7+z];
          return [pos,n,uv];
        });
      }
    }
    panel(key,x,y,z,w,h){this.grid(key,1,1,(u,v)=>[[x+(u-.5)*w,y+(v-.5)*h,z],[0,0,1],[u,v]])}
    finish(parent){
      const entity=new pc.Entity(this.name),instances=[];
      for(const [key,g] of this.groups){
        const baked=this.mats.bakedLight?.[this.name]?.[key];
        if(baked){
          const bytes=atob(baked);
          if(bytes.length===g.p.length){
            for(let i=0,v=0;i<bytes.length;i+=3,v+=4){
              g.col[v]=bytes.charCodeAt(i);g.col[v+1]=bytes.charCodeAt(i+1);g.col[v+2]=bytes.charCodeAt(i+2);
            }
          }
        }
        const mesh=pc.createMesh(this.app.graphicsDevice,g.p,{normals:g.n,uvs:g.uv,colors:g.col,indices:g.i});
        const instance=new pc.MeshInstance(mesh,this.mats[key],entity);
        if(!this.local)instance.mask=2;
        instances.push(instance);
      }
      entity.addComponent('render',{meshInstances:instances,castShadows:false,receiveShadows:false});
      (parent||this.app.root).addChild(entity);this.groups.clear();return entity;
    }
  }
  window.apartmentGeometry={Builder,loadMaterials};
})();
