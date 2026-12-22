import * as T from '../vendor/three.module.min.js';
import { stations, passages, sections } from './collection.js';
import { lightFittings, lightPrint } from './light.js?v=2';
import { drawStudy } from './prints.js';

// Both the wall shader and the physical mount use the same dimensions in metres.
export function studySize(code) {
  const widths = {
    A01:3.24, A02:2.78, A06:2.85, B01:2.86, B02:3.47, B03:3.2, B04:2.45, B07:3.25,
    C02:2.66, C03:2.45, C04:2.66, C05:2.94, C06:2.66, C07:2.68, C12:2.86
  };
  const heights = { A01:2.42, B02:2.09, B04:2.45, B07:2.35, C02:2.12, C03:2.45, C04:2.1, C06:2.12, C07:2.36 };
  const w = (widths[code] ?? 3.02)*.875;
  return { w, h:heights[code]?heights[code]*.875:w*.75 };
}

// Local +Z faces visitors on either wall. The ceiling and gateways face the entrance.
export function installWings(scene, arch, anisotropy, daylight, textures) {
  const { centerRadius:R, wallHeight:H } = arch;
  const studies = [], rooms = [], pieces = new Map();
  const front = new T.BoxGeometry(), disk = new T.CylinderGeometry(1,1,1,72);
  const board = new T.PlaneGeometry(1,1);
  const wood=0x583f30, oak=0x9a7353, black=0x211e1c, gilt=0xb59b72, stone=0xb5a490;
  const metal=0x554233, jade=0x234643, ivory=0xe6d1a1, rust=0xb34129;
  const matte = new T.MeshStandardMaterial({ roughness:.55, envMapIntensity:1.38 });
  const ceramic = new T.MeshStandardMaterial({ roughness:.19, envMapIntensity:2.25 });
  const ceramicLight = new T.MeshBasicMaterial();
  const bevel = new T.BoxGeometry(1,1,1,3,3,3);
  const brass = new T.MeshStandardMaterial({ roughness:.31, metalness:.56, envMapIntensity:2.5 });
  const lit = new T.MeshBasicMaterial();
  const rounded=new Map([[matte,matte.clone()],[brass,brass.clone()]]);
  if(textures){
    for(const surface of [matte,brass,ceramic]) lightFittings(surface,daylight,textures);
    for(const surface of rounded.values()) lightFittings(surface,daylight,textures,true);
  }
  ceramicLight.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vDiffuser;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvDiffuser=position;');
    shader.fragmentShader='varying vec3 vDiffuser;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float dist=length(vDiffuser.xy*vec2(.44,1.84));
      float rib=cos(vDiffuser.y*87.96)*(1.-smoothstep(.009,.034,fwidth(vDiffuser.y)));
      outgoingLight*=.26+1.71*exp(-dist*dist*2.04)-.152*rib;
      #include <opaque_fragment>`);
  };
  const shadow = canvasMap(256,128,(c,w,h)=>{
    c.scale(w/2,h/2);
    const f = c.createRadialGradient(1,1,0,1,1,1);
    f.addColorStop(0,'#100900ef'); f.addColorStop(.46,'#1009008a'); f.addColorStop(1,'#10090000');
    c.fillStyle=f;c.fillRect(0,0,2,2);
  });
  const shade = new T.MeshBasicMaterial({ map:shadow, depthWrite:false, transparent:true });
  const softShade = shade.clone();
  softShade.opacity=.31;
  const lightPanel = new T.MeshBasicMaterial();
  lightPanel.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vPane;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPane=position;');
    shader.fragmentShader='varying vec3 vPane;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 border=.5-abs(vPane.xy);
      float contact=smoothstep(.0,.047,min(border.x,border.y));
      outgoingLight*=(.7+.3*contact)*(.86+.11*vPane.y);
      #include <opaque_fragment>`);
  };
  const batch = new Map();
  const tmp = new T.Object3D();
  function group(arc, side) {
    const root=new T.Group(), theta=arc/R;
    const r=side==='outer'?arch.outerRadius-.07:side==='inner'?arch.innerRadius+.035:R;
    root.position.set(r*Math.cos(theta),0,-r*Math.sin(theta));
    root.rotation.y=theta+(side==='outer'?-Math.PI/2:side==='inner'?Math.PI/2:0);
    rooms.push({root,arc});
    scene.add(root); return root;
  }
  function part(root,geo,mat,x,y,z,w,h,d,color,a=0,b=0,c=0) {
    if(geo===bevel)mat=rounded.get(mat)||mat;
    if(!batch.has(root)) batch.set(root,new Map());
    const store=batch.get(root), key=geo.id+':'+mat.id;
    if(!store.has(key)) store.set(key,{geo,mat,list:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(a,b,c);tmp.updateMatrix();
    const rgb=color?.isColor?color:new T.Color(color);
    store.get(key).list.push([tmp.matrix.clone(),rgb]);
  }
  function box(root,x,y,z,w,h,d,color,mat=matte,angle=0) {
    const shape=mat.isMeshStandardMaterial && Math.min(w,h,d)>.017 ? bevel : front;
    part(root,shape,mat,x,y,z,w,h,d,color,0,0,angle);
  }
  function cyl(root,x,y,z,r,h,color,mat=matte) {
    part(root,disk,mat,x,y,z,r,h,r,color);
  }
  function glow(color,power=1.8) {return new T.Color(color).multiplyScalar(power);}
  function contact(root,x,z,w,d,y=.008,material=shade) {
    part(root,board,material,x,y,z,w,d,1,0xffffff,-Math.PI/2);
  }
  function mesh(root,geometry,mat,x,y,z) {
    const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);root.add(m);return m;
  }
  function canvasMap(w,h,draw) {
    if(!textures)return null; // Geometry-only export for the offline bake.
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);
    const t=new T.CanvasTexture(canvas); t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(anisotropy,8);return t;
  }
  function print(root,texture,x,y,z,w,h,power=1,round=false) {
    const mat=new T.MeshBasicMaterial({map:texture,color:new T.Color(power,power,power)});
    const m=mesh(root,round?new T.CircleGeometry(.5,80):board,mat,x,y,z);
    m.scale.set(w,h,1);return m;
  }
  function rail(root,coords,r,color,mat=matte) {
    const path=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)));
    part(root,new T.TubeGeometry(path,Math.max(16,coords.length*3),r,8,false),mat,0,0,0,1,1,1,color);
  }
  function hoop(root,x,y,z,r,t,color,mat=brass) {
    if(!pieces.has('ring'))pieces.set('ring',new Map());
    const map=pieces.get('ring'), ratio=t/r;
    if(!map.has(ratio))map.set(ratio,new T.TorusGeometry(1,ratio,8,72));
    part(root,map.get(ratio),mat,x,y,z,r,r,r,color);
  }
  function flush() {
    for(const [root,groups] of batch)for(const {geo,mat,list} of groups.values()){
      const m=new T.InstancedMesh(geo,mat,list.length);
      list.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color);});
      root.add(m);
    }
    batch.clear();
  }
  // Lathed profiles with a dark lip, individual glaze bands and contact shadows.
  const forms = [
    [[.22,0],[.24,.06],[.23,.12],[.33,.33],[.36,.55],[.33,.68],[.19,.8],[.13,.86],[.13,.96],[.17,.97],[.17,1],[.14,1],[.12,.88]],
    [[.25,0],[.25,.11],[.38,.13],[.65,.43],[.84,.79],[.87,1],[.84,1],[.8,.8],[.62,.47],[.36,.19],[0,.17]],
    [[.26,0],[.24,.05],[.13,.11],[.24,.28],[.34,.5],[.36,.66],[.32,.74],[.17,.82],[.16,.94],[.2,.98],[.2,1],[.17,1],[.14,.92]],
    [[.17,0],[.2,.06],[.28,.15],[.34,.25],[.35,.55],[.33,.68],[.22,.75],[.085,.8],[.075,.96],[.1,.98],[.1,1],[.08,.99],[.06,.94]]
  ].map(points=>{
    const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)));
    return new T.LatheGeometry(curve.getPoints(36).map(p=>new T.Vector2(Math.max(0,p.x),p.y)),64);
  });
  function pot(root,x,y,z,s,t,color) {
    part(root,forms[t],ceramic,x,y,z,s,s,s,color);
    contact(root,x,z,s*1.29,s*1.12,y+.002);
    contact(root,x+.044,z-.017,s*1.81,s*1.06,y+.001);
    if(t!==1)cyl(root,x,y+s*.96,z,s*[.126,0,.151,.075][t],s*.012,black);
    if(t===2)for(const k of [-1,1])rail(root,[[x+k*.16*s,y+.91*s,z],[x+k*.32*s,y+.96*s,z],[x+k*.35*s,y+.85*s,z],[x+k*.29*s,y+.73*s,z]],s*.021,color);
    if(t===0||t===2)for(const [h,r] of [[.55,.361],[.59,.356],[.62,.351]])
      cyl(root,x,y+h*s,z,r*s,s*.014,t===2?0xe19455:gilt,brass);
  }

  function label(s) {
    return canvasMap(960,152,(c,w,h)=>{
      c.fillStyle='#ebe8dd'; c.fillRect(0,0,w,h);
      c.font='500 64px "Microsoft YaHei",sans-serif';c.fillStyle='#282823';
      c.fillText(s.code,42,99);c.fillText(s.theme,236,99,688);
    });
  }
  function mount(s,root) {
    const {code,side,hall}=s;
    const { w, h } = studySize(code);
    const yc=2.20, d=.147;
    const textile=['A01','A02','A07','B04'].includes(code);
    const frame=hall===0?wood:hall===2?metal:black;
    const edge=hall===0?oak:hall===1?gilt:ivory;
    box(root,0,yc,.042,w+.17,h+.17,.111,frame);
    box(root,0,yc,.102,w+.123,h+.123,.032,textile?black:edge,brass);
    box(root,0,yc,.127,w+.101,h+.101,.035,textile?frame:hall===2?0x2c2322:black);
    for(const k of [-1,1]) {
      box(root,k*(w/2+.03),yc,.149,.009,h+.07,.02,gilt,brass);
      box(root,0,yc+k*(h/2+.03),.149,w+.07,.009,.02,gilt,brass);
      if(textile) {
        box(root,0,yc+k*(h/2+.111),.13,w+.38,.064,.135,wood);
        for(const e of [-1,1])box(root,e*(w/2+.20),yc+k*(h/2+.111),.13,.05,.085,.15,gilt,brass);
      }
    }
    if(textile)for(let i=0;i<95;i++)box(root,w*(i/94-.5),yc-h/2-.19,.143,.014,.12+.036*Math.sin(i*73),.014,ivory);
    const panel=print(root,null,0,yc,d,w,h);
    const focus={value:0}, hover={value:0};
    if(textures) lightPrint(panel.material,focus,hover,daylight,textures,textile);
    const plaqueY=yc-h/2-(textile ? .40 : .262);
    const plaqueX = (side==='outer' ? 1 : -1)*(w/2-.537);
    box(root,plaqueX,plaqueY,.043,1.051,.17,.038,0x413e38);
    const plaque=print(root,null,plaqueX,plaqueY,.064,1.049,.166,.56);
    const hitMesh=mesh(root,new T.PlaneGeometry(w+.22,h+.7),new T.MeshBasicMaterial({visible:false}),0,yc-.235,.18);
    hitMesh.userData={issueId:s.id,interactive:true,wallSide:side};
    const theta=s.arc/R;
    // Keep geometry and hit targets stable. Only draw the prints in reach of the camera.
    function prepare() {
      if (!panel.material.map && textures) {
        panel.material.map=canvasMap(1024,768,c=>drawStudy(c.canvas,code));
        plaque.material.map=label(s);
      }
      return panel.material.map;
    }
    function release() {
      if (!panel.material.map) return;
      for (const {material} of [panel,plaque]) {
        material.map.dispose();
        material.map.image.width=1;
        material.map=null;
      }
    }
    studies.push({issue:s,side,theta,group:root,posterMesh:panel,plaqueMesh:plaque,frameHitParts:[hitMesh],hitMesh,
      frameWidth:w+.19,frameHeight:h+.19,worldNormal:new T.Vector3(0,0,1).applyQuaternion(root.quaternion),
      focus,hover,alternate:false,prepare,release,
      setPhase(phase){
        const map=prepare();
        drawStudy(map.image,code,this.alternate,phase);
        map.needsUpdate=true;
      },
      setLayer(value){
        const map=prepare();
        this.alternate=value;
        drawStudy(map.image,code,value);
        map.needsUpdate=true;
      }
    });
  }

  // The entrance textile is viewed obliquely. Its separate warp threads cast a
  // shifting pattern as visitors pass the two stretched cloths.
  function loom(root,x,width,top=4.32) {
    const base=.28;
    for(const k of [-1,1]){
      box(root,x+k*width*.5,top/2,.173,.067,top,.14,wood);
      box(root,x+k*width*.5,.165,.194,.12,.33,.21,metal);
    }
    for(const y of [base,top-.3])box(root,x,y,.216,width+.22,.094,.16,oak);
    for(let i=0;i<33;i++) {
      const v=i/32;
      const end=1.15+.26*Math.cos(v*6)+.30*Math.sin(v*3);
      const a=x+(v-.5)*width;
      const dye=[0x953823,0xd39550,0xc8623c,0xefd59b,0x396e68][Math.floor(v*5)%5];
      box(root,a,(top+base-.3)/2,.169,.008,top-.3-base,.01,i%4?ivory:gilt);
      box(root,a,(top+end-.3)/2,.26,width*.028,top-.3-end,.045,dye);
      for(let j=0;j<3;j++)box(root,a,end+.19+j*.093,.285,width*.028,.038,.01,j%2?black:ivory);
    }
  }
  const hasConsole = code => ['A04','A05','B05','C01','C06'].includes(code);
  function consoleTable(root,s) {
    const isB=s.hall===1,isC=s.hall===2;
    const length=isB?2.51:2.16, top=['A01','A05'].includes(s.code) ? .363 : .415;
    const sign=s.side==='outer'?1:-1;
    contact(root,0,.33,length+.72,1.4);
    box(root,0,top*.5,.34,length-.08,top-.009,.535,isC?stone:0x665447);
    box(root,0,.057,.33,length-.163,.114,.451,black);
    box(root,0,top-.025,.34,length,.05,.617,isC?ivory:isB?wood:oak);
    if(s.code==='A05'){
      contact(root,.038,.307,.899,.605,top+.002,softShade);
      const birch=0xcba172;
      for(let j=0;j<3;j++){
        const a=j*2.094+.05,x=Math.sin(a)*.196,z=.36+Math.cos(a)*.196;
        // Steam-bent L legs return under the seat.
        part(root,bevel,matte,x,top+.18,z,.059,.36,.039,birch,0,a);
        for(let k=0;k<9;k++){
          const t=(k+.5)*Math.PI/18, r=.131+.065*Math.cos(t);
          part(root,bevel,matte,Math.sin(a)*r,top+.36+.065*Math.sin(t),.36+Math.cos(a)*r,
            .059,.015,.039,birch,-t,a,0);
        }
        contact(root,x,z,.169,.157,top+.003);
        contact(root,x+.015,z-.026,.161,.219,top+.002,softShade);
      }
      cyl(root,0,top+.445,.36,.25,.039,birch);
      cyl(root,0,top+.466,.36,.244,.009,0xc6a16e);
    }else{
      pot(root,-.68*sign,top,.35,.378,isC?2:3,isC?0x472c21:0x34635d);
      pot(root, .04*sign,top,.34,.165,1,isB?ivory:rust);
      pot(root,-.299*sign,top,.34,.218,0,isB?0x98b1a6:oak);
    }
  }
  const landscape=canvasMap(768,768,(c,w,h)=>{
    const f=c.createLinearGradient(0,0,0,h);f.addColorStop(0,'#57777a');f.addColorStop(.57,'#f5dcac');f.addColorStop(1,'#cc8055');
    c.fillStyle=f;c.fillRect(0,0,w,h);c.fillStyle='#fff2c7';c.beginPath();c.arc(454,295,110,0,Math.PI*2);c.fill();
    for(let i=0;i<6;i++){
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x++)c.lineTo(x,352+i*60+56*Math.sin(1.7*i+x/119)+17*Math.sin(x/33+i)+3*Math.cos(x*.4));
      c.lineTo(w,h);c.fillStyle=['#716d5d','#62635a','#44595a','#334747','#183632','#0b2120'][i];c.fill();
    }
  });
  function moon(root,x) {
    print(root,landscape,x,2.28,.106,1.55,1.55,1.65,true);
    hoop(root,x,2.28,.14,.809,.049,wood,matte);
    hoop(root,x,2.28,.168,.766,.012,gilt);
    box(root,x,1.436,.2,1.85,.077,.26,black);
    for(const k of [-1,1])for(let j=0;j<3;j++)box(root,x+k*(.895+.058*j),2.29,.122,.034,4.58,.126,wood);
    pot(root,x-.43,1.476,.246,.375,3,jade);
    for(const k of [-1,1])box(root,x+k*.956,.072,.133,.214,.144,.176,metal,brass);
  }
  function screen(root,x,width) {
    box(root,x,.18,.124,width+.04,.36,.20,wood);
    box(root,x,2.37,.058,width,4.27,.07,glow(0xffdfae,.71),lightPanel);
    for(let i=0;i<=5;i++)box(root,x+width*(i/5-.5),2.37,.117,i%5 ? .025 : .065,4.42,.061,wood);
    for(let i=0;i<14;i++)box(root,x,.24+i*.328,.122,width+.04,i%3 ? .021 : .052,.071,black);
    for(let y of [.4,4.17])box(root,x,y,.124,width+.04,.38,.081,black);
  }
  // The shaft, neck and spreading capital share a turned profile. The
  // flutes are cut into its surface and die out before the mouldings.
  const pierZ=.148, spring=2.9355, slab=.124, shaftTop=spring-slab;
  const historicSupports = [];
  const ashlar=0xc6b59d;
  const limestone=new T.MeshStandardMaterial({roughness:.91,envMapIntensity:.68});
  const dressed=limestone.clone();
  if(textures){
    lightFittings(limestone,daylight,textures,false,true);
    lightFittings(dressed,daylight,textures,true,true);
  }
  const grooves=18, segments=grooves*6;
  const profile=[
    [.267,.307],[.267,.331],[.264,.343],[.251,.354],[.232,.36],
    [.226,.369],[.219,.389],[.214,.415],[.209,.427],[.206,.437],
    [.206,.468],[.203,.482],[.202,.506],[.202,.532],[.202,.558],
    [.199,1.16],[.19,2.415],[.19,2.454],[.19,2.476],[.19,2.497],
    [.19,2.525],[.193,2.532],[.202,2.538],[.205,2.549],[.201,2.56],
    [.191,2.568],[.191,2.6],[.198,2.639],[.211,2.671],[.231,2.701],
    [.254,2.73],[.272,2.75],[.281,2.769],[.284,2.79],[.284,shaftTop]
  ];
  const shaft=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments);
  const pos=shaft.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i), row=Math.floor(i/profile.length);
    const relief=T.MathUtils.smoothstep(y,.482,.558)*(1-T.MathUtils.smoothstep(y,2.415,2.497));
    const groove=.5-.5*Math.cos(row*2*Math.PI*grooves/segments);
    const taper=1-.052*groove*relief;
    pos.setXYZ(i,pos.getX(i)*taper,y,pos.getZ(i)*taper);
  }
  shaft.computeVertexNormals();
  // The two ends of the UV seam represent the same line on the cylinder.
  const normal=shaft.attributes.normal;
  for(let i=0;i<profile.length;i++){
    const j=i+segments*profile.length;
    const n=new T.Vector3().fromBufferAttribute(normal,i)
      .add(new T.Vector3().fromBufferAttribute(normal,j)).normalize();
    for(const k of [i,j])normal.setXYZ(k,n.x,n.y,n.z);
  }
  function pillar(root,x){
    contact(root,x,.185,1.06,1.11);
    box(root,x,.154,pierZ,.568,.308,.568,ashlar,dressed);
    part(root,shaft,limestone,x,0,pierZ,1,1,1,ashlar);
    box(root,x,spring-slab/2,pierZ,.606,slab,.606,ashlar,dressed);
    root.updateMatrix();
    return new T.Vector3(x,spring,pierZ).applyMatrix4(root.matrix);
  }

  // Sweep a closed, eased stone section around each arch. Both directions
  // meet over the impost, without intersecting trim strips or false joints.
  function archSection(radius,width,depth){
    const a=radius-width/2,b=radius+width/2,z=depth/2;
    const section=[
      [a+.024,-z],[b-.012,-z],[b-.004,-z+.003],[b,-z+.012],
      [b,z-.012],[b-.004,z-.003],[b-.012,z],[a+.024,z],
      [a+.014,z-.002],[a+.004,z-.012],[a,z-.024],
      [a,-z+.024],[a+.004,-z+.012],[a+.014,-z+.002],[a+.024,-z]
    ];
    return new T.LatheGeometry(section.map(([r,d])=>new T.Vector2(r,d)),112,0,Math.PI)
      .rotateX(Math.PI/2).rotateZ(Math.PI/2);
  }
  const sideArch=archSection(2.18,.236,.254);
  const vaultRadius=2.08;
  const crossArch=archSection(vaultRadius,.26,.26);
  function classical(root,s) {
    if(s.index<=21){
      pillar(root,-2.18);
      const top=pillar(root,2.18);
      historicSupports.push({top,side:s.side});
      const rise=(H-.025-spring)/(2.18+.118);
      part(root,sideArch,limestone,0,spring,pierZ,1,rise,1,ashlar);
      for(const k of [-1,1]) {
        for(const y of [2.104,2.756]){
          box(root,k*2.069,y,.25,.308,.073,.098,metal,brass);
          cyl(root,k*1.94,y,.286,.058,.085,gilt,brass);
        }
        cyl(root,k*1.94,2.43,.284,.047,.59,glow(0xffdbad,2.),ceramicLight);
      }
    }else{
      for(const k of [-1,1])for(let j=0;j<4;j++){
        const h=4.91-j*.22;
        box(root,k*(2.04+j*.115),h*.5,.061,.094,h,.176,j%2?metal:black);
        box(root,k*(2.04+j*.115),h*.5,.161,.009,h,.033,gilt,brass);
        box(root,0,h,.103,4.12+j*.23,.053,.136,j%2?metal:gilt,brass);
      }
    }
  }
  function lantern(root,x,high,z,red) {
    const col=red?0xff7a4a:0xffe4b9, r=red ? .188 : .223;
    box(root,x,(H+high)/2,z,.015,H-high,.015,black);
    box(root,x,4.54,z/2,.068,.091,z+.11,wood);
    cyl(root,x,high,z,r,.66,glow(col,red?1.76:1.46),ceramicLight);
    // Let the shader filter the paper ribs. Only the end bands are solid.
    for(const k of [-1,1])cyl(root,x,high+k*.327,z,r+.004,.036,black);
    for(const k of [-1,1])cyl(root,x,high+k*.352,z,.118,.055,metal,brass);
    cyl(root,x,high-.391,z,.043,.034,metal,brass);
  }
  function vaultRib(root) {
    part(root,crossArch,limestone,0,0,0,1,1,1,ashlar);
  }
  // Galleries on opposite walls are staggered. Fit the rib between the
  // actual capitals so its two bearings stay centred even on the curve.
  function historicVault(inner,outer) {
    const axis=outer.clone().sub(inner);
    const midpoint=inner.clone().lerp(outer,.5);
    const root=group(Math.atan2(-midpoint.z,midpoint.x)*R);
    root.position.copy(midpoint);
    root.rotation.y=Math.atan2(-axis.z,axis.x);
    root.scale.set(axis.length()/(2*vaultRadius),.82,1);
    vaultRib(root);
  }
  function historicPortal(arc) {
    const root=group(arc), height=2.66;
    for(const k of [-1,1]) {
      box(root,k*vaultRadius,height/2,0,.26,height,.26,ashlar,dressed);
      box(root,k*vaultRadius,height,0,.37,.15,.407,ashlar,dressed);
    }
    const rib=group(arc);
    rib.position.y=height+.075;
    vaultRib(rib);
  }
  // Each hall uses a different construction detail, repeated at full scale.
  function modern(root,s) {
    const side=s.side==='outer'?-1:1;
    const x=side*2.65;
    const led=glow(0xfff8e5,1.62),steel=0x62615e,concrete=0xa29e95;
    const top=group(s.arc+([3,4,9].includes(s.hall)?1.14:0));
    switch(s.code[0]){
      case 'D': { // The case of a print shop, walnut drawers with brass pulls
        for(const k of [-1,1])box(top,k*1.94,4.8,0,.09,.67,.11,black);
        box(top,0,4.5,0,4.45,.093,.092,metal);
        if(s.code==='D03')break;
        box(root,x,.065,.171,1.129,.13,.285,black);
        contact(root,x,.215,2.14,1.352);
        box(root,x,1.215,.162,1.08,2.43,.27,wood);
        for(let j=0;j<16;j++){
          const y=.151+j*.143;
          box(root,x,y,.311,1.028,.132,.064,j%3===0?0x80583d:0x644431);
          for(const k of [-1,1]){
            box(root,x+k*.322,y,.347,.144,.055,.024,metal,brass);
            box(root,x+k*.322,y+.003,.369,.136,.026,.035,gilt,brass);
          }
        }
        box(root,x,2.45,.188,1.136,.059,.34,oak);
        break;
      }
      case 'E': { // Ribbed concrete with recessed horizontal joints
        for(let j=0;j<7;j++)box(root,x+(j-3)*.157,H/2,.134,.131,H,.218,j%3?concrete:0x979289);
        box(top,0,4.765,0,4.49,.77,.425,concrete);
        box(top,0,4.375,0,4.42,.018,.038,metal);
        box(root,x,.25,.48,1.29,.5,.82,concrete);
        contact(root,x,.45,2.39,1.85);
        if(s.index%2){
          for(let j=0;j<4;j++){
            box(root,x+.074*j,.578+j*.155,.454,1-.178*j,.155,.62-.083*j,stone);
            const len=1-.178*j;
            box(root,x+.074*j,.506+j*.155,.454,len+.003,.012,.62-.083*j+.003,0x897864);
            contact(root,x+.074*j,.429,len*1.53,.805-j*.11,.501+j*.155,softShade);
          }
        }else{
          contact(root,x,.423,1.74,.986,.503,softShade);
          contact(root,x,.438,1.52,.858,.502,softShade);
          for(let j=-1;j<=1;j++)for(const z of [.315,.611]){
            cyl(root,x+j*.37,.76,z,.032,.526,metal,brass);
            cyl(root,x+j*.37,.511,z,.045,.021,metal);
            contact(root,x+j*.37,z,.21,.237,.504);
          }
          box(root,x,1.013,.46,1.08,.011,.599,0x756b57);
          box(root,x,1.054,.46,1.108,.079,.62,stone);
          box(root,x-.109,1.172,.452,.457,.164,.424,stone);
          box(root,x,1.267,.46,.88,.044,.567,ivory);
        }
        break;
      }
      case 'F': { // A mobile on a suspended rod above a limestone plinth
        const angle=s.index*2.33;
        const c=[0x334a69,0xb3442a,0xd7a651];
        if(s.code==='F04')break;
        cyl(root,x,.493,.537,.455,.986,stone);
        contact(root,x,.537,1.585,1.35);
        contact(root,x-.046,.462,.706,.827,.988,softShade);
        contact(root,x+.118,.408,.443,.515,.989,softShade);
        cyl(root,x,3.35,.54,.014,3.6,metal,brass);
        cyl(root,x,5.118,.54,.084,.062,metal,brass);
        cyl(root,x,1.519,.54,.034,.073,metal,brass);
        for(let j=0;j<3;j++){
          const a=angle+j*1.91;
          part(root,front,brass,x+.108*Math.cos(a),1.682+j*.441,.54+.106*Math.sin(a),
            .232,.022,.025,metal,0,-a);
          part(root,disk,matte,x+.215*Math.cos(a),1.682+j*.441,.54+.212*Math.sin(a),
            .36,.036,.36,c[j],Math.PI/2,a*.5,.21);
        }
        break;
      }
      case 'G': { // Black acoustic battens and mounted vinyl
        for(let j=-7;j<=7;j++)box(root,x+j*.088,2.56,.13,.057,5.12,.175,0x3b3029);
        for(let j=0;j<(s.index%2?3:2);j++){
          const y=(s.index%2?1.27:1.65)+j*.765;
          part(root,disk,ceramic,x,y,.234,.27,.009,.27,0x171819,Math.PI/2);
          for(let n=0;n<5;n++)hoop(root,x,y,.239,.116+n*.03,.0012,0x4d4e50);
          part(root,disk,matte,x,y,.241,.086,.004,.086,[rust,ivory,jade][(j+s.index)%3],Math.PI/2);
        }
        for(let j=0;j<5;j++)box(top,0,4.834,j*.35+.77,4.4,.632,.095,0x302926);
        break;
      }
      case 'H': { // Brushed aluminium, frosted prismatic glass
        for(const k of [-1,1])box(root,x+k*.628,H/2,.115,.059,H,.27,steel,brass);
        box(root,x,H/2,.112,1.236,H,.05,glow(0x98c8e0,.71),lit);
        for(let j=-9;j<=9;j++)cyl(root,x+j*.064,H/2,.159,.022,H,0x879eaf,brass);
        for(let j=1;j<=5;j++)box(root,x,j*.862,.217,1.238,.027,.05,steel,brass);
        break;
      }
      case 'I': { // Flush reveal with four diffusing panes
        box(root,x,2.333,.13,1.23,3.949,.166,0x253431);
        for(let j=0;j<4;j++)for(let k=0;k<2;k++){
          const x0=x+(k-.5)*.576,y=.884+j*.964;
          box(root,x0,y,.185,.564,.946,.127,0x697574,brass);
          box(root,x0,y,.254,.512,.892,.027,(j+k)%4?0x9aafab:glow(0xe1fff6,1.054),(j+k)%4?brass:lightPanel);
        }
        break;
      }
      case 'J': { // Dark cinema, recessed linear luminaires
        for(let j=-3;j<=3;j++){
          const a=x+j*.162;
          box(root,a,H/2,.129,.139,H,.178,black);
          box(root,a,1.1+1.23*(1+Math.sin(j*.64+s.index)),.222,.029,.412,.012,led,lightPanel);
        }
        for(const k of [-1,1])box(top,k*1.77,4.836,0,.01,.63,.011,steel);
        box(top,0,4.509,0,3.663,.106,.159,black);
        box(top,0,4.438,0,3.52,.047,.092,led,lightPanel);
      }
    }
  }
  const doorBays=new Set(passages.map(p=>p.after));
  function bay(s) {
    const root=group(s.arc,s.side);
    if(s.code!=='C11')mount(s,root);
    // The gate occupies the last 2.5 m of this bay. Keep its reveal clear.
    if(doorBays.has(s.index) && s.hall!==2)return;
    const dir=s.side==='outer'?-1:1;
    if(s.hall===0) {
      // Timber screens are fixed to the soffit and stand on a rebated shoe.
      const x=dir*2.605;
      for(let j=-5;j<=5;j++)box(root,x+j*.093,H/2,.119,.055,H,.185,j%3?wood:oak);
      for(const y of [.09,H-.09])box(root,x,y,.127,1.036,.18,.207,wood);
    }else if(s.hall===1){
      if(['B01','B04','B05'].includes(s.code))moon(root,dir*2.78);
      else screen(root,dir*2.695,1.22);
      box(root,0,4.507,.107,6.48,.17,.225,black);
    }else if(s.hall===2) classical(root,s);
    else modern(root,s);
    if(hasConsole(s.code))consoleTable(root,s);
  }
  stations.forEach(bay);
  const entrance=group(-1.13,'inner');
  loom(entrance,-.635,1.26,4.08);
  loom(entrance,.693,.95,4.08);
  box(entrance,0,.267,.312,2.896,.53,.59,wood);
  box(entrance,0,.53,.315,2.98,.051,.607,oak);
  for(let i=0;i<7;i++){
    const root=group(26.44+3.2*i);
    box(root,0,4.505,0,4.415,.19,.189,black);
    for(const k of [-1,1]){
      box(root,k*2.071,4.302,0,.29,.25,.24,wood);
      if(i%2===0)lantern(root,k*1.46,3.823,.02,i>3);
    }
  }
  historicSupports.forEach(({side,top},i)=>{
    if(side!=='outer')return;
    // The first rib stands just beyond the portal, before the first inner bay.
    const inner=historicSupports[i-1]?.top ??
      pillar(group(Math.atan2(-top.z,top.x)*R,'inner'),0);
    historicVault(inner,top);
  });

  // Full-depth door reveals keep the next room legible without exposing all
  // three halls at once. The light well is enclosed on both sides.
  function threshold({after},i) {
    const arc=stations[after].arc+2.52, hall=i+1;
    const tint=[wood,stone,black,0x97958f,ivory,0x40342c,0x5a636b,0x69716f,black][i];
    const r=[1.49,1.54,1.66,1.56,1.72,1.41,1.49,1.63,1.53][i];
    const height=i===1?3.94:i===5?3.23:3.64;
    const root=group(arc+.98);
    for(const k of [-1,1]){
      box(root,k*(r+2.33)/2,H/2,0,2.33-r,H,1.97,tint);
      box(root,k*(r+.026),height/2,0,.075,height,2.023,i%2?metal:black,brass);
      for(let j=0;j<8;j++){
        const x=r+.135+j*.082;
        if(x<2.22)box(root,k*x,height*.5,1,.042,height,.056,tint);
      }
    }
    box(root,0,(height+H)/2,0,2*r+.01,H-height,1.97,tint);
    box(root,0,height-.05,0,2*r,.106,1.98,black);
    for(let j=-1;j<=1;j++){
      box(root,0,height-.119,j*.63,2*r,.034,.071,metal,brass);
      box(root,0,height-.152,j*.63,r*1.83,.042,.054,glow(0xffe4c5,1.51),lit);
    }
    if(i===1)historicPortal(arc-.18);
    const boardMap=canvasMap(1536,256,(c,w,h)=>{
      c.fillStyle='#272621';c.fillRect(0,0,w,h);
      c.textAlign='center';c.font='500 113px "Microsoft YaHei",sans-serif';c.fillStyle='#f4f0e5';
      c.fillText(stations[after+1].code[0]+'     '+sections[hall][0],w/2,168);
    });
    box(root,0,height+.296,1.005,2.046,.349,.071,metal);
    print(root,boardMap,0,height+.296,1.045,2.032,.338,.84);
  }
  passages.forEach(threshold);
  const last=stations.at(-1).arc;
  const end=group(last+5.43);
  box(end,0,H*.5,0,4.69,H,.26,0x242322);
  for(let i=-13;i<=13;i++) {
    const h=1.23+1.12*Math.sin(.21*i+3);
    box(end,i*.132,2.39,.192,.038,h+.33,.116,0x917655,brass);
  }
  flush();

  return {
    studies,
    update(arc,active,progress,hoverId,boost) {
      for(const {root,arc:s} of rooms)root.visible=s>arc-10 && s<arc+56;
      for(const study of studies) {
        // A buffer on both sides prevents churn when the visitor reverses.
        if(study.group.visible || study===active) study.prepare();
        else if(study.issue.arc<arc-22 || study.issue.arc>arc+68) study.release();
        study.focus.value=study===active?progress:0;
        study.hover.value=study.issue.id===hoverId?boost:0;
      }
    }
  };
}
