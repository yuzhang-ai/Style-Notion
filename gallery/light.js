import * as T from '../vendor/three.module.min.js';

// All distances in metres. The same centreline and lateral offsets are used
// by the fixtures, the Embree bake and the visitors' camera.
export const galleryRadius = 96;
const coordinates = `
vec2 metres(vec3 p) {
  return vec2(atan(-p.z,p.x)*${galleryRadius.toFixed(1)},length(p.xz)-${galleryRadius.toFixed(1)});
}
float join(float x, float span, float width) {
  float d = abs(fract(x/span+.5)-.5)*span;
  float pixel = max(fwidth(x),.0005);
  return (1.-smoothstep(width-pixel,width+pixel,d))*min(1.,width*2./pixel);
}
`;

export function lightFittings(surface,daylight,textures,rounded=false,stone=false) {
  const glaze=surface.roughness<.24;
  surface.customProgramCacheKey=()=> 'fittings/'+rounded+'/'+glaze+'/'+stone;
  surface.onBeforeCompile = shader=>{
    Object.assign(shader.uniforms, {uOak:{value:stone?textures.wall.finish:textures.walnut},uDust:{value:textures.wall.macro},uDay:daylight});
    if(rounded){
      // Bend the outer row of vertices around a constant-radius fillet in
      // real units, irrespective of the nonuniform instance transform.
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 mm=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        float rEdge=min(.005,.18*min(min(mm.x,mm.y),mm.z));
        vec3 roundDir=normalize(sign(position)*step(vec3(.4),abs(position)));
        objectNormal=roundDir*mm;
        vec3 roundedP=sign(position)*(.5-rEdge/mm)+roundDir*rEdge/mm;`);
    }
    shader.vertexShader='varying vec3 vBay,vGrain;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ${rounded?'transformed=roundedP;':''}
      vBay=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 p=transformed*size;
      vGrain=size.x>size.y?p:vec3(p.y,p.x,p.z);`);
    shader.fragmentShader='uniform sampler2D uOak,uDust;uniform float uDay;varying vec3 vBay,vGrain;\n'+coordinates+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 at=metres(vBay);
        ${stone?'':`
        float grain=texture2D(uOak,vec2(vGrain.x*.45,(vGrain.y+vGrain.z)*.89)+vec2(.013,.041)*at.x).r;
        float grit=texture2D(uDust,vec2(vBay.y+at.y,at.x+at.y)*1.45).r-.5;
        float shine=clamp(1.+(grain-.45)*5.75,.51,1.53);
        float pigment=mix(1.+grit*.28,shine,step(diffuseColor.g*1.25,diffuseColor.r));`}
        float left=mod(at.x,6.4)-3.2;
        float right=mod(at.x+3.2,6.4)-3.2;
        float along=mix(exp(-.46*left*left),exp(-.46*right*right),smoothstep(-1.8,1.8,at.y));
        float height=vBay.y;
        float spread=along*exp(-.34*pow(abs(height-2.85),2.));
        float low=.36+.64*smoothstep(0.,.42,height);
        float reveal=1.-.48*smoothstep(1.92,2.17,abs(at.y));
        float diffuse=.38+.86*spread+.27*smoothstep(1.,4.45,height);
        vec3 face=inverseTransformDirection(normal,viewMatrix);
        ${stone?`
          // World-space pores continue across the shaft, capital and arch.
          vec3 w=face*face;
          vec3 p=vBay*1.32;
          float pores=dot(w,vec3(texture2D(uOak,p.yz).r,texture2D(uOak,p.xz).r,texture2D(uOak,p.xy).r));
          float cloud=texture2D(uDust,vec2(at.x+.43*at.y,height+.37*at.y)*.64).r;
          float pigment=clamp(.93+.78*(pores-.55)+.58*(cloud-.5),.72,1.22);
        `:''}
        float sky=.78+max(-.35,face.y)*.46;
        vec3 eye=normalize(cameraPosition-vBay);
        vec3 tangent=normalize(vec3(vBay.z,0.,-vBay.x));
        vec3 radial=normalize(vec3(vBay.x,0.,vBay.z));
        vec3 reflected=reflect(-eye,face);
        float glancing=pow(1.-clamp(dot(eye,face),0.,1.),3.);
        float lobe=pow(max(0.,dot(reflected,normalize(vec3(0.,.81,0.)-sign(at.y)*.51*radial-.36*tangent))),16.);
        outgoingLight*=mix(diffuse,1.05,uDay)*low*reveal*pigment*sky;
        ${stone?'':'outgoingLight+=vec3(1.,.87,.71)*(glancing*.033+.043*lobe)*low;'}
        // Recessed lights in the east gallery throw a warm wash on the beam.
        float pendant=mod(at.x-26.44+3.2,6.4)-3.2;
        outgoingLight+=diffuseColor.rgb*vec3(1.,.56,.25)*(smoothstep(22.,25.,at.x)-smoothstep(47.,50.,at.x))*
          exp(-2.7*pendant*pendant-2.25*pow(abs(height-3.8),2.));
        outgoingLight+=diffuseColor.rgb*vec3(.83,.47,.19)*(smoothstep(53.,56.,at.x)-smoothstep(79.,82.,at.x))*
          exp(-4.3*pow(abs(abs(left)-1.97),2.)-2.2*pow(abs(height-2.44),2.));
        ${glaze?`
          float strip=dot(reflected,radial);
          float horizon=reflected.y+.076*dot(reflected,tangent);
          float window=exp(-16.*pow(abs(horizon-.21),2.))*smoothstep(.02,.37,abs(strip));
          float rim=exp(-178.*pow(abs(horizon-.46),2.));
          float pin=pow(max(0.,dot(reflected,normalize(-tangent*.93+vec3(0.,.68,0.)-.37*radial))),136.);
          float f=.023+.136*glancing;
          outgoingLight+=vec3(.95,.88,.77)*(f*(window+.91*rim)+pin*.92+.16*lobe);
          outgoingLight+=diffuseColor.rgb*(.34+.32*max(face.y,0.));
        `:''}
        #include <opaque_fragment>`);
  };
}

export function lightPrint(material,focus,hover,daylight,textures,textile){
  material.onBeforeCompile = shader=>{
    Object.assign(shader.uniforms,{uDay:daylight,uFocus:focus,uHover:hover,
      uLinen:{value:textures.paper.normal},uWeave:{value:textures.wall.macro},uFabric:{value:textile?1:0}});
    shader.fragmentShader='uniform sampler2D uLinen,uWeave;uniform float uDay,uFocus,uHover,uFabric;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=vMapUv;
        vec2 off=(p-vec2(.49,.77))*vec2(1.72,1.27);
        float spot=.34+.96*exp(-dot(off,off)*1.52);
        float rim=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
        float shadow=(.58+.42*smoothstep(.0,.033,1.-p.y))*(.74+.26*smoothstep(.0,.008,rim));
        float weave=texture2D(uWeave,p*3.).r-.5;
        vec2 fibre=texture2D(uLinen,p*4.).rg-.5;
        float stock=1.+weave*(.095+.14*uFabric)+fibre.g*.29;
        vec3 light=mix(vec3(1.,.928,.815)*spot,vec3(.98)*(.59+.45*spot),uDay);
        outgoingLight=(outgoingLight+.004)*mix(light*shadow,vec3(1.21),uFocus)*stock*(1.+uHover*.084);
        #include <opaque_fragment>`);
  };
}

// Stone and lime plaster are diffuse. The broad specular lobe represents the
// ceiling as a source of light, never a mirrored copy of the scene.
export function shell(side,textures,daylight,stations,passages,sky){
  const floor=side==='floor', maps=floor?textures.floor:textures.wall;
  const tints=[0xc4b3a0,0x566b64,0xcabb9e,0xd1cdc1,0xaca99f,0xe3e0d7,0x5d4640,0x768088,0xacc3bf,0x474747];
  const pigment=tints.map(hex=>'vec3('+new T.Color(hex).toArray().map(n=>n.toFixed(4)).join(',')+')');
  const halls=passages.map((p,i)=>{
    const at=stations[p.after].arc+3.5;
    return 'tint=mix(tint,'+pigment[i+1]+',smoothstep('+(at-.7).toFixed(2)+','+(at+.7).toFixed(2)+',m.x));';
  }).join('\n');
  const mat=new T.MeshBasicMaterial();
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      uDirect:{value:textures.baked[side]},uFinish:{value:maps.finish}, uMacro:{value:maps.macro},
      uAlbedo:{value:maps.albedo}, uNormal:{value:maps.normal},
      uPorosity:{value:maps.ao},uDay:daylight
    });
    shader.vertexShader='varying vec3 vWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWorld=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader=sky+coordinates+`
      uniform sampler2D uDirect,uFinish,uMacro,uAlbedo,uNormal,uPorosity;
      varying vec3 vWorld;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 m=metres(vWorld);
        float v=${floor?'(m.y+2.2)/4.4':'vWorld.y/5.15'};
        vec2 pos=vec2(m.x,${floor?'m.y':'vWorld.y'});
        vec3 lm=texture2D(uDirect,clamp(vec2((m.x+12.)/300.,v),vec2(.0001,.0032),vec2(.9999,.9968))).rgb;
        float ao=pow(lm.g,1.36);
        vec2 a=pos/2.44;
        vec2 b=mat2(.568,-.823,.823,.568)*pos/1.21;
        float fine=mix(texture2D(uAlbedo,a).g,texture2D(uAlbedo,b).r,.36);
        float cloud=(texture2D(uMacro,pos/4.8).r-.5)*.78+(texture2D(uMacro,b*.68).g-.5)*.45;
        vec2 grain=texture2D(uNormal,a).xy-.5;
        float mineral=texture2D(uFinish,a*.93+b*.046).g;
        float pores=texture2D(uPorosity,b).g-.913;
        float direct=3.4*lm.r*lm.r;
        float ambient=ao*(.17+.045*lm.b);
        float daylightMask=lm.b*(.68+1.5*skylight(vWorld));
        vec3 lamp=vec3(1.05,.951,.835);
        vec3 irradiance=lamp*(ambient+direct*.92);
        vec3 skyLight=vec3(.90,.95,1.04)*(.46*ao+daylightMask);
        vec3 tint=${pigment[0]};
        ${floor?`
          float joint=max(join(m.x+.37,1.44,.0026),join(m.y+.55,1.10,.0025));
          float slab=fract(sin(dot(floor((m+vec2(.37,.55))/vec2(1.44,1.1)),vec2(38.74,7.41)))*473.33)-.5;
          float batch=1.+slab*.084-joint*.41;
          vec3 stone=vec3(.243,.236,.216)*batch;
          stone*=clamp(.52+fine*5.1+cloud*.29+pores*.36+grain.y*.34+(mineral-.432)*.83,.57,1.47);
          float aoi=normalize(cameraPosition-vWorld).y;
          float edge=1.-smoothstep(1.65,2.2,abs(m.y));
          float grazing=pow(clamp(1.-aoi,0.,1.),3.);
          float sheen=(.004+.031*grazing)*(.41+.59*edge)*lm.b*(1.+cloud*.28);
          float axial=mod(m.x+1.6,3.2)-1.6;
          float bay=exp(-1.15*axial*axial);

          float lantern=exp(-.63*pow(abs(m.x-14.4),2.)-.56*m.y*m.y)
            +exp(-.63*pow(abs(m.x-1.6),2.)-.56*m.y*m.y);
          float side=cos(m.x*.98175);
          float cone=.11+.89*exp(-.63*pow(abs(m.y-1.8*side),2.));

          vec3 room=vec3(1.,.925,.84);
          float gain=.96;
          float bHall=smoothstep(22.,23.,m.x)-smoothstep(51.,52.,m.x);
          float cHall=smoothstep(51.,52.,m.x)-smoothstep(98.,101.,m.x);
          float gHall=smoothstep(172.,174.,m.x)-smoothstep(197.,199.,m.x);
          float hHall=smoothstep(197.,199.,m.x)-smoothstep(223.,225.,m.x);
          float iHall=smoothstep(223.,225.,m.x)-smoothstep(249.,251.,m.x);
          float jHall=smoothstep(249.,251.,m.x);
          room=mix(room,vec3(.76,.907,.856),bHall);
          room=mix(room,vec3(1.,.913,.774),cHall);
          room=mix(room,vec3(.88,.59,.49),gHall);
          room=mix(room,vec3(.63,.76,.98),hHall);
          room=mix(room,vec3(.77,.91,.89),iHall);
          room=mix(room,vec3(.8,.836,.946),jHall);
          gain-=.27*bHall+.41*gHall+.27*hHall+.53*jHall;
          float light=mod(m.x-26.44+3.2,6.4)-3.2;
          lantern+=bHall*.67*exp(-.52*light*light)*(.14+.84*smoothstep(.18,1.45,abs(m.y)));
          lantern+=cHall*.18*bay*(1.-edge);
          float strip=mod(m.x-1.14+1.6,3.2)-1.6;
          lantern+=jHall*(.245+.163*exp(-.94*strip*strip))*(1.-.086*abs(m.y));
          float bounce=.175+.056*edge+.035*bay;
          float visibility=pow(ao,1.29)*(.51+.49*lm.b);
          vec3 wash=room*(bounce+.06*ao)*gain;
          vec3 pools=vec3(1.15,.913,.647)*lantern*.61+lamp*gain*(direct*.47+.29*cone*bay);
          vec3 floorLight=visibility*(wash+pools)+.067*room*ao;
          floorLight+=vec3(.127,.191,.196)*iHall*ao*(1.-edge)*(.65+.35*bay);
          outgoingLight=stone*mix(floorLight,skyLight*.67+floorLight*.37,uDay)+sheen*ao*(room*.61+.74*lantern);
        `:`
          ${halls}
          if(m.x>23.&&m.x<50.){
            float dx=mod(m.x-26.44+3.2,6.4)-3.2;
            irradiance+=vec3(1.16,.582,.29)*exp(-1.04*dx*dx-1.4*pow(abs(pos.y-3.8),2.))*ao*(smoothstep(23.,25.,m.x)-smoothstep(48.,50.,m.x));
          }
          float glassWash=smoothstep(222.,226.,m.x)-smoothstep(248.,252.,m.x);
          irradiance+=vec3(.072,.127,.144)*ao*glassWash;
          if(m.x>249.7){
            float dx=mod(m.x-1.14+1.6,3.2)-1.6;
            irradiance+=vec3(.9,.85,.78)*exp(-1.51*dx*dx-.57*pow(abs(pos.y-4.44),2.))*ao*smoothstep(249.7,252.,m.x);
          }
          float wash=1.+(mineral-.695)*3.2+cloud*.19+pores*.24+grain.x*.11-grain.y*.22;
          float tooth=clamp(.65+fine*2.9,.85,1.15);
          float foot=.66+.34*smoothstep(.0,.28,vWorld.y);
          float crown=.55+.45*smoothstep(.0,.41,5.15-vWorld.y);
          float pilaster=join(m.x+1.56,3.2,.002);
          float plaster=wash*tooth*foot*crown*(1.-.37*pilaster);
          outgoingLight=tint*plaster*mix(irradiance,skyLight+lamp*direct*.48,uDay);
        `}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>side+'-irradiance';
  return mat;
}
