islandLog.guard('Game','init',()=>{
islandLog.info('Game','init.start');
const T=THREE, V=T.Vector3, PI=Math.PI, TAU=PI*2, {sin,cos,sqrt,pow,abs,min,max}=Math;
const $=id=>document.getElementById(id), canvas=$('view'), clip=(a,l,h)=>min(h,max(l,a));
let seed=27643;
function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
const pick=a=>a[Math.floor(rand(0,a.length))], col=c=>new T.Color(c);
const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
if(!gl){
 $('notice').textContent='请使用支持 WebGL 2 的浏览器，并开启硬件加速。';
 islandLog.error('Game','init','WebGL 2 不可用');return
}
const previousLoadError=T.DefaultLoadingManager.onError;
T.DefaultLoadingManager.onError=function(url){
 islandLog.resource(url);previousLoadError?.call(this,url)
};
const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
// A broad light source casts a widening penumbra as the receiver moves away.
// Sample distance to blockers in light space, then filter a spiral disk.
const shadowCode=T.ShaderChunk.shadowmap_pars_fragment;
const startFilter=shadowCode.indexOf('#if defined( SHADOWMAP_TYPE_PCF )',shadowCode.indexOf('float getShadow('));
const stopFilter=shadowCode.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',startFilter);
if(startFilter>=0&&stopFilter>startFilter){
 T.ShaderChunk.shadowmap_pars_fragment=shadowCode.slice(0,startFilter)+`
 #if defined( SHADOWMAP_TYPE_PCF )
 float spin=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(spin),sin(spin));
 mat2 golden=mat2(-.737369,.67549,-.67549,-.737369);
 float total=0.,count=0.;
 for(int i=0;i<6;i++){
  float radius=(float(i)+.08)/6.;
  float z=unpackRGBAToDepth(textureLod(shadowMap,shadowCoord.xy+dir*.015*radius,0.));
  float h=(shadowCoord.z-z)*31.9;
  float mask=smoothstep(.025+.23*radius,.183+.34*radius,h);
  total+=min(3.,h)*mask;count+=mask;
  dir=golden*dir;
 }
 float radius=.012+total/max(.98,count)*.186;
 float sum=0.;
 for(int i=0;i<14;i++){
  float r=radius*sqrt((float(i)+.28)/14.);
  float z=unpackRGBAToDepth(textureLod(shadowMap,shadowCoord.xy+dir*r/18.,0.));
  sum+=smoothstep(.002+r*.83,.019+r*1.08,(shadowCoord.z-z)*31.9);
  dir=golden*dir;
 }
 shadow=1.-sum/14.;
 `+shadowCode.slice(stopFilter);
}
renderer.autoClear=true;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-8,8,6,-6,1,181);
scene.background=col('#ace6f6');
scene.add(new T.HemisphereLight(0xfffaee,0xf8c2a4,1.393));
const sun=new T.DirectionalLight(0xfff0d6,2.01);
sun.position.set(-7.8,11,5.9);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:32});
sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00027;sun.shadow.normalBias=.019;sun.shadow.intensity=.746;
scene.add(sun);
const sky=new T.DirectionalLight(0xfffbe9,1.128);sky.position.set(3,5,-8);scene.add(sky);
const fill=new T.DirectionalLight(0xe0f5ff,.562);fill.position.set(6,4,4);scene.add(fill);

// The builder combines rigid pieces into one indexed mesh per moving part.
const clay=new T.MeshLambertMaterial({vertexColors:true}), dummy=new T.MeshBasicMaterial();
// In-memory studio cubemap. Rougher finishes sample broader mip levels.
function studioMap(){
 const n=64,faces=[];
 for(let face=0;face<6;face++){
  const pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=(i+.5)*2/n-1,v=(j+.5)*2/n-1;
   const [x,y,z]=new V(...[[1,-v,-u],[-1,-v,u],[u,1,v],[u,-1,-v],[u,-v,1],[-u,-v,-1]][face]).normalize().toArray();
   const k=4*(j*n+i),s=T.MathUtils.smoothstep(y,-.32,.74);
   const key=pow(max(0,-.49*x+.716*y-.493*z),17);
   const rim=pow(max(0,.832*x+.435*y-.343*z),26);
   const box=key+.78*rim+.36*Math.exp(-13*(y-.12)**2);
   pixels[k]=min(255,255*(.154+.105*s+box));
   pixels[k+1]=min(255,255*(.107+.29*s+.96*box));
   pixels[k+2]=min(255,255*(.086+.438*s+.87*box));pixels[k+3]=255
  }
  const f=new T.DataTexture(pixels,n,n);f.needsUpdate=true;faces.push(f)
 }
 const map=new T.CubeTexture(faces);map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;return map
}
const studio=studioMap(),grainData=new Uint8Array(256*256);
let grainState=173;
for(let i=0;i<grainData.length;i++){grainState=(Math.imul(grainState,1664525)+1013904223)>>>0;grainData[i]=grainState>>>24}
const grain=new T.DataTexture(grainData,256,256,T.RedFormat);
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
const woodTones=new Set(['#b36a39','#d38440','#efa956','#84492b','#ffe1aa','#e8a355','#e9a052','#b76836','#a05a2b','#d88b42','#cf7536','#df914c','#51b59c','#45ab90','#efaa5a','#e8a55d','#df9453','#d98a4f','#e9a75e','#eda45e','#c47e44','#ffbc70','#9f5530','#bc6e37','#d48950','#cb7939','#388b78','#69b59a']);
const leafTones=new Set(['#66a549','#85b739','#a1d23c','#bbdf43','#7da337','#99c536','#b3d63a','#cde844','#3f9757','#5fb659','#79c85a','#a3dd58','#708c34','#87b53e','#a0ce44','#c3df45','#619623','#7eae2d','#a3c92d','#579435']);
function softDiffuse(shader){
 shader.uniforms.studio={value:studio};shader.uniforms.grainTex={value:grain};
 shader.vertexShader='attribute float finishId; varying vec3 grainPos; varying float kind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n grainPos=position; kind=finishId;');
 shader.fragmentShader='uniform samplerCube studio;uniform sampler2D grainTex; varying vec3 grainPos;varying float kind;\n'+shader.fragmentShader;
 const model=T.ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  'float NdotL=dot(geometryNormal,directLight.direction); float dotNL=.5*(NdotL+sqrt(.121+NdotL*NdotL))*.977;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',model)
 .replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 float rough=.72;
 vec3 p=grainPos;
 vec2 uv=p.xz+vec2(.47,.86)*p.y;
 if(kind>.5&&kind<3.5){
  float grain=texture2D(grainTex,uv*.263).r-.5;
  if(kind<1.5){
   rough=.80;
   float fine=texture2D(grainTex,(p.xy-p.z*.43)*.371).r-.5;
   diffuseColor.rgb*=1.+.085*grain+.118*fine;
   normal=normalize(normal+vec3(grain,fine,0.)*.106);
  }else if(kind<2.5){
   rough=.60;
   vec2 grainUV=vec2((p.x+.67*p.z)*.043,p.y*.248+p.z*.088);
   float grainLine=grainUV.y+.0052*sin(28.*grainUV.x+3.*p.y)+.0015*sin(113.*grainUV.x+19.*p.y);
   float fiber=texture2D(grainTex,vec2(grainUV.x,grainLine)).r-.5;
   float wave=sin(grainLine*442.+fiber*1.4);
   diffuseColor.rgb*=1.+fiber*.105+wave*.023;
   normal=normalize(normal+vec3(.016*wave,.074*fiber,0.));
  }else{
   rough=.45;
   float fleck=texture2D(grainTex,(p.xy-p.z*.5)*.067).r-.5;
   diffuseColor.rgb*=1.+.054*fleck+.067*grain;
   normal=normalize(normal+vec3(fleck,grain,0.)*.065);
  }
 }
 `).replace('#include <opaque_fragment>',`
 if(kind>3.5){
  // Fade damp sand into the same light turquoise visible through the first shallows.
  float wash=1.-smoothstep(.269,.522,grainPos.y);
  outgoingLight=mix(outgoingLight,diffuseColor.rgb, wash*.96);
 }
 float grazing=1.-clamp(normal.z,0.,1.);
 vec3 R=inverseTransformDirection(reflect(vec3(0.,0.,-1.),normal),viewMatrix);
 vec3 env=textureLod(studio,R,rough*5.8).rgb;
 float broad=pow(max(0.,dot(R,normalize(vec3(-.62,.71,.346)))),mix(45.,3.,rough));
 float sheen=.021+.147*(1.-rough)*(1.-rough)+.088*grazing*grazing;
 outgoingLight+=sheen*(env+.36*broad)*(.49+diffuseColor.rgb*.65);
 #include <opaque_fragment>`)
}
clay.onBeforeCompile=softDiffuse;
const pool=new Map(), cache=(key,create)=>{if(!pool.has(key))pool.set(key,create());return pool.get(key)};
function group(parent,x=0,y=0,z=0,turn=0){
 const g=new T.Group(); parent.add(g);g.position.set(x,y,z);g.rotation.y=turn;return g
}
const land=group(scene);
const targets=[],hinges=[],ducks=[],millAction={type:'mill'},mailAction={type:'mail'},boatAction={type:'boat'},smokeAction={type:'smoke'};
const quest={
 bag:[],cuts:[0,0],swipes:0,uncovered:false,crafted:false,installed:false,unlocked:false,keyTaken:false,
 awake:false,fed:false,mail:false,flower:false,offered:false,honey:false,blade:false,fixed:false,
 clicks:0,banana:false,ingredients:[],milled:false,filled:false,found:false,boarded:false,leaving:false
};
let redDoor,woodPile,cover,spareBlade,kibbleGroup;
const bowlAction={type:'bowl'},clothAction={type:'cloth'},woodAction={type:'logs'};
function tag(o,action){o.userData.act=action;return o}
function movingPlant(o,type,baseY){
 const act={type,baseY,ranges:[]};tag(o,act);return act
}
// Detach only articulated pieces, keeping the rest in the original batches.
function swingLeaf(parent,x,y,z,action){
 const leaf=tag(group(parent,x,y,z),action);
 action.pivot=leaf;action.parts=group(leaf,-x,-y,-z);
 action.value=0;action.goal=0;hinges.push(action);return action.parts
}
function piece(p,geo,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const m=new T.Mesh(geo,dummy);m.userData.tint=col(c);m.userData.finish=woodTones.has(c)?2:leafTones.has(c)?3:0;m.position.set(x,y,z);m.scale.set(sx,sy,sz);p.add(m);return m
}
function combine(g,cast=true,receive=true){
 g.updateWorldMatrix(true,true);const inv=g.matrixWorld.clone().invert();
 const meshes=[],ranges=[];let n=0,m=0;
 g.traverse(obj=>{if(!obj.isMesh)return;meshes.push(obj);const geo=obj.geometry,l=geo.attributes.position.count;n+=l;m+=geo.index?geo.index.count:l});
 const pos=new Float32Array(3*n),nor=new Float32Array(3*n),clr=new Float32Array(3*n),idx=new Uint32Array(m),kinds=new Uint8Array(n);
 const v=new V(),mat=new T.Matrix4(),norm=new T.Matrix3();let base=0,k=0;
 for(const mesh of meshes){
  const geo=mesh.geometry,{position,normal,color}=geo.attributes,tint=mesh.userData.tint;
  kinds.fill(mesh.userData.finish,base,base+position.count);
  mat.multiplyMatrices(inv,mesh.matrixWorld);norm.getNormalMatrix(mat);
  let root=mesh;
  while(root!==g&&!root.userData.act)root=root.parent;
  const act=root.userData.act;
  if(!geo.boundingBox)geo.computeBoundingBox();
  const bounds=geo.boundingBox.clone().applyMatrix4(mat);
  const range={bounds,act,start:k,count:geo.index?geo.index.count:position.count};
  ranges.push(range);
  for(let i=0;i<position.count;i++){
   let j=(base+i)*3;v.fromBufferAttribute(position,i).applyMatrix4(mat).toArray(pos,j);
   v.fromBufferAttribute(normal,i).applyNormalMatrix(norm).toArray(nor,j);
   clr[j]=tint.r*(color?color.getX(i):1);clr[j+1]=tint.g*(color?color.getY(i):1);clr[j+2]=tint.b*(color?color.getZ(i):1);
  }
  if(act?.ranges){
   const start=base*3,end=(base+position.count)*3;
   act.ranges.push({start,bloom:mesh.userData.bloom,indexStart:k,indexCount:range.count,original:pos.slice(start,end)});
   bounds.expandByScalar(.244)
  }
  if(geo.index){for(let a of geo.index.array)idx[k++]=a+base}
  else for(let a=0;a<position.count;a++)idx[k++]=a+base;
  base+=position.count
 }
 const geo=geometry(pos,idx,clr,nor),model=new T.Mesh(geo,clay);
 if(g===land)geo.attributes.position.setUsage(T.DynamicDrawUsage);
 geo.setAttribute('finishId',new T.BufferAttribute(kinds,1));
 if(g===land||ranges.some(r=>r.act)){
  model.userData.ranges=ranges;geo.computeBoundingBox();geo.computeBoundingSphere();targets.push(model)
 }
 g.clear();g.add(model);model.castShadow=cast;model.receiveShadow=receive;return model
}
function geometry(pos,idx,clr,nor){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(new T.Uint32BufferAttribute(idx,1));
 if(clr)geo.setAttribute('color',new T.Float32BufferAttribute(clr,3));
 if(nor)geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));else geo.computeVertexNormals();
 return geo
}
function ball(p,c,x,y,z,rx,ry=rx,rz=rx,q=0){
 const s=q||((rx+ry+rz)<.33?10:(rx+ry+rz)<1?16:28);
 return piece(p,cache('s'+s,()=>new T.SphereGeometry(1,s,Math.ceil(s*.71))),c,x,y,z,rx,ry,rz)
}
function box(p,c,x,y,z,w,h,d,r=.04,q=2){
 r=min(w/2,h/2,d/2,r*.74);
 const geo=cache(['b',w,h,d,r,q].join(),()=>{
  let g=new T.BoxGeometry(1,1,1,2*q+1,2*q+1,2*q+1);
  const {position:a,normal:b}=g.attributes,half=.5/(2*q+1),v=new V(),u=new V();
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i);u.set(Math.sign(v.x),Math.sign(v.y),Math.sign(v.z));
   v.addScaledVector(u,-half);if(v.length()<1e-6)v.fromBufferAttribute(b,i);else v.normalize();
   a.setXYZ(i,(w*.5-r)*u.x+r*v.x,(h*.5-r)*u.y+r*v.y,(d*.5-r)*u.z+r*v.z);b.setXYZ(i,v.x,v.y,v.z)
  }
  return g
 });
 return piece(p,geo,c,x,y,z)
}
function tube(p,c,points,r,loop=false,seg=0,sides=8){
 const path=new T.CatmullRomCurve3(points.map(a=>new V(...a)),loop);
 return piece(p,new T.TubeGeometry(path,seg||points.length*3,r,sides,loop),c)
}
function beam(p,c,a,b,r,top=r,q=12){
 const from=new V(...a),to=new V(...b),mid=from.clone().lerp(to,.5),dir=to.sub(from);
 const t=piece(p,cache(['c',top/r,q].join(),()=>new T.CylinderGeometry(top/r,1,1,q)),c,...mid.toArray(),r,dir.length(),r);
 t.quaternion.setFromUnitVectors(new V(0,1,0),dir.normalize());return t
}
function rail(p,c,a,b,w,d=w,r=.025){
 const v=new V(...a),t=new V(...b),mid=v.clone().lerp(t,.5),dir=t.sub(v);
 const q=box(p,c,...mid.toArray(),w,dir.length(),d,r);
 q.quaternion.setFromUnitVectors(new V(0,1,0),dir.normalize());return q
}
function ring(p,c,x,y,z,r,t,flat=false,n=36){
 const m=piece(p,cache(['t',r,t,n].join(),()=>new T.TorusGeometry(r,t,10,n)),c,x,y,z);if(flat)m.rotation.x=PI/2;return m
}
// Each loop can follow a different outline. Winding runs from the foot to the top.
function loft(p,prof,fn,n=80,reverse=false){
 const pos=[],idx=[],clr=[];
 prof.forEach(([s,y,c],j)=>{
  let hue=col(c);
  for(let i=0;i<n;i++){
   const a=i*TAU/n,v=fn(a,s,y,j);pos.push(...v);clr.push(hue.r,hue.g,hue.b);
   if(!j)continue;
   let u=(j-1)*n+i,k=(j-1)*n+(i+1)%n;
   if(reverse)idx.push(u,k,u+n,k,k+n,u+n);else idx.push(u,u+n,k,k,u+n,k+n)
  }
 });
 return piece(p,geometry(pos,idx,clr),0xffffff)
}
function lathe(p,x,y,z,prof,n=36){
 let m=loft(p,prof,(a,r,h)=>[cos(a)*r,h,sin(a)*r],n);m.position.set(x,y,z);return m
}
function pill(p,c,x,y,z,r,h){
 let s=min(r*.29,h*.30,.047);
 return lathe(p,x,y,z,[[.0001,-h/2,c],[r-s,-h/2,c],[r-s*.24,-h/2+s*.24,c],[r,-h/2+s,c],[r,h/2-s,c],[r-s*.24,h/2-s*.24,c],[r-s,h/2,c],[.0001,h/2,c]],24)
}
function frontDisk(p,c,x,y,z,r,h){const o=pill(p,c,x,y,z,r,h);o.rotation.x=PI*.5;return o}
const G=.86,cream='#ffecbc',white='#fff8df',wood='#b36a39',oak='#d38440',lightWood='#efa956',dark='#84492b',teal='#55a889',glass='#486f73',red='#f0573f',gold='#ffbf39',green='#69ae41';
const coastGLSL='1.0+.038*sin(3.0*a+.25)+.033*sin(5.0*a-1.35)+.019*cos(8.0*a+.5)+.011*sin(11.0*a-2.0)';
const coast=a=>1+.038*sin(3*a+.25)+.033*sin(5*a-1.35)+.019*cos(8*a+.5)+.011*sin(11*a-2);
function edge(a,s,y){let r=coast(a)*s;return [6.47*r*cos(a),y,5.15*r*sin(a)]}
// A single continuous surface. Only the pigment changes where turf meets sand.
const waterLevel=.286, turf='#b9d958',sand='#ffda95';
// A C1 sand ramp, no lip, vertical sidewall or separate underwater skirt.
function coastalHeight(s){
 const span=1.004-.825, h=G-waterLevel, m=.31;
 if(s>=1.004)return waterLevel-(s-1.004)*m*h/span;
 const t=clip((s-.825)/span,0,1);
 return waterLevel+h*(1-t)*(1+t+(m-2)*t*t)
}
function terrain(x,z){
 let a=Math.atan2(z/5.15,x/6.47);
 return coastalHeight(Math.hypot(x/6.47,z/5.15)/coast(a))
}
const profile=[];
for(let j=0;j<=51;j++){
 const s=j<12?1.004+.245*((12-j)/12)**1.65:1.004-.194*(j-12)/39;
 profile.push([s,coastalHeight(s),sand])
}
const shore=loft(land,profile,edge,224);
shore.userData.finish=4;
const pigment=shore.geometry.attributes.color;
for(let j=0;j<profile.length;j++){
 const s=profile[j][0];
 for(let i=0;i<224;i++){
  let a=i*TAU/224,shift=.013*sin(a*9+.3)+.009*cos(a*17)+.004*sin(a*26-.3);
  let t=T.MathUtils.smoothstep(s,.837+shift,.915+shift);
  const c=col(turf).lerp(col(sand),t);
  const wet=T.MathUtils.smoothstep(s+.004*cos(19*a),.944,1.012);
  c.lerp(col('#eddbac'),wet).lerp(col('#70d9d4'),T.MathUtils.smoothstep(s,.999,1.085));
  pigment.setXYZ(j*224+i,c.r,c.g,c.b)
 }
}
const pondX=2.38,pondZ=1.78;
 // Height-limited ambient shade under low objects. Store only the scalar occlusion.
 const aoGrid=512,shadeField=new Uint8Array(aoGrid*aoGrid).fill(255);
 function shade(x,z,rx,rz,opacity,yaw=0){
  const m=aoGrid/16,c=cos(yaw),s=sin(yaw),r=max(rx,rz)*m*1.6;
  const u=(x+8)*m,v=(z+8)*m;
  for(let j=max(0,Math.floor(v-r));j<min(aoGrid,v+r);j++)for(let i=max(0,Math.floor(u-r));i<min(aoGrid,u+r);i++){
   const dx=(i+.5-u)/m,dz=(j+.5-v)/m;
   const h=((dx*c-dz*s)/rx)**2+((dx*s+dz*c)/rz)**2;
   let k=j*aoGrid+i;
   shadeField[k]=max(91,Math.round(shadeField[k]*(1-opacity*Math.exp(-2.25*h))))
  }
 }
 shade(-1.32,-1.12,2.572,2.172,.715,-.425);
 shade(2.734,-2.017,1.63,1.643,.746);
 shade(-.57,1.826,.346,.352,.513);
 shade(2.556,1.786,.4,.467,.293);
 shade(3.054,1.434,.235,.236,.253);
 shade(1.717,1.004,.35,.346,.236);
 shade(3.25,2.309,.397,.354,.274);
 shade(-.618,4.145,1.059,.754,.217,-.174);
function pondEdge(a,s,y){let r=s*(1+.084*sin(3*a-.6)+.055*cos(4*a+.2)+.031*sin(6*a));return [pondX+r*(1.76*cos(a)-.41*sin(a)),y,pondZ+r*(1.25*sin(a)+.08*cos(a))]}
function outline(fn,n,s){return Array.from({length:n},(_,i)=>{let [x,y,z]=fn(i*TAU/n,s,G);return new T.Vector2(x,z)})}
const outer=outline(edge,224,.81),inner=outline(pondEdge,112,1.055);
const grassTop=geometry([...outer,...inner].flatMap(v=>[v.x,G,v.y]),T.ShapeUtils.triangulateShape(outer,[inner]).flatMap(t=>t.reverse()));
piece(land,grassTop,'#b9d958');
loft(land,[[1.055,G,'#b9d958'],[.996,G-.001,'#b5d65c'],[.967,.839,'#a6ca52'],[.95,.80,'#99b449'],[.94,.753,'#98b646'],[.926,.72,'#c19f54'],[.899,.683,'#ffdb90'],[.86,.663,'#ffdaa0'],[.001,.65,'#76cdcc']],pondEdge,112);
loft(land,[[.001,.717,'#49babd'],[.42,.717,'#49c7c8'],[.72,.717,'#67d6ce'],[.85,.717,'#8edfc9'],[.936,.717,'#b3f2d6']],pondEdge,112,true);


// Cottage, framed windows and cut timber
function circleWindow(p,x,y,z,r){
 const b=r*.132;
 frontDisk(p,'#a05a2b',x,y,z,r+b*1.13,.047);
 frontDisk(p,'#4a6664',x,y,z+.024,r,.019);
 ring(p,'#d88b42',x,y,z+.0396,r,b);
 ring(p,'#ffcf78',x,y,z+.041,r*.885,b*.28);
 for(let i=0;i<2;i++)box(p,cream,x,y,z+.05,i?b*.854:1.81*r,i?1.81*r:b*.854,.03,.0114)
}
function archShape(w,h,foot=.054){
 const s=new T.Shape(),r=w/2;
 s.moveTo(-r+foot,0);s.lineTo(r-foot,0);s.quadraticCurveTo(r,0,r,foot);
 s.lineTo(r,h-r);s.absarc(0,h-r,r,0,PI,false);s.lineTo(-r,foot);
 s.quadraticCurveTo(-r,0,-r+foot,0);s.closePath();return s
}
function extrude(p,s,c,x,y,z,d,r=.023){
 return piece(p,new T.ExtrudeGeometry(s,{depth:d,bevelThickness:r,bevelSize:r,bevelSegments:4,curveSegments:16}),c,x,y,z)
}
function arch(p,c,x,y,z,w,h,d){return extrude(p,archShape(w,h),c,x,y,z,d,min(w*.061,.021))}
function archFrame(p,c,x,y,z,w,h,d,t,b){
 const outer=archShape(w,h,.07),inner=archShape(w-t*2,h-t*2,.046);
 for(const crv of inner.curves){
  for(const key of ['v0','v1','v2'])if(crv[key])crv[key].y+=t;
  if('aY' in crv)crv.aY+=t
 }
 outer.holes.push(inner);
 return extrude(p,outer,c,x,y,z,d,b)
}

const petals=['#ff674f','#fffbe4','#ffc52f','#ffa1ad','#ff796e','#fff7ea'];
function daisy(p,x,y,z,c,size=1,tilt=.38){
 const f=group(p,x,y,z,rand(-.6,.6));f.rotation.x=-tilt;f.scale.setScalar(size);
 if(!p.userData.act?.ranges)movingPlant(f,'flower',f.localToWorld(new V()).y-.136);
 for(let i=0;i<5;i++){
  let a=TAU*i/5;
  ball(f,c,.064*cos(a),.064*sin(a),0,.063,.053,.047,10).rotation.z=a
 }
 ball(f,c==='#ffc52f'?'#de771e':'#ffbf24',0,0,.03,.046,.046,.036,8)
}
// Rear windowsill. Move the assembled lock into world space so the wheels
// can rotate independently without rebuilding the static island.
const lockAction={type:'lock'}, tumblers=[], lockStep=TAU/10;
let lockRig,lockOrigin,lockCenter,lockYaw;
function roundedPlate(w,h,r){
 const p=new T.Shape(),x=w/2,y=h/2;
 p.moveTo(-x+r,-y);p.lineTo(x-r,-y);p.quadraticCurveTo(x,-y,x,-y+r);
 p.lineTo(x,y-r);p.quadraticCurveTo(x,y,x-r,y);
 p.lineTo(-x+r,y);p.quadraticCurveTo(-x,y,-x,y-r);
 p.lineTo(-x,-y+r);p.quadraticCurveTo(-x,-y,-x+r,-y);
 return p
}
function insetMark(parent,i){
 // Silhouette-shaped recesses let the darker wood show through the face.
 const panel=new T.Shape(),s=new T.Path();
 panel.absarc(0,0,.108,0,TAU,false);
 if(i===0){
  s.moveTo(-.077,.012);s.quadraticCurveTo(-.056,-.005,-.02,.008);
  s.bezierCurveTo(-.059,.091,.057,.093,.05,.042);
  s.lineTo(.084,.029);s.quadraticCurveTo(.077,.014,.047,.009);
  s.bezierCurveTo(.078,-.044,.032,-.066,-.014,-.059);
  s.quadraticCurveTo(-.073,-.052,-.077,.012)
 }else if(i===1){
  for(let k=0;k<10;k++){
   const a=PI*.5-k*PI/5,r=k%2?.043:.086;
   s[k?'lineTo':'moveTo'](r*cos(a),r*sin(a))
  }
 }else{
  s.moveTo(-.014,-.076);s.lineTo(-.014,-.036);
  s.bezierCurveTo(-.09,-.053,-.101,.025,-.055,.037);
  s.bezierCurveTo(-.052,.101,.05,.101,.052,.036);
  s.bezierCurveTo(.107,.017,.082,-.055,.015,-.037);
  s.lineTo(.015,-.076)
 }
 s.closePath();panel.holes.push(s);
 frontDisk(parent,'#753b21',0,0,0,.126,.023);
 frontDisk(parent,'#61331f',0,0,.014,.111,.009);
 ring(parent,'#f7bf63',0,0,.015,.116,.007,false,48);
 extrude(parent,panel,'#ffc877',0,0,.018,.009,.0025).userData.finish=2;
 if(i===0){
  frontDisk(parent,'#ffd995',.022,.043,.02,.007,.004);
  tube(parent,'#bb773d',[[-.049,-.017,.02],[-.027,-.034,.02],[.002,-.022,.02]],.004,false,9,6)
 }
 if(i===2)tube(parent,'#b27543',[[0,-.049,.02],[0,-.017,.02],[-.017,.005,.02]],.004,false,6,5)
}
function makeDrum(x,index){
 const q=tag(group(lockRig,x,.239,.086),lockAction);
 const r=.213,hub=group(q);hub.rotation.z=-PI/2;
 lathe(hub,0,0,0,[[.001,-.131,dark],[.192,-.131,wood],[r,-.125,'#a96332'],[r,-.117,'#d58843'],
  [r,-.11,'#ffe2aa'],[r,-.101,'#e8b673'],[r,-.095,'#ffebc1'],[r,.095,'#ffebc1'],[r,.101,'#e8b673'],
  [r,.11,'#ffe2aa'],[r,.117,'#d58843'],[r,.125,'#a96332'],[.192,.131,wood],[.001,.131,dark]],100);
 // Rounded, solid strokes lie on the cylinder, including the initial dash.
 const paths=[
  [[-22,0],[22,0]],
  [[-17,26],[4,40],[4,-39]],
  [[-23,20],[-16,36],[2,41],[19,33],[22,15],[10,-3],[-20,-32],[-22,-40],[24,-40]],
  [[-21,31],[-6,41],[13,39],[22,24],[17,9],[-5,1],[14,-2],[24,-16],[20,-32],[5,-41],[-14,-38],[-24,-27]],
  [[13,-40],[13,39],[-25,-13],[26,-13]],
  [[21,40],[-17,40],[-22,5],[-5,11],[13,8],[24,-7],[21,-28],[6,-40],[-13,-38],[-22,-30]],
  [[19,36],[1,40],[-17,27],[-24,1],[-22,-21],[-10,-38],[9,-40],[22,-28],[23,-10],[12,3],[-4,5],[-21,-5]],
  [[-24,40],[24,40],[-10,-40]],
  [[0,0],[-19,11],[-20,29],[-10,39],[9,40],[20,29],[19,12],[0,0],[-21,-12],[-23,-29],[-12,-40],[9,-41],[23,-30],[22,-13],[0,0]],
  [[-18,-37],[0,-40],[17,-26],[24,0],[21,23],[10,38],[-8,40],[-22,28],[-23,9],[-12,-3],[4,-5],[21,6]]
 ];
 const ink='#542f21';
 paths.forEach((pts,k)=>{
  const cell=group(q);cell.rotation.x=-k*lockStep;
  const line=pts.map(([a,b])=>[a*.00112,r*sin(b*.00113/r),(r+.001)*cos(b*.00113/r)]);
  const stroke=.0085;
  if([0,1,4,7].includes(k)){
   for(let j=1;j<line.length;j++)beam(cell,ink,line[j-1],line[j],stroke,stroke,10);
   for(const pt of line)ball(cell,ink,...pt,stroke,stroke,stroke,10)
  }else{
   tube(cell,ink,line,stroke,false,36,8);
   for(const pt of [line[0],line[line.length-1]])ball(cell,ink,...pt,stroke,stroke,stroke,10)
  }
  const rule=group(cell);rule.rotation.x=-lockStep*.5;
  box(rule,'#c79457',0,0,r,.183,.003,.002,.001,1)
 });
 combine(q);tumblers.push({q,x,index,value:0,goal:0})
}
function lockShelf(win){
 for(const d of [-1,1]){
  rail(win,wood,[d*.465,-.838,.06],[d*.465,-.49,.445],.097,.095);
  box(win,dark,d*.465,-.63,.048,.128,.494,.113,.035)
 }
 box(win,wood,0,-.505,.278,1.54,.13,.587,.05);
 box(win,lightWood,0,-.443,.285,1.604,.075,.616,.038);
 lockRig=tag(group(win,.505,-.404,.367),lockAction);lockRig.scale.setScalar(.848 * 2 / 3 * .4);
 const casing=tag(group(lockRig),lockAction);
 box(casing,wood,0,.367,-.057,1.414,.694,.412,.063,4);
 box(casing,'#804025',0,.038,0,1.485,.076,.58,.035,3);
 box(casing,lightWood,0,.07,0,1.463,.035,.58,.017);
 box(casing,oak,0,.574,.207,1.422,.249,.145,.024,3);
 box(casing,'#884328',0,.709,0,1.467,.054,.59,.025,3);
 box(casing,lightWood,0,.743,0,1.502,.079,.62,.043,4);
 box(casing,'#c77a3b',0,.783,0,1.41,.023,.532,.012,3).userData.finish=2;
 const face=roundedPlate(1.396,.341,.029);
 for(let i=0;i<3;i++){
  const x=(i-1)*.412;
  const cut=roundedPlate(.281,.174,.021);
  for(const c of cut.curves)for(const p of [c.v0,c.v1,c.v2])if(p)p.x+=x;
  face.holes.push(cut);
  const trim=roundedPlate(.3,.193,.029);
  trim.holes.push(roundedPlate(.261,.155,.015));
  extrude(casing,trim,'#884b2b',x,.239,.305,.005,.0036);
  const lip=roundedPlate(.303,.196,.03);
  lip.holes.push(roundedPlate(.29,.183,.027));
  extrude(casing,lip,'#eab16b',x,.239,.308,.002,.001);
  box(casing,'#49291e',x,.239,.157,.35,.296,.1,.02);
  const mark=group(casing,x,.569,.284);insetMark(mark,i);
  makeDrum(x,i);
  for(const d of [-1,1]){
   const tab=new T.Shape();
   tab.moveTo(-.03,0);tab.lineTo(0,.018);tab.lineTo(.03,0);tab.closePath();
   extrude(casing,tab,'#ffe2a3',x,.239+d*.12,.307,.004,.002).rotation.z=d>0?0:PI
  }
 }
 const fascia=extrude(casing,face,'#b26938',0,.239,.209,.084,.011);
 fascia.userData.finish=2;
 box(casing,'#844525',0,.43,.239,1.421,.022,.12,.009);
 box(casing,lightWood,0,.425,.296,1.404,.012,.015,.006);
 for(const d of [-1,1]){
  box(casing,'#347e71',d*.653,.383,.287,.083,.637,.048,.016);
  box(casing,'#4b9b85',d*.653,.788,0,.085,.025,.555,.009);
  for(const y of [.121,.651]){
   frontDisk(casing,'#914a25',d*.653,y,.313,.026,.011);
   ball(casing,'#ffcb65',d*.653,y,.321,.022,.022,.012)
  }
  for(const z of [-.218,.218])ball(casing,gold,d*.653,.801,z,.019,.009,.019);
 }
 combine(casing);
 scene.attach(lockRig);
 lockOrigin=lockRig.position.clone();lockCenter=lockRig.localToWorld(new V(0,.387,.234));
 const dir=lockRig.getWorldDirection(new V());lockYaw=Math.atan2(dir.x,dir.z)
}

// A recessed grain outlet above an open wooden trough.
function grainHatch(q){
 const iron='#5d6260';
 arch(q,dark,0,.54,.766,.87,.828,.104);
 arch(q,'#47271b',0,.589,.896,.739,.71,.016);
 archFrame(q,oak,0,.529,.9,.876,.843,.067,.086,.023);
 archFrame(q,lightWood,0,.591,.939,.736,.696,.021,.031,.008);
 for(const side of [-1,1]){
  frontDisk(q,iron,side*.397,.878,.981,.032,.024);
  rail(q,wood,[side*.276,.775,.915],[side*.32,.58,1.314],.077,.133);
  box(q,iron,side*.238,1.147,1.008,.085,.115,.071,.02)
 }
 const flap=group(q,0,1.149,.997);flap.rotation.x=-.214;
 for(let i=0;i<3;i++)box(flap,i%2?oak:lightWood,0,0,.067+i*.127,.81,.058,.125,.021);
 box(flap,wood,0,-.006,.437,.846,.077,.071,.026);
 rail(q,'#bc6e37',[0,.692,.945],[0,.508,1.335],.59,.079);
 const bin=group(q,0,0,1.325);
 for(const s of [-1,1]){
  for(const a of [-1,1])box(bin,dark,.469*s,.136,a*.146,.12,.288,.127,.033);
  box(bin,oak,.633*s,.349,0,.087,.344,.598,.036);
  box(bin,wood,0,.318,.292*s,1.324,.228,.076,.028);
  box(bin,lightWood,0,.458,.292*s,1.392,.089,.091,.028);
  box(bin,iron,.465*s,.34,.34,.068,.302,.026,.01);
  for(const y of [.243,.433])frontDisk(bin,gold,.465*s,y,.363,.019,.014)
 }
 box(bin,wood,0,.195,0,1.261,.097,.583);
 const p=bin.localToWorld(new V());shade(p.x,p.z,.932,.53,.53)
}
function windowBox(p,x,y,z,w=1,shutters=true,shelf=false){
 const win=group(p,x,y,z);win.scale.setScalar(w);
 // The glass sits behind a continuous bevel around a real opening.
 arch(win,'#69412a',0,-.469,-.015,.901,1.046,.032);
 arch(win,glass,0,-.426,.016,.767,.968,.023);
 archFrame(win,oak,0,-.481,.032,.918,1.077,.0594,.0714,.0228);
 archFrame(win,'#ffcf7c',0,-.416,.05,.771,.946,.0282,.033,.0096);
 box(win,cream,0,.021,.061,.0342,.872,.0348,.014);
 box(win,cream,0,.064,.062,.706,.0342,.0354,.014);
 if(shutters)for(let d of [-1,1]){
  const f=group(win,d*.604,0,.06,.257*d);
  box(f,'#388b78',0,-.042,0,.259,.8,.0696,.044,3);
  for(let i=-1;i<=1;i++)box(f,'#69b59a',0,i*.224-.046,.0276,.246,.212,.0516,.026,3).rotation.x=-.096;
 }
 if(shelf){
  // Advance the same flower seed sequence to keep the rest of the garden unchanged.
  for(let j=0;j<9*5;j++)rand();
  lockShelf(win);return
 }
 box(win,lightWood,0,-.456,.148,shutters?1.403:1.043,.134,.277,.06);
 box(win,'#b86036',0,-.561,.296,1.061,.245,.315,.09,4);
 box(win,'#df824a',0,-.462,.296,1.118,.116,.345,.056,3);

 for(let i=0;i<9;i++){
  let dx=-.452+i*.113;
  ball(win,pick(['#518f38','#649e3d','#8ac73a']),dx,-.349,.31,.135,.122,.11,12);
  daisy(win,dx,-.31+rand(-.048,.07),.428,pick(petals),rand(.52,.86))
 }
}
const house=tag(group(land,-1.32,G,-1.12,-.425),smokeAction);
// Rounded, honey-coloured wooden shell. The gable nests underneath the roof.
box(house,'#b76836',0,.139,0,3.288,.299,2.665,.128,4);
const wallShape=new T.Shape();
wallShape.moveTo(-1.439,.227);wallShape.lineTo(1.439,.227);
wallShape.lineTo(1.439,2.083);wallShape.lineTo(.308,3.353);
wallShape.quadraticCurveTo(0,3.669,-.308,3.353);
wallShape.lineTo(-1.439,2.083);wallShape.closePath();
extrude(house,wallShape,'#ffe1aa',0,0,-1.122,2.244,.155);
for(let s of [-1,1]){
 box(house,'#e9a052',0,.277,s*1.225,3.045,.155,.173,.075,3);
 for(let z of [-.983,0,.983]){
  box(house,'#b56633',s*1.629,2.115,z,.461,.216,.234,.085,3)
 }
 for(let d of [-1,1]){
  box(house,'#e8a355',s*1.472,1.154,d*1.147,.236,1.968,.252,.096,3)
 }
}
for(let dir of [-1,1]){
 const panel=group(house,0,0,dir*1.27,dir<0?PI:0);
 circleWindow(panel,0,2.608,.042,.279);
 if(dir===1){
  const door=redDoor={type:'door'};
  const leaf=swingLeaf(panel,-1.098,.317,.111,door);
  const jamb=tag(group(panel),door);
  arch(jamb,'#593329',-.664,.219,.003,1.148,1.82,.0306);
  arch(jamb,'#82452b',-.664,.298,.037,.901,1.617,.007);
  arch(leaf,'#28695f',-.664,.359,.052,.84,1.564,.022);
  arch(leaf,'#51b59c',-.664,.359,.072,.832,1.558,.012);
  archFrame(jamb,'#cf7536',-.664,.212,.0468,1.16,1.843,.063,.0864,.0252);
  archFrame(jamb,'#ffcb72',-.664,.299,.0786,.982,1.667,.03,.0438,.0144);
  circleWindow(leaf,-.664,1.341,.109,.174);
  const inside=group(leaf,-.664,0,.029,PI);
  circleWindow(inside,0,1.341,0,.164);
  frontDisk(inside,dark,-.253,.853,.008,.076,.03);
  ball(inside,gold,-.253,.853,.054,.065);
  frontDisk(leaf,dark,-.411,.853,.116,.082,.032);
  ball(leaf,'#ffc544',-.411,.853,.167,.076);
  windowBox(panel,.696,1.212,0,.935,true);
  box(panel,'#d08a41',-.664,.193,.343,1.34,.267,.601,.104,4);
  box(panel,'#ffc873',-.664,.264,.334,1.378,.149,.621,.073,4);
  box(panel,'#efaa5b',-.664,.108,.709,1.521,.215,.401,.098,4);
  const lantern=group(panel,-1.373,1.462,.165);
  box(lantern,wood,0,.18,-.03,.091,.101,.281);
  pill(lantern,'#ffdc64',0,.004,.079,.103,.294);
  for(let d of [-1,1])pill(lantern,dark,0,.14*d,.076,.133,.078)
 }else windowBox(panel,0,1.213,0,1.168,true,true);
 windowBox(group(house,dir*1.583,0,.04,dir*PI/2),0,1.20,0,1,true)
}
// Bend one filleted solid around the ridge. The normal follows the same arc as the thickness.
function curvedRoof(parent,height,span,depth,thickness,radius,bend,angle,color){
 radius*=.57;
 const half=[span,thickness,depth], axes=[],pos=[],nor=[],idx=[];
 for(let k=0;k<3;k++){
  const core=half[k]-radius,axis=[];
  for(let j=0;j<5;j++)axis.push(-half[k]+radius*j/5);
  const count=k===0?112:k===2?20:1;
  for(let j=0;j<=count;j++)axis.push(core*(2*j/count-1));
  for(let j=1;j<=5;j++)axis.push(core+radius*j/5);
  axes.push(axis)
 }
 for(let k=0;k<3;k++)for(let sign of [-1,1]){
  let l=(k+1)%3,m=(k+2)%3,u=axes[l],v=axes[m];
  for(let i=0;i<u.length;i++)for(let j=0;j<v.length;j++){
   let pt=[],n=[],core=[];
   pt[k]=sign*half[k];pt[l]=u[i];pt[m]=v[j];
   for(let a=0;a<3;a++){
    core[a]=clip(pt[a],radius-half[a],half[a]-radius);
    n[a]=pt[a]-core[a]
   }
   const scale=Math.hypot(...n);
   for(let a=0;a<3;a++)n[a]/=scale;
   let [s,h,z]=core.map((o,index)=>o+radius*n[index]);
   let th=clip(s/bend,-angle,angle),ex=s-bend*th,ct=cos(th),st=sin(th);
   const ripple=.048*(1-(z/depth)**2)*min(1,span);
   pos.push((bend+h)*st+ex*ct,height-bend+(bend+h)*ct-ex*st+ripple,z);
   nor.push(ct*n[0]+st*n[1],ct*n[1]-st*n[0],n[2]);
   if(i&&j){
    let q=pos.length/3-1,r=q-v.length;
    if(sign>0)idx.push(r-1,q-1,q,r-1,q,r);
    else idx.push(r-1,q,q-1,r-1,r,q)
   }
  }
 }
 const roof=piece(parent,geometry(pos,idx,null,nor),color);roof.userData.finish=1;return roof
}
curvedRoof(house,3.831,2.578,1.675,.242,.218,.715,.843,'#f4593f');
const chimney=group(house,.79,3.47,-.772);
box(chimney,'#d67b48',0,-.012,0,.522,1.531,.53,.126,4);
box(chimney,'#f09d62',0,.552,0,.571,.115,.592,.055,3);
box(chimney,'#ffce84',0,.76,0,.673,.251,.665,.116,4);
box(chimney,'#8e4a36',0,.887,0,.384,.029,.385,.014);
const dormer=group(house,1.001,0,.477,PI/2);
const facade=new T.Shape();
facade.moveTo(-.331,2.689);facade.lineTo(.331,2.689);facade.lineTo(.331,3.421);
facade.lineTo(.057,3.764);facade.quadraticCurveTo(0,3.821,-.057,3.764);
facade.lineTo(-.331,3.421);facade.closePath();
extrude(dormer,facade,'#ffe3a7',0,0,-.319,.823,.073);
curvedRoof(dormer,3.846,.693,.631,.115,.105,.228,.82,'#ffb333');
circleWindow(dormer,0,3.334,.574,.176);
box(dormer,wood,0,3.062,.592,.856,.104,.214,.054,4);
// A creeping plant follows the bend of the roof rather than a flat plane.
function tilePoint(x,z){
 const ridge=.957, transition=ridge*sin(.843),run=max(0,abs(x)-transition);
 const y=3.116+sqrt(ridge*ridge-min(x*x,transition*transition))-run*Math.tan(.843);
 return [x,y+.048*(1-(z/1.675)**2)+.027,z]
}
function sprig(pts){
 const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>new V(x,0,z)));
 const spine=[];
 const count=Math.ceil(curve.getLength()/.143);
 for(let i=0;i<=count;i++){
  let u=i/count,{x,z}=curve.getPointAt(u),[dx,h,dz]=tilePoint(x,z);
  spine.push([dx,h,dz]);
  const stem=group(house,x,h,z);
  stem.rotation.z=-Math.asin(clip(x/.957,-.746,.746));
  for(let d of [-1,1]){
   const leaf=group(stem,0,.025,0,(d*1.37+i*.832)+(i%2)*.697);
   const r=(.145+.024*sin(i*7+d))*(1.-.49*u);
   ball(leaf,['#619623','#7eae2d','#a3c92d','#579435'][(i+(d+1))%4],r*.573,.035,0,r,.041,r*.581,15).rotation.z=.366
  }
  if(i%4===2)ball(stem,'#ffb32f',.046,.124,.069,.062)
 }
 tube(house,'#629339',spine,.019)
}
sprig([[.512,-.663],[.287,-.68],[.12,-.37],[-.14,-.198],[-.238,.184],[-.546,.535]]);
sprig([[.261,-.63],[.377,-.264],[.485,.064],[.324,.385],[.52,.844],[.785,1.054]]);
sprig([[.602,-.519],[.799,-.416],[1.044,-.39],[1.182,-.237],[1.419,-.31]]);
// Glazed earthenware cat dish and small pieces of kibble.
{
 const x=-1.603,z=.913,dish=tag(group(land,x,G,z,-.32),bowlAction);
 kibbleGroup=tag(group(scene,x,G,z,-.32),bowlAction);
 shade(x,z,.532,.507,.58);
 const glaze='#3ea89b',ivory='#fff0ce';
 lathe(dish,0,0,0,[[.001,0,dark],[.285,0,'#23665d'],[.324,.012,'#257c6d'],[.339,.031,glaze],
  [.337,.059,glaze],[.293,.187,glaze],[.296,.209,ivory],[.297,.224,ivory],[.284,.238,ivory],
  [.253,.238,ivory],[.24,.223,ivory],[.229,.155,'#e1ac72'],[.205,.125,'#98552c'],[.001,.114,dark]],56);
 ring(dish,'#f8be6b',0,.055,0,.338,.011,true);
 const pad=group(dish,0,.132,.319);pad.rotation.x=-.315;
 ball(pad,ivory,0,-.018,0,.043,.027,.011);
 for(const d of [-1,0,1])ball(pad,ivory,d*.036,.025-.011*abs(d),0,.013,.017,.009);
 for(let i=0;i<37;i++){
  const a=i*2.399,r=.204*sqrt(i/36);
  const kibble=ball(kibbleGroup,['#9c4d26','#c57433','#a95d2e','#e09440'][i%4],r*cos(a),.244-.041*(r/.204)**2+.008*cos(5*a),r*sin(a),.043,.031,.037,10);
  kibble.rotation.set(.3*cos(i),a,.36*sin(i))
 }
 combine(kibbleGroup);kibbleGroup.visible=false
}
const flue=chimney.localToWorld(new V(0,.886,0));

// Mill and rotating sail frame
const mill=tag(group(land,2.734,G,-2.017,.097),millAction);
lathe(mill,0,0,0,[[.001,0,wood],[.95,0,wood],[.953,.17,'#b97442'],[.924,.234,'#d49352'],[.889,.26,'#ffe1a0'],[.819,1.25,cream],[.721,2.39,'#fff0cb'],[.66,3.279,'#ffe4b2'],[.001,3.29,cream]],64);
for(const [y,r,h,c] of [[.239,.946,.121,lightWood],[1.624,.834,.12,wood],[1.715,.81,.08,lightWood],[3.08,.815,.19,wood],[3.17,.929,.133,cream]])pill(mill,c,0,y,0,r,h);
for(let i=0;i<12;i++){
 const q=group(mill,0,0,0,i*TAU/12);box(q,wood,0,2.953,.676,.105,.28,.09,.02);
 if(i%3===0){
  circleWindow(q,0,2.34,.716,.173);
  if(i===6)grainHatch(q);
  else if(i===0){
   const door={type:'door'};
   const leaf=swingLeaf(q,-.281,.184,.958,door);
   const jamb=tag(group(q),door);
   arch(jamb,'#633527',0,.062,.883,.682,1.219,.04);
   arch(leaf,'#45ab90',0,.185,.927,.521,1.023,.0168);
   archFrame(jamb,'#df914c',0,.05,.921,.708,1.227,.039,.0486,.0156);
   ball(leaf,gold,.153,.53,.982,.049);
   const inside=group(leaf,0,0,.905,PI);
   circleWindow(inside,0,.81,0,.11);
   circleWindow(leaf,0,.81,.965,.119);
   ball(inside,gold,-.153,.53,.026,.046);
   box(q,lightWood,0,.079,1,.824,.155,.292,.071,4)
  }else circleWindow(q,0,.982,.842,.185)
 }
}
lathe(mill,0,0,0,[[.01,3.207,'#8f3d2b'],[.924,3.205,'#963427'],[.975,3.251,'#c53629'],[.978,3.308,'#e74733'],[.86,3.416,'#fb6040'],[.744,3.619,'#f34930'],[.61,3.789,'#f85a3f'],[.462,3.929,'#ff7251'],[.232,4.078,'#f9623e'],[.081,4.176,'#d7432f'],[.001,4.19,red]],56).userData.finish=1;
ball(mill,gold,0,4.178,0,.128);
const hub=mill.localToWorld(new V(0,3.138,1.242)), rotor=group(scene,...hub.toArray(),.097),wheel=group(rotor);
frontDisk(mill,dark,0,3.138,.997,.173,.613);
pill(mill,'#bc6e37',0,1.63,0,1.019,.136);
ring(mill,lightWood,0,1.677,0,.994,.055,true,48);
ring(mill,wood,0,2.013,0,.945,.042,true,48);
for(let i=0;i<18;i++){
 const post=group(mill,0,0,0,i*TAU/18);
 box(post,'#d48950',0,1.833,.938,.062,.361,.062,.018,1);
}
for(let i of [0,1]){
 let entry=group(mill,0,0,0,i*PI);

 box(entry,'#dc9451',0,1.364,.816,.4,.07,.188);
}
for(let i=0;i<4;i++){
  const s=group(wheel);s.rotation.z=i*PI/2;
  if(i===3)spareBlade=s;
 box(s,wood,-.074,.923,.009,.128,1.846,.128,.062,4);
 // One rounded sail with a recessed ivory face and softly rolled ends.
 const sail=new T.Shape();
 sail.moveTo(-.091,.673);sail.quadraticCurveTo(-.091,.562,.026,.562);
 sail.lineTo(.132,.562);sail.quadraticCurveTo(.204,.562,.229,.686);
 sail.lineTo(.433,1.826);sail.quadraticCurveTo(.469,2.01,.275,2.01);
 sail.lineTo(.06,2.01);sail.quadraticCurveTo(-.091,2.01,-.091,1.86);
 sail.closePath();
 extrude(s,sail,'#cb7939',0,0,-.052,.076,.049);
 extrude(s,sail,'#fff2cf',0,.052,.051,.015,.022).scale.set(.921,.957,1);
 extrude(s,sail,'#ffde9e',0,.052,-.107,.013,.021).scale.set(.884,.94,1);
 for(let j=0;j<3;j++){
  let y=.843+j*.433,w=.372+.071*j;
  box(s,'#e9a55a',w*.5-.112,y,.094,w,.052,.031,.014);
  box(s,'#cd844e',w*.5-.112,y,-.127,w,.051,.031,.014)
 }
}
frontDisk(wheel,'#793929',0,0,.11,.27,.135);
frontDisk(wheel,'#ffcc72',0,0,.194,.201,.092);
ball(wheel,'#d94829',0,0,.246,.121,.121,.096);
wheel.remove(spareBlade);
tag(spareBlade,millAction);combine(spareBlade);
tag(wheel,millAction);combine(wheel);
wheel.add(spareBlade);spareBlade.visible=false;


// Plants and the garden
const sway=[],leafPal=[['#66a549','#85b739','#a1d23c','#bbdf43'],['#7da337','#99c536','#b3d63a','#cde844'],['#3f9757','#5fb659','#79c85a','#a3dd58'],['#708c34','#87b53e','#a0ce44','#c3df45']];
function tree(x,z,h,paletteIndex,kind=0,apple=false){
 shade(x,z,h*.333,h*.319,.468);shade(x,z,.473,.456,.532);
 const q=group(scene,x,G-.048,z,rand(-.5,.5));q.scale.setScalar(h/3.4);
 const pal=leafPal[paletteIndex],a=kind?.79:1;
 beam(q,'#9f5530',[0,0,0],[.06,1.93,0],.222,.132);
 for(let i=0;i<4;i++){
  const b=group(q,0,0,0,i*PI/2+.3);
  beam(b,wood,[0,.32,0],[.33,-.018,0],.112,.07);
  beam(b,wood,[0,.862+.1*(i%2),0],[a*.61,1.63,0],.112,.091)
 }
 if(kind===1||!apple){
  // Rounded colour bands circulate around irregular, hand-shaped crowns.
  const rows=[];
  for(let i=0;i<=64;i++){
   let a=PI*i/64,dy=-cos(a),r=pow(sin(a),.808)*(1-.159*dy)*(kind?1.001:1.158);
   let y=2.405+(kind?1.036:.996)*dy;
   let k=y<1.881?0:y<2.257?1:y<2.638?2:3;
   let c=col(pal[1]).lerp(col(pal[k]),.625);
   rows.push([r,y,c])
  }
  loft(q,rows,(a,r,y)=>{
   const organic=r*(1+.079*sin(3*a+y*1.169)+.039*cos(2*a-y));
   return [organic*cos(a)-.128*(y-2.25),y+.047*sin(a*2+.19)*r,organic*sin(a)*.941]
  },54).userData.finish=3

 }else{
  for(let i=0;i<5;i++){
   let t=i*TAU/5+.42;
   ball(q,i%2===0?pal[1]:pal[0],cos(t)*.464,1.993+rand(-.184,.184),sin(t)*.458,.71,.727,.69)
  }
  ball(q,pal[1],-.395,2.429,-.118,.787,.742,.785);
  ball(q,pal[2],.272,2.622,.135,.846,.837,.817);
  ball(q,pal[2],-.261,2.793,.24,.621,.632,.633)
 }
 const action={type:'tree',x,z,at:-20,fruit:[],lastDrop:-20};
 q.updateWorldMatrix(true,true);
 const crowns=q.children.filter(child=>child.isMesh&&child.geometry.type!=='CylinderGeometry');
 for(let i=0;i<12;i++){
  let t=i*2.4,y=rand(1.62,2.79),r=(kind?.872-.32*max(y-2.09,0):1.1-.28*max(y-2.33,0));
  let start=q.localToWorld(new V(2*cos(t),y,2*sin(t)));
  const dir=q.localToWorld(new V(0,y,0)).sub(start).normalize();
  const hit=new T.Raycaster(start,dir,0,1.81*q.scale.x).intersectObjects(crowns,false)[0];
  if(!hit)continue;
  r=2-hit.distance/q.scale.x-.015;
  let fruit=group(q,r*cos(t),y,r*sin(t),PI/2-t);
  if(apple&&i%2===1){
   ball(fruit,'#ff6335',0,0,0,.136,.13,.134);
   ball(fruit,pal[3],.063,.156,0,.092,.039,.048).rotation.z=.55;
   beam(fruit,dark,[0,.096,0],[.019,.192,0],.014,.01,6);
   q.remove(fruit);tag(fruit,action);combine(fruit);
   action.fruit.push({obj:fruit,owner:action,parent:q,home:fruit.position.clone(),rest:fruit.quaternion.clone()})
  }else if(apple&&i%3===0){
   ball(fruit,pal[3],-.064,0,0,.056,.115,.045,10).rotation.z=.68;
   ball(fruit,pal[2],.047,0,0,.058,.093,.053,10).rotation.z=-.66
  }
 }
 if(apple)for(let i=0;i<4;i++){
  const k=group(q,kind?0:.132,3.399,kind?0:.189,i*1.571);
  ball(k,pal[3],.121,.006,0,.216,.053,.096).rotation.z=.433
 }
 tag(q,action);combine(q);
 for(const f of action.fruit)q.add(f.obj);
 sway.push({q,action,phase:rand(0,5),speed:rand(.72,1.18)})
}
tree(-4.319,-1.646,3.739,0,0,true);tree(-5.052,.065,2.527,1,1);
tree(.65,-3.021,3.564,2,1);tree(-2.56,-3.1,2.73,1,1);
tree(4.978,.546,2.491,0,0,false);tree(-4.063,2.003,2.109,2,0);
function bush(x,z,s,k=0,y=G){
 shade(x,z,s*1.123,s*.978,.679);
 const p=group(land,x,y-.02,z,rand(0,TAU));p.scale.setScalar(s);
 let pal=leafPal[k];movingPlant(p,'grass',y).catBush=x===-3.34&&z===1.86;
 for(let i=0;i<5;i++){
  let a=i*TAU/5;
  ball(p,pal[i%2],.312*cos(a),.195,.259*sin(a),.35,.336,.338,16)
 }
 ball(p,pal[2],0,.357,-.048,.447,.401,.457,18);
 for(let i=0;i<6;i++){
  let a=i*2.399;
  ball(p,pal[3],.39*cos(a),.537,.39*sin(a),.085,.062,.068,10)
 }
}
for(let b of [[-4.6,-.82,1,2],[-3.722,-.468,.811,1],[-3.456,-.106,.611,0],[-2.99,-2.694,.743,0],[.554,-2.154,1.221,1],[1.286,-2.439,.81,0],[1.427,-1.633,.614,2],[3.692,-1.676,1.211,1],[4.23,-1.493,.706,2],[4.496,.697,.727,1],[4.724,1.156,.635,2],[-4.846,1.288,.716,1],[-3.34,1.86,.827,1],[-3.872,2.565,.625,0],[-.183,.468,.486,2],[.196,.002,.712,0],[-1.925,-3.133,1.206,0],[.016,-3.637,.831,1],[1.744,-3.046,.716,0],[.296,3.949,.654,1],[.977,3.829,.38,0]])bush(...b)
function fence(points,h=.78) {
 for(let i=0;i<points.length;i++){
  let [x,z]=points[i];shade(x,z,.365,.367,.554);let q=group(land,x,G,z,rand(-.23,.23));q.rotation.z=rand(-.057,.057);
  box(q,oak,0,h*.47,0,.156,h+.039,.159,.077,4);
  box(q,'#efaa5a',0,h*.939,0,.164,.139,.17,.062,4);
  if(i){
   let [xx,zz]=points[i-1],d=Math.hypot(x-xx,z-zz);
   const f=group(land,(x+xx)/2,G,(z+zz)/2,Math.atan2(zz-z,x-xx));
   for(let y of [.32,.706]){
    box(f,'#e8a55d',0,y*h,0,d,.117,.104,.049,3);
    for(let b of [-1,1])ball(f,dark,b*(d/2-.132),y*h,.055,.022,.022,.012,8)
   }
  }
 }
}
fence([[-5.082,.783],[-4.228,.767],[-3.409,1.065],[-2.878,1.642]],.71);
fence([[.541,-.445],[1.251,-.126],[2.052,.02],[2.881,.041],[3.677,-.07],[4.274,-.291]],.657);
fence([[-3.36,-2.844],[-2.458,-3.415],[-1.591,-3.799],[-.567,-3.864],[.216,-3.821]]);
const path=[[-2.486,1.021,.456,.26],[-2.371,1.507,.388,.238],[-2.056,1.942,.441,.252],[-1.554,2.327,.417,.247],[-1.168,2.768,.39,.267],[-.937,3.248,.414,.228],[-.805,3.697,.381,.216]];
// Flush garden path with feathered edges and a handful of pressed pebbles.
const trail=new T.CatmullRomCurve3([new V(-2.28,G,.328),...path.map(([x,z])=>new V(x,G,z)),new V(-.616,G,4.17)]);
const track=[],tint=[],tris=[],bands=[-1.06,-.94,-.72,0,.72,.94,1.06];
for(let i=0;i<=64;i++){
 const t=i/64,q=trail.getPoint(t),tan=trail.getTangent(t),r=.387+.064*cos(6*t)+.022*sin(14*t);
 for(let j=0;j<bands.length;j++){
  let d=bands[j],x=q.x+tan.z*r*d,z=q.z-tan.x*r*d;
  track.push(x,G+.004+.004*(1-d*d),z);
  const c=col('#f9cf87').lerp(col(turf),T.MathUtils.smoothstep(abs(d),.845,1.062));
  tint.push(c.r,c.g,c.b);
  const k=i*bands.length+j;
  if(i&&j)tris.push(k-8,k-1,k,k-8,k,k-7)
 }
}
piece(land,geometry(track,tris,tint),0xffffff);
for(let i=0;i<path.length;i++){
 let [x,z]=path[i],d=i%2?-.255:.25;
 ball(land,'#ffdf9f',x+d,G+.006,z,.073,.021,.044,12).rotation.y=i*1.7;
 ball(land,'#dfa85f',x+d*.74,G+.005,z+.09,.033,.011,.026,10)
}
// Red pillar mailbox with a raised flag
const post=tag(group(land,-.57,G,1.826,-.68),mailAction);
box(post,wood,0,.484,0,.112,1,.134);box(post,lightWood,0,.845,0,.507,.086,.58);
arch(post,'#f3533f',0,.887,-.29,.414,.414,.589);
arch(post,'#592d2c',0,.924,.317,.348,.335,.007);
const mailboxLid=swingLeaf(post,0,.905,.361,mailAction);
arch(mailboxLid,'#b43229',0,.919,.341,.353,.338,.019);
box(mailboxLid,cream,0,1.114,.385,.251,.047,.041);
box(post,gold,.258,1.29,.021,.041,.429,.04);
box(post,'#ffbd40',.258,1.479,-.047,.059,.146,.212);
ball(post,cream,.25,1.086,.023,.067);
function tuft(x,z,h,y=G,c=0,patch=null){
 let q=group(land,x,y,z,rand(0,TAU));
 if(patch)tag(q,patch);else movingPlant(q,"grass",y);
 for(let i=-1;i<=1;i++){
  let leaf=ball(q,c||pick(['#85c03d','#6cb43b','#92c43c']),i*h*.25,h*.389,0,h*.195,h*(i?.478:.617),h*.156,8);
  leaf.rotation.z=i*-.612
 }
}
function flowers(x,z,n,w){
 const patch=group(land),action=movingPlant(patch,"flower",G);action.blooms=[];
 shade(x,z,w*1.496,w*1.196,.28);
 for(let i=0;i<n;i++){
  let a=2.4*i,r=sqrt(i/n)*w,xx=x+r*cos(a),zz=z+r*sin(a)*.724,h=rand(.158,.322);
  tuft(xx,zz,h*.749,G,'#569d37',action);
  action.blooms.push(new V(xx,G+h,zz));
  beam(patch,'#569334',[xx,G,zz],[xx+.02,G+h,zz],.016,.013,6).userData.bloom=i;
  daisy(patch,xx+.02,G+h,zz,pick(petals),rand(.776,1.21),rand(.18,.873));
  for(const petal of patch.children.at(-1).children)petal.userData.bloom=i
 }
}
for(let f of [[-3.788,.35,9,.572],[-3.163,.715,4,.265],[-1.146,.853,3,.147],[-.756,.647,5,.293],[-2.661,2.406,8,.404],[-1.738,3.415,6,.364],[.758,.344,7,.407],[2.146,.393,5,.319],[4.034,.611,8,.427],[3.965,2.232,6,.28],[.45,3.318,9,.445],[1.74,3.45,5,.262],[-.756,-3.428,10,.512],[3.467,-2.384,4,.341]])flowers(...f);
for(let i=0;i<185;i++){
 const a=rand(0,TAU),r=sqrt(rand(.144,.704)),[x,,z]=edge(a,r,0);
 if((x<.18&&x>-3.48&&z<.49)||(x>0&&z>0&&((x-2.38)/2.04)**2+((z-1.78)/1.47)**2<1)||path.some(u=>Math.hypot(x-u[0],z-u[1])<.476))continue;
 if(i%3===0)tuft(x,z,rand(.091,.216));
 else ball(land,pick(['#cce95e','#a4d14c','#edf178']),x,G+.003,z,.07,.014,.043,8)
}
function mushroom(x,z,s){
 let q=group(land,x,G,z);movingPlant(q,"mushroom",G);q.scale.setScalar(s);
 pill(q,cream,0,.126,0,.071,.255);ball(q,red,0,.242,0,.159,.127,.155);
 for(let i=0;i<5;i++)ball(q,white,.107*cos(i*1.26),.328,.107*sin(i*1.26),.031,.022,.031,8)
}
mushroom(-3.119,2.882,1.042);mushroom(-2.878,2.819,.742);mushroom(4.477,1.692,1.092);mushroom(4.24,1.732,.729);


// Bent cattails, stepping stones, and a duck family
function rock(x,y,z,r){
 shade(x,z,r*1.478,r*1.443,.368);
 const q=ball(land,pick(['#c4b8a6','#ddbb98','#c2ad9d','#9ba9a5','#dfcab1']),x,y+.126*r,z,r,r*rand(.669,1.01),r*rand(.695,.984),14);
 q.rotation.set(rand(-.5,.42),rand(0,PI),rand(-.4,.39))
}
for(let [a,r] of [[.31,.176],[.486,.153],[.61,.104],[2.399,.221],[2.663,.181],[2.868,.106],[3.88,.147],[4.142,.213],[5.23,.145],[5.439,.182]]){
 const [x,y,z]=pondEdge(a,1,.803);rock(x,y,z,r)
}
for(let [x,z] of [[.982,1.14],[3.664,.962],[3.797,1.308],[1.028,2.46]]){
 const reeds=group(land),patch=movingPlant(reeds,'grass',.696);
 for(let i=0;i<4;i++){
  let xx=x+rand(-.106,.106),zz=z+rand(-.087,.087),dx=rand(-.167,.167),h=rand(.389,.579);
  beam(reeds,'#839934',[xx,.696,zz],[xx+dx,.726+h,zz],.019,.012,7);
  if(i<2)ball(reeds,'#ae5f2f',xx+dx,.714+h,zz,.05,.143,.047,10).rotation.z=-dx/h;
  tuft(xx,zz,.326,.696,'#73ac3b',patch)
 }
}
function ripple(p,x,y,z,r,c='#ccfff4'){
 let a=rand(.4,1);
 for(let t of [0,PI])tube(p,c,Array.from({length:8},(_,i)=>[x+r*cos(t-a+i*a*.284),y,z+r*.75*sin(t-a+i*a*.284)]),.014,false,12,6)
}
for(let [x,z,r,flower] of [[1.717,1.004,.239,1],[2.113,1.021,.151],[3.25,2.309,.293,1],[2.754,2.542,.191],[1.362,2.035,.216]]){
 let m=piece(land,new T.CylinderGeometry(r,r,.052,29,1,false,rand(0,TAU),5.85),'#73c245',x,.721,z);
 if(flower){
  const lily=group(land);movingPlant(lily,"flower",.716);
  for(let i=0;i<7;i++){
   let k=group(lily,x,.772,z,i*TAU/7);
   ball(k,'#ff94b2',.081,.042,0,.117,.054,.056,10).rotation.z=.621
  }
  ball(lily,gold,x,.856,z,.076)
 }
}
function duck(x,z,s,turn,c){
 const action={type:'duck',at:-30,turn,x,z,s,wings:[]};
 const q=tag(group(scene,x,.724,z,turn),action);q.scale.setScalar(s);action.q=q;ducks.push(action);
 ball(q,c,0,.126,0,.215,.183,.32);
 ball(q,c,0,.343,.171,.192);
 ball(q,'#ff9123',0,.306,.359,.11,.048,.107);
 for(let d of [-1,1]){
  ball(q,'#553529',d*.128,.38,.303,.029);
  const wing=tag(group(q,d*.16,.216,-.026),action);
  ball(wing,c,d*.033,-.054,0,.069,.113,.177);action.wings.push(wing)
 }
 ball(q,c,0,.201,-.249,.119,.066,.146).rotation.x=.58;
 for(const wing of action.wings){q.remove(wing);combine(wing)}
 combine(q);q.add(...action.wings);
 const waves=group(q);ripple(waves,0,.005,0,.425);combine(waves,false,false);
 q.visible=false
}
duck(2.546,1.776,.931,-.791,white);duck(3.054,1.434,.53,-.75,'#ffdc48');
duck(1.92,2.3,.56,-.6,'#ffd153');
// Keep the dock and boat's random sequence identical to the previous build.
const coastlineSeed=seed;
for(const [a,s,r] of [
 [2.884,1.006,.315],[2.965,1.025,.187],[2.77,.997,.123],
 [-.091,1.011,.241],[-.024,.997,.147],
 [.766,1.001,.284],[.832,1.021,.156],[.919,1.002,.105]
]){
 const [x,,z]=edge(a,s,0);
 rock(x,terrain(x,z)-r*.08,z,r);
 shade(x,z,1.61*r,1.53*r,.396)
}
seed=coastlineSeed;
for(let i=0;i<12*3*8+6*4*7;i++)rand();
function starfish(a,s){
 const [x,y,z]=edge(a,.934,coastalHeight(.934)+.007),q=group(land,x,y,z,PI*.5-a);
 shade(x,z,.271,.27,.336);
 const n=new V(terrain(x-.01,z)-terrain(x+.01,z),.02,terrain(x,z-.01)-terrain(x,z+.01)).normalize();
 q.quaternion.setFromUnitVectors(new V(0,1,0),n);q.rotateY(a);q.scale.setScalar(s);
 for(let i=0;i<5;i++){
  const f=group(q,0,0,0,i*TAU/5);
  ball(f,'#ff8442',0,0,.111,.065,.054,.151,12);
  for(let k=1;k<=3;k++)ball(f,'#ffc068',0,.048,.058*k,.015,.013,.015,8)
 }
 ball(q,'#ff8442',0,.005,0,.093,.06,.093)
}
starfish(1.176,1);starfish(1.996,1.06);starfish(.614,.814);starfish(3.205,1.106);
// Three logs run along the slope, with the seaward log a little lower in the sand.
function coveredLogs(){
 const stack=woodPile=tag(group(scene,4.302,.672,-2.954,2.157),woodAction);
 shade(stack.position.x,stack.position.z,1.127,.674,.583,stack.rotation.y);
 const logs=[
  [-.033,.329,-.207,.234,1.827,'#905033'],
  [.024,.135,.206,.229,1.851,'#a2562c'],
  [-.016,.568,.152,.219,1.773,'#985633']
 ];
 for(const [x,y,z,r,len,bark] of logs){
  const log=group(stack,x,y,z);log.rotation.z=-PI/2;
  const l=len*.5;
  const end=[[r,l-.029,bark],[r*.983,l-.007,bark],[r*.915,l+.002,dark],
   [r*.839,l+.006,'#e79f58'],[r*.74,l+.006,'#ffc283'],[r*.684,l+.006,'#ce8247'],
   [r*.637,l+.006,'#ffca89'],[r*.464,l+.006,'#f5b270'],[r*.416,l+.006,'#ce8143'],
   [r*.368,l+.006,'#ffc580'],[r*.171,l+.006,'#f4ae62'],[r*.102,l+.006,oak],[0,l+.006,oak]];
  const profile=[...end.slice().reverse().map(([s,h,c])=>[s,-h,c]),...end];
  loft(log,profile,(a,s,h)=>{
   const scale=s*(1+.026*sin(5*a+y*8)+.018*cos(3*a+z));
   return [scale*cos(a)+.013*(1-s/r),h,scale*sin(a)]
  },32).userData.finish=2;
 }
 combine(stack);
 cover=tag(group(scene,4.302,.672,-2.954,2.157),clothAction);
 // A linen sheet follows the rounded stack, with looser folds below its shoulders.
 const section=new T.CatmullRomCurve3([
  [.261,-.492],[.407,-.471],[.547,-.39],[.718,-.184],
  [.804,.019],[.826,.149],[.79,.278],[.694,.383],
  [.484,.444],[.255,.486],[.117,.492],[.05,.512]
 ].map(([y,z])=>new V(0,y,z)));
 // Extend one continuous sheet over both sawn ends. Each outer strip curls
 // past the end grain before hanging down towards the sloping beach.
 const nx=96,ny=56,flap=22,stride=nx+1+2*flap;
 const verts=[],tints=[],triangles=[],border=[];
 const flax=col('#f5e1b9'),stripe=col('#659e99'),selvedge=col('#e1bc8b');
 for(let j=0;j<=ny;j++){
  const v=j/ny,p=section.getPointAt(v),tangent=section.getTangentAt(v);
  const free=abs(2*v-1)**1.6;
  for(let i=-flap;i<=nx+flap;i++){
   const u=clip(2*i/nx-1,-1,1),edge=min(i,nx-i);
   const ripple=.52*sin(14*u+3*v)+.25*cos(20*u-7*v)+.23*sin(8*u-2*v);
   const d=(.013+.066*free)*ripple+.009*sin(5*u+4*v);
   let x=.925*u+.011*cos(7*v)+.008*sin(13*v)*u;
   let y=p.y+tangent.z*d+free*(.031*sin(7*u+v)-.025*cos(12*u+v));
   let z=p.z-tangent.y*d;
   for(const [,cy,cz,r] of logs){
    const dy=y-cy,dz=z-cz,distance=Math.hypot(dy,dz);
    const lift=max(0,r*1.045+.023-distance)/distance;
    y+=lift*dy;z+=lift*dz
   }
   const skirt=clip((v-.85)/.15,0,1);
   y-=skirt*skirt*(.084-.068*clip((u-.35)/.39,0,1));
   if(edge<0){
    const t=-edge/flap,bend=1-Math.exp(-10*t),fall=t*bend;
    const fold=.026*sin(19*v+u+2*t)+.013*cos(32*v-3*t);
    const hemZ=-.467+.931*v;
    const corner=clip((v-.62)/.32,0,1);
    const hemY=.159-.281*(hemZ+.467)+.022*sin(v*13+u)+corner*(u>0?.158:.044);
    x+=u*(.102*bend+fold*t+.027*sin(PI*t+4*v)*t);
    y+=(hemY-y)*fall;
    z+=(hemZ-z)*fall;
   }
   verts.push(x,y,z);
   const c=edge===5||edge===6||edge===9?stripe:edge===-flap||j===0||j===ny?selvedge:flax;
   const tone=1+.035*sin(13*i+7*j)+.019*cos(5*j)+ripple*.05;
   tints.push(c.r*tone,c.g*tone,c.b*tone);
   if(i>-flap&&j){
    const k=j*stride+i+flap;
    triangles.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
   }
  }
 }
 const cloth=geometry(verts,triangles,tints);
 const pos=cloth.attributes.position,norm=cloth.attributes.normal;
 for(let i=0;i<pos.count;i++){
  const p=new V().fromBufferAttribute(pos,i);
  p.addScaledVector(new V().fromBufferAttribute(norm,i),-.014);
  verts.push(...p.toArray());tints.push(tints[3*i]*.76,tints[3*i+1]*.76,tints[3*i+2]*.76)
 }
 for(let k=triangles.length-1;k>=0;k--)triangles.push(triangles[k]+pos.count);
 piece(cover,geometry(verts,triangles,tints),0xffffff);
 for(let i=0;i<stride-1;i++)border.push(i);
 for(let j=0;j<ny;j++)border.push((j+1)*stride-1);
 for(let i=stride-1;i>0;i--)border.push(ny*stride+i);
 for(let j=ny;j>0;j--)border.push(j*stride);
 tube(cover,'#e1bd8f',border.map(k=>new V().fromBufferAttribute(pos,k).toArray()),.012,true,border.length,6);

 // Fit the raised patches and their individual running stitches to the actual folds.
 function mend(cx,cy,w,h,angle,fabric,thread){
  function at(s,t,offset){
   const a=s*w,b=t*h;
   const x=cx+a*cos(angle)-b*sin(angle),y=cy+a*sin(angle)+b*cos(angle);
   const i=Math.floor(x),j=Math.floor(y),du=x-i,dv=y-j,k=j*stride+i;
   const point=new V(),n=new V();
   for(const [idx,weight] of [[k,1-max(du,dv)],[k+1,max(du-dv,0)],[k+stride,max(dv-du,0)],[k+stride+1,min(du,dv)]]){
    point.addScaledVector(new V().fromBufferAttribute(pos,idx),weight);
    n.addScaledVector(new V().fromBufferAttribute(norm,idx),weight)
   }
   return point.addScaledVector(n.normalize(),offset).toArray()
  }
  const pts=[],ids=[],colors=[],edge=[],N=16,tint=col(fabric);
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   let s=i/N-.5,t=j/N-.5;
   const r=1-.066*(4*s*t)**8;
   const pt=at(s*r,t*r,.012+.007*cos(s*PI)*cos(t*PI));
   pts.push(...pt);
   const shade=.84+.14*r+.047*sin(i*2.8)*cos(j*2.5);
   colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
   if(i&&j){
    const k=j*(N+1)+i;
    ids.push(k-N-2,k-1,k,k-N-2,k,k-N-1)
   }
  }
  piece(cover,geometry(pts,ids,colors),0xffffff);
  for(let side=0;side<4;side++){
   const uv=(a,b)=>side===0?[a,-b]:side===1?[b,a]:side===2?[-a,b]:[-b,-a];
   for(let i=0;i<N;i++){
    const [s,t]=uv(i/N-.5,.5),r=1-.066*(4*s*t)**8;
    edge.push(at(s*r,t*r,.009))
   }
   const count=side%2?5:6;
   for(let k=0;k<count;k++){
    const stitch=f=>at(...uv(.82*((k+f)/count-.5),.417),.022);
    beam(cover,thread,stitch(.145),stitch(.855),.008,.008,6)
   }
  }
  tube(cover,col(fabric).multiplyScalar(.7),edge,.009,true,edge.length,5)
 }
 mend(flap+30,ny*.766,20,9,-.121,'#c87551','#fff0c2');
 mend(flap+65,ny*.548,17,10,.138,'#669e91','#fff1c9');
 mend(flap+42,ny*.202,15,8,.09,'#c79558','#fff2ce');
 combine(cover)
}
coveredLogs();
{const saved=seed;bush(3.587,-2.492,.715,1);seed=saved}
const hiveAction={type:'hive',at:-40};
const hive=tag(group(land,-3.607,G,-2.94,2.919),hiveAction);
shade(-3.607,-2.94,.711,.582,.667);
for(const d of [-1,1])for(const f of [-1,1])box(hive,wood,d*.308,.072,f*.229,.119,.403,.116,.025);
box(hive,wood,0,.235,0,.921,.106,.724,.047);
for(let j=0;j<3;j++){
 const y=.377+j*.18;
 box(hive,j===1?'#ffc65a':'#ffac32',0,y,0,.826,.176,.643,.022).userData.finish=2;
 for(const d of [-1,1]){
  ball(hive,wood,d*.346,y,.324,.019,.02,.01,8);
  box(hive,oak,.415*d,y,0,.039,.061,.219,.018)
 }
}
box(hive,'#4d3124',0,.356,.327,.368,.082,.031,.037);
box(hive,lightWood,0,.312,.421,.563,.049,.199,.027);
box(hive,'#fff1be',0,.873,0,.906,.094,.709,.031);
const gable=new T.Shape();gable.moveTo(-.421,.902);gable.lineTo(0,1.154);gable.lineTo(.421,.902);gable.closePath();
extrude(hive,gable,lightWood,0,0,-.32,.64,.014);
for(const d of [-1,1]){
 rail(hive,'#34877c',[0,1.169,0],[d*.538,.891,0],.117,.858,.048);
 rail(hive,'#69bf9c',[0,1.194,.416],[d*.54,.914,.416],.067,.052,.027)
}
box(hive,'#34877c',0,1.188,0,.108,.11,.869,.049);
frontDisk(hive,wood,0,1,.344,.057,.019);
frontDisk(hive,cream,0,.645,.333,.164,.044);
ball(hive,'#563326',0,.629,.371,.091,.059,.024);
for(const d of [-1,1]){
 ball(hive,white,.046*d,.698,.373,.052,.033,.022).rotation.z=d*.54;
 ball(hive,gold,.034*d,.629,.394,.019,.055,.014)
}
const entrance=hive.localToWorld(new V(0,.36,.363));
// Wooden pier
const dock=group(land,-.61,0,4.022,-.174);
for(let i=0;i<10;i++){
 const y=[.869,.868,.854,.824][i]||.801;
 let length=rand(1.393,1.506);
 box(dock,pick(['#df9453','#d98a4f','#e9a75e','#eda45e']),0,y,i*.303,length,.16,.29,.061,3).rotation.y=rand(-.028,.028);
 for(let d of [-1,1])ball(dock,dark,.527*d,y+.068,i*.303,.028,.011,.028,8);
 if(i%2)box(dock,'#bd7642',rand(-.26,.16),y+.071,i*.303+.063,.392,.005,.016,.002,1)
}
for(let d of [-1,1]){
 box(dock,wood,d*.458,.674,1.61,.166,.142,2.652);
 for(let i=0;i<3;i++){
  let z=.295+i*1.142,h=i===0?1.197:1.145;
  pill(dock,wood,d*.712,h*.5-.064,z,.127,h+.16);
  pill(dock,'#ffcd88',d*.712,h+.006,z,.112,.027);
  ring(dock,'#df9a59',d*.712,h+.023,z,.061,.011,true,20);
  if(i)for(let j=0;j<2;j++)ring(dock,'#ffdf95',d*.712,h-.142+j*.054,z,.129,.032,true,20)
 }
}
const boat=group(scene,1.856,waterLevel+.01,6.244,.157);
function hull(a,r,y){
 let x=cos(a);
 return [1.437*x*r,y+.176*pow(abs(x),4)*r,.631*r*sin(a)*(1-.198*x*x)]
}
loft(boat,[[.001,-.235,dark],[.693,-.221,dark],[.849,-.049,wood],[.936,.16,oak],[1,.384,'#c17a48'],[1.024,.409,'#fcb766'],[1.028,.455,'#ffca79'],[.999,.483,'#fdbb65'],[.938,.489,lightWood],[.902,.451,wood],[.832,.125,'#a75d33'],[.001,.106,'#b7703b']],hull,80).userData.finish=2;
for(let [y,r,c,t] of [[.043,.896,'#884125',.021],[.224,.965,'#934d2f',.016],[.334,1,'#ffdf9e',.034]]){
 tube(boat,c,Array.from({length:48},(_,i)=>hull(i*TAU/48,r,y)),t,true,64)
}
for(let k=-2;k<=2;k++)box(boat,'#c47e44',0,.134,.157*k,k?1.739:2.06,.048,.143,.016,1);
for(let k of [-1,0,1])box(boat,'#ffbc70',.741*k,.373+abs(k)*.044,0,.24,.09,k?.93:1.128,.029);

const buoy=group(boat,-.806,.485,.022);buoy.rotation.z=.18;
ring(buoy,white,0,0,0,.241,.073,true);
for(let i=0;i<4;i++){
 const arc=piece(buoy,new T.TorusGeometry(.241,.075,10,12,.78),red);
 arc.rotation.set(PI/2,0,i*PI/2)
}
ripple(boat,0,.017,0,1.581);
tag(boat,boatAction);combine(boat);
const ropePoint=dock.localToWorld(new V(.716,1.019,1.437));
const bow=new V(-1.401,.61,0);
const tie=new T.CatmullRomCurve3([ropePoint,new V(),new V(),new V(),new V()]);
const line=new T.Mesh(new T.TubeGeometry(tie,16,.031,8),new T.MeshLambertMaterial({color:'#ffdc90'}));
line.frustumCulled=false;scene.add(line);
function updateTie(){
 const end=boat.localToWorld(bow.clone());
 for(let i=1;i<=4;i++)tie.points[i].lerpVectors(ropePoint,end,i/4).add(new V(.046,-.318,0).multiplyScalar(sin(i*PI/4)));
 tie.updateArcLengths();
 const geo=line.geometry, {position,normal}=geo.attributes;
 const f=tie.computeFrenetFrames(16,false);
 const off=new V(),at=new V();
 for(let i=0;i<=16;i++){
  tie.getPointAt(i/16,at);
  for(let j=0;j<=8;j++){
   const k=i*9+j,a=j*TAU/8;
   off.copy(f.normals[i]).multiplyScalar(-cos(a)).addScaledVector(f.binormals[i],sin(a));
   normal.setXYZ(k,off.x,off.y,off.z);
   off.multiplyScalar(.031).add(at);position.setXYZ(k,off.x,off.y,off.z)
  }
 }
 normal.needsUpdate=position.needsUpdate=true
}
for(const action of hinges){
 scene.attach(action.pivot);combine(action.pivot);
 action.rest=action.pivot.quaternion.clone()
}
const staticMesh=combine(land);pool.clear();
const groundLight=new T.DataTexture(shadeField,aoGrid,aoGrid,T.RedFormat);
groundLight.magFilter=groundLight.minFilter=T.LinearFilter;
groundLight.needsUpdate=true;
staticMesh.material=clay.clone();
staticMesh.material.onBeforeCompile=shader=>{
 softDiffuse(shader);
 shader.uniforms.shadowField={value:groundLight};
 shader.vertexShader='varying vec3 point;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n point=position;');
 shader.fragmentShader='varying vec3 point; uniform sampler2D shadowField;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float heightFade=(1.-smoothstep(.857,1.28,point.y))*mix(.696,1.,smoothstep(.585,.868,point.y));
 float ambient=(1.-texture2D(shadowField,point.xz/16.+.5).r)*heightFade;
 diffuseColor.rgb*=1.-vec3(.86,.89,.79)*ambient;
 // Broad occlusion under the overhanging roof, in the cottage's own coordinates.
 vec3 cabin=point-vec3(-1.32,.86,-1.12);
 cabin.xz=mat2(.91104,-.41232,.41232,.91104)*cabin.xz;
 float roofY=3.88-1.1*sqrt(.101+cabin.x*cabin.x);
 float eave=(1.-smoothstep(-.08,.969,roofY-cabin.y)) * smoothstep(-.09,.06,roofY-cabin.y)
  * (1.-smoothstep(1.3,1.485,abs(cabin.z))) * (1.-smoothstep(1.62,1.78,abs(cabin.x)));
 float walls=1.-smoothstep(1.276,1.335,abs(cabin.z));
  float sill=smoothstep(1.136,1.27,abs(cabin.z))*smoothstep(-.018,.184,cabin.y);
  vec2 gate=cabin.xy-vec2(-.664,1.481);
  float door=length(vec2(gate.x,max(0.,gate.y)))-.592;
  float front=length(vec2(cabin.x-.696,max(0.,cabin.y-1.334)))-.458;
  float attic=length(cabin.xy-vec2(0.,2.608))-.333;
  float contours=min(attic,cabin.z>0.?min(door,front):1.);
  float inset=(1.-smoothstep(-.025,.174,contours))*sill*walls;
  float footprint=(1.-smoothstep(.19,.78,cabin.y))*sill*walls*(1.-smoothstep(1.43,1.602,abs(cabin.x)));
  diffuseColor.rgb*=1.-vec3(.342,.423,.476)*eave;
  diffuseColor.rgb*=1.-vec3(.34,.398,.423)*(inset+.462*footprint);
 
 
 `);
};


// Ocean waves, bands of shallow water and little flecks of light on the waves

const clock={value:0};
const seaUniforms=T.UniformsUtils.merge([T.UniformsLib.lights,{time:{value:0}}]);
seaUniforms.contact={value:groundLight};seaUniforms.time=clock;seaUniforms.studio={value:studio};seaUniforms.roughness={value:.15};
const sea=new T.Mesh(new T.PlaneGeometry(236,236,376,376).rotateX(-PI/2),new T.ShaderMaterial({
 lights:true,uniforms:seaUniforms,transparent:true,depthWrite:true,
 vertexShader:`
 #include <common>
 #include <shadowmap_pars_vertex>
 uniform float time;
 varying vec3 at;
 void main(){
  vec3 p=position;
  p.y=${waterLevel}+.027*sin(p.x*2.4+p.z+time*1.21)+.019*cos(p.z*4.2+p.x-time*1.57)+.013*sin(p.x*1.3-p.z*2.7-time*.79);
  vec2 st=p.xz/vec2(6.47,5.15);float a=atan(st.y,st.x);
  float dist=length(st)/(${coastGLSL});
  p.y=mix(${waterLevel},p.y,.174+.826*smoothstep(.04,.244,abs(dist-1.004)));
  vec4 worldPosition=modelMatrix*vec4(p,1.0);
  vec3 transformedNormal=normalMatrix*normal;
  at=worldPosition.xyz;
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
 }`,
 fragmentShader:`
 #include <common>
 #include <packing>
 #include <lights_pars_begin>
 #include <shadowmap_pars_fragment>
 ${T.ShaderChunk.shadowmask_pars_fragment.replaceAll("receiveShadow ?", "true ?")}
 varying vec3 at;
 uniform float time;
 uniform samplerCube studio;
 uniform float roughness;
 uniform sampler2D contact;
 float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
 }
 float spark(vec2 p,float t){
  vec2 cell=floor(p);
  float id=hash(cell);
  vec2 uv=fract(p)-.5+.48*(vec2(id,hash(cell+1.))-.5);
  uv.y+=sin(uv.x*9.+id*15.)*.023;
  vec2 v=abs(uv);
  float diam=mix(.049,.154,id);
  float streak=1.-smoothstep(.527,1.,length(v*vec2(1./diam,39.)));
  streak*=smoothstep(.16,.485,id);
  float blink=max(0.,sin(t*1.61+id*TAU));
  if(id>.92)streak=max(streak,(1.-smoothstep(.26,.36,sqrt(v.x*1.4)+sqrt(v.y*.89)))*blink);
  return streak*(.26+blink*.69);
 }
 void main(){
  float t=time;vec2 p=at.xz;
  vec2 st=p/vec2(6.47,5.15);float a=atan(st.y,st.x);
  float radius=length(st)/(${coastGLSL});
  float d=(radius-1.004)*5.7;
  float f=noise(p*.345+vec2(t*.052,0.));
  float w=noise(p*vec2(.77,1.66)+t*.097);
  float deep=smoothstep(.018,.151,radius-1.004);
  float opacity=mix(.55,1.,deep);
  float fade=clamp(.5-(viewMatrix*vec4(at,1.)).y*.062,0.,1.);
  vec3 offshore=mix(vec3(.694,.902,.973),vec3(.345,.766,.939),fade);
  vec3 shallows=mix(vec3(.918,.854,.681),vec3(.149,.857,.849),smoothstep(-.031,.299,d+.056*(w-.5)));
  vec3 c=mix(shallows,offshore,deep);
  c+=.038*(f-.5)+.024*(w-.5)+(at.y-${waterLevel})*.197;
  // Thin patches of wave wash follow the same polar contour as the terrain.
  float crest=.157+.043*sin(9.*a+1.24*t)+.02*sin(21.*a-.79*t)+.021*(w-.5);
  float coverage=smoothstep(.478,.672,noise(p*3.45+vec2(t*.092,-t*.063))+.11*sin(13.*a+t));
  float foam=(1.-smoothstep(.008,.052,abs(d-crest)))*coverage;
  c=mix(c,vec3(.98,1.,1.),.834*foam);
  // Ripples perturb the reflected studio sky, with a broad sun path and small glints.
  vec2 phase=vec2(p.x*2.4+p.y+t*1.21,p.y*4.2+p.x-t*1.57);
  vec2 tilt=vec2(-.092*cos(phase.x)+.052*sin(phase.y),.123*sin(phase.y)-.044*cos(phase.x));
  tilt+=vec2(w-.5,noise(p*vec2(2.2,6.1)-.15*t)-.5)*.21;
  vec3 N=normalize(vec3(tilt.x,1.,tilt.y));
  vec3 V=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  vec3 R=reflect(-V,N);
  vec3 sky=textureLod(studio,R,roughness*5.8).rgb;
  float gloss=pow(max(0.,dot(R,normalize(vec3(-.28,.784,-.57)))),2./(roughness*roughness));
  float fresnel=pow(1.-max(dot(N,V),0.),4.);
  c=mix(c,sqrt(sky),.058+.061*fresnel)+.108*gloss*gloss+.041*max(0.,sky.r-.46);
  vec2 u=(mat2(viewMatrix[0].x,viewMatrix[0].z,viewMatrix[2].x,viewMatrix[2].z)*p);
  u.y*=.706/max(.08,length(vec2(viewMatrix[0].z,viewMatrix[2].z)));
  float streak=spark(u*vec2(.513,.86)+vec2(.065*t,.0),t)+.49*spark(u*vec2(.765,1.451)-vec2(.056*t,0.),.77*t);
  c=mix(c,vec3(.965,1.,1.),min(1.,streak*.82));
  vec2 b=p-vec2(1.856,6.244);b=mat2(.987,.156,-.156,.987)*b;
  float hullDist=length(b*vec2(.698,1.625));
  c*=1.-vec3(.176,.104,.067)*(1.-smoothstep(.66,1.305,hullDist));
  float shadow=(1.-getShadowMask());
  shadow*=.76+.24*(1.-smoothstep(.4,.95,d));
  c*=vec3(1.)-vec3(.14,.107,.075)*shadow;
  float contactLight=texture2D(contact,p/16.+.5).r;
  c=mix(vec3(.923,.856,.681),c,smoothstep(-.032,.084,d));
  c*=mix(1.,contactLight,.356*(1.-smoothstep(.12,.526,d)));
  gl_FragColor=vec4(pow(c,vec3(2.2)),opacity);
 }`.replace('id*TAU','id*6.2831853')
}));
sea.receiveShadow=false;scene.add(sea);

// Soft radial lobes share one alpha texture per billboard. At the edges alpha is zero.
const clouds=[];
function mistMap(i){
 const W=256,H=144,buf=new Uint8Array(W*H*4);
 const blur=[.785,.917,1.066,.864][i];
 const lobes=[[-.548,.081,.398,.457],[-.289,-.09,.391,.598],[.101,-.232,.482,.742],[.534,.054,.405,.498],[.01,.214,.725,.509]];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=((2*x+1)/W-1)*(i%2?-1:1),v=1-(2*y+1)/H,k=(y*W+x)*4;
  let a=0;
  for(let [cx,cy,rx,ry] of lobes){
   let d=((u-cx)/rx)**2+((v-cy)/ry)**2;
   a+=Math.exp(-2.49*d/(blur*blur))
  }
  const edge=(1-T.MathUtils.smoothstep(abs(u),.77,.999))*(1-T.MathUtils.smoothstep(abs(v),.79,.999));
  buf[k]=buf[k+1]=buf[k+2]=255;buf[k+3]=Math.round(255*(1-Math.exp(-1.59*a))*edge)
 }
 const map=new T.DataTexture(buf,W,H);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map
}
for(let i=0;i<4;i++){
 const m=new T.SpriteMaterial({map:mistMap(i),transparent:true,opacity:[.886,.746,.596,.774][i],depthWrite:false,depthTest:false,blending:T.NormalBlending});
 const q=new T.Sprite(m);q.renderOrder=5+i;scene.add(q);clouds.push(q)
}
const steam=[];
for(let i=0;i<4;i++){
 let q=group(scene);ball(q,'#fff8e9',0,0,0,.153,.17,.157,16);ball(q,white,.118,-.014,0,.095,.107,.111,16);
 combine(q,false,false);steam.push(q)
}
// Screen-space ambient occlusion in orthographic view, with a depth-aware filter.
const buffer=new T.WebGLRenderTarget(1,1,{samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
const occlusion=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
const quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const stepUV={value:new T.Vector2()},units={value:.013};
function makePass(code,uniforms){
 const shader=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{depthTex:{value:buffer.depthTexture},px:stepUV,units,...uniforms},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D depthTex;uniform vec2 px;uniform float units;
 float depth(vec2 coord){return textureLod(depthTex,coord,0.).r*180.;}
 float random(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
 `+code});
 return new T.Mesh(new T.PlaneGeometry(2,2),shader)
}
const viewHeight={value:new V()};
const aoPass=makePass(`
 uniform vec3 viewHeight;
 void main(){
  float z=depth(v);
  float worldY=viewHeight.x+(v.y-.5)*units/px.y*viewHeight.y-(z+1.)*viewHeight.z;
  if(worldY<.36||v.y<px.y||v.y>1.-px.y){gl_FragColor=vec4(1.);return;}
  vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
  float l=depth(v-dx)-z,r=z-depth(v+dx),b=depth(v-dy)-z,t=z-depth(v+dy);
  vec3 normal=normalize(vec3(abs(l)<abs(r)?-l:-r,abs(b)<abs(t)?-b:-t,units));
  float spin=6.283185*random(gl_FragCoord.xy);
  vec2 dir=vec2(cos(spin),sin(spin));
  float sum=0.;
  for(int i=0;i<14;i++){
   float h=(float(i)+.7)/14.;
   vec2 dp=dir*(.011+.474*h*h);
   float z2=depth(v+dp*px/units);
   vec3 diff=vec3(dp,z-z2);float len=length(diff);
   sum+=max(0.,dot(normal,diff)/len-.097-.004/len)*(1.-smoothstep(.101,.74,len));
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  gl_FragColor=vec4(vec3(clamp(1.-sum*.244*smoothstep(.36,.545,worldY)*smoothstep(0.,.22,min(v.y,1.-v.y)*units/px.y),.304,1.)),1.);
 }`,{viewHeight});
// Inspection has its own timing so the lock also works on a paused island.
let inspect=0,inspecting=false,activeDrum=0,inspectPointer=null,wheelDebt=0,wheelStamp=-1;
const lockFocus={value:0},lockAxis=new V(),localHit=new V(),facePlane=new T.Plane();
const dialValue=q=>((q.goal%10)+10)%10;
function inspectLock(on){
 if(on===inspecting)return;
 inspecting=on;dirty=true;inspectPointer=null;wheelDebt=0;
 islandLog.action('Puzzle',on?'inspect':'return');
 if(on){
  pointers.clear();canvas.classList.remove('moving');
  toX=panX;toY=panY;goal=zoom;az=yaw;el=pitch
 }
 document.body.classList.toggle('examining',on);
 canvas.classList.remove('hit');
 enableAudio();effect(on?'letter':'door')
}
function moveDrum(index,n){
 if(quest.unlocked)return;
 const drum=tumblers[index];if(!drum||!n)return;
 activeDrum=index;
 const sign=Math.sign(n);
 for(let j=0;j<abs(n);j++){
  drum.goal+=sign;
  if(!dialValue(drum))drum.goal+=sign
 }
 dirty=true;enableAudio();effect('click');
 $('combination').textContent=tumblers.map(d=>dialValue(d)||'-').join(' ');
 islandLog.action('Puzzle','dial',{index,value:dialValue(drum),digits:$('combination').textContent});
 if(tumblers.map(dialValue).join('')==='346'){
  quest.unlocked=true;inspectPointer=null;effect('letter');
  $('lockHelp').textContent='点击钥匙取出';
  islandLog.action('Puzzle','unlock',{target:'drawer'})
 }
}
function tickLock(dt){
 const old=inspect;
 inspect=clip(inspect+(inspecting?1:-1)*dt/.464,0,1);
 if(inspect!==old)dirty=true;
 if(quest.unlocked&&drawerOpen<1){
  drawerOpen=min(1,drawerOpen+dt*2.1);dirty=true;
  drawer.visible=true;drawer.position.z=.01+.35*ease(drawerOpen)
 }
 const k=ease(inspect);
 lockFocus.value=ease((k-.64)/.36);
 for(const d of tumblers){
  const diff=d.goal-d.value;
  if(!diff)continue;
  d.value=abs(diff)<.002?d.goal:d.value+diff*(1-Math.exp(-dt*23));
  d.q.rotation.x=d.value*lockStep;dirty=true
 }
}
function lockZone(e){
 const rect=canvas.getBoundingClientRect();
 pickRay.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},camera);
 const forward=lockRig.getWorldDirection(lockAxis);
 facePlane.setFromNormalAndCoplanarPoint(forward,lockRig.localToWorld(localHit.set(0,0,.303)));
 if(!pickRay.ray.intersectPlane(facePlane,localHit))return null;
 lockRig.worldToLocal(localHit);
 const {x,y}=localHit;
 if(abs(x)>.77||y<-.022||y>.894)return null;
 if(quest.unlocked)return {i:-1,key:!quest.keyTaken&&abs(x)<.48&&y>.04&&y<.45};
 const i=Math.round(x/.412)+1;
 return {i:i>=0&&i<=2&&abs(x-(i-1)*.412)<.2&&y>.039&&y<.439?i:-1,y}
}
function pressLock(e){
 if(inspectPointer||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 inspectPointer={id:e.pointerId,start:e.clientY,x:e.clientX,zone:lockZone(e),steps:0,moved:false}
}
function dragLock(e){
 const p=inspectPointer;
 if(!p){const zone=lockZone(e);canvas.classList.toggle('hit',zone?.i>=0||!!zone?.key);return}
 if(p.id!==e.pointerId)return;
 const dy=e.clientY-p.start;
 if(Math.hypot(e.clientX-p.x,dy)>6)p.moved=true;
 if(!p.moved||!(p.zone?.i>=0))return;
 const stride=clip(.117*lockRig.scale.x*innerHeight/(camera.top-camera.bottom),24,74);
 const steps=Math.round(-dy/stride);
 if(steps!==p.steps){moveDrum(p.zone.i,steps-p.steps);p.steps=steps}
}
function releaseLock(e){
 const p=inspectPointer;
 if(!p||p.id!==e.pointerId)return;
 dragLock(e);inspectPointer=null;
 if(p.moved){
  const valid=p.zone?.i>=0;
  islandLog.action('Interaction','drag',{target:'dial',result:p.steps?'ok':'ignored',reason:p.steps?'':valid?'too short':'outside wheel'});
  return
 }
 if(!p.zone){inspectLock(false);return}
 if(p.zone.key&&drawerOpen>.62){
  quest.keyTaken=true;keyModel.visible=false;$('lockHelp').textContent='暗格已空　·　点击空白处返回';take('key');inspectLock(false);return
 }
 if(p.zone.i>=0)moveDrum(p.zone.i,1)
}
function rollLock(e){
 const zone=lockZone(e);if(!(zone?.i>=0)||!e.deltaY)return;
 const now=performance.now(),dy=e.deltaY*(e.deltaMode?32:1);
 if(now-wheelStamp>140||zone.i!==activeDrum||dy*wheelDebt<0)wheelDebt=0;
 wheelDebt+=dy;wheelStamp=now;
 if(abs(wheelDebt)>=28||e.deltaMode){moveDrum(zone.i,Math.sign(wheelDebt));wheelDebt=0}
}

const finish=makePass(`
 uniform sampler2D image,ao;uniform float lockAmount;
 void main(){
  vec3 c=texture2D(image,v).rgb;float z=depth(v);
  float w=0.,sum=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 st=v+vec2(float(i),float(j))*px*1.54;
   float weight=1./(1.+35.*abs(depth(st)-z));
   sum+=weight*texture2D(ao,st).r;w+=weight;
  }
  float light=sum/w;
  if(lockAmount>0.&&z>32.0){
   vec3 soft=vec3(0.);float weight=0.;
   for(int j=0;j<16;j++){
    float a=float(j)*2.4;
    vec2 loc=v+vec2(cos(a),sin(a))*px*sqrt(float(j)+.1)*4.35;
    float w=step(32.,depth(loc));
    soft+=texture2D(image,loc).rgb*w;weight+=w;
   }
   c=mix(c,soft*(.338/max(weight,1.))*vec3(.83,.89,.97),lockAmount);
  }
  c*=mix(vec3(1.),vec3(light),vec3(.871,1.,1.04));
  c=pow(max(c,vec3(.00001)),vec3(.454545));
  // A gentle highlight roll-off and fine, neutral surface tooth.
  c=mix(c,vec3(.979,.966,.945),.041);
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.10);
  c+=.008*(random(gl_FragCoord.yx)-.5);
  gl_FragColor=vec4(c,1.);
 }`,{image:{value:buffer.texture},ao:{value:occlusion.texture},lockAmount:lockFocus});
function draw(){
 renderer.setRenderTarget(buffer);renderer.render(scene,camera);
 renderer.setRenderTarget(occlusion);renderer.render(aoPass,quadCamera);
 renderer.setRenderTarget(null);renderer.render(finish,quadCamera);
}


// Click responses use scene time so that the pause control also freezes every prop.
const ease=u=>{u=clip(u,0,1);return u*u*(3-2*u)};
const pulse=(u,duration)=>u>0&&u<duration?sin(PI*u/duration):0;
const plants=new Set(),axisX=new V(1,0,0),axisY=new V(0,1,0),spinQ=new T.Quaternion();
const pickRay=new T.Raycaster(),localRay=new T.Ray(),inverse=new T.Matrix4(),crossings=[];
const seaPlane=new T.Plane(axisY,-waterLevel);
function pickAt(px,py,assist=true,candidates){
 const rect=canvas.getBoundingClientRect();
 pickRay.setFromCamera({x:2*(px-rect.left)/rect.width-1,y:1-2*(py-rect.top)/rect.height},camera);
 const water=pickRay.ray.intersectPlane(seaPlane,new V());
 let best=water?pickRay.ray.origin.distanceTo(water):Infinity;
 let found=water?{act:{type:'sea'},point:water}:null;
 // Test the original part bounds first. The closest actual triangle wins, including occluders.
 for(const mesh of targets){
  let parent=mesh;while(parent&&parent.visible)parent=parent.parent;
  if(parent)continue;
  localRay.copy(pickRay.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
  const geo=mesh.geometry;
  if(!localRay.intersectsBox(geo.boundingBox))continue;
  for(const item of candidates?candidates(mesh,localRay):mesh.userData.ranges){
   if(!localRay.intersectsBox(item.bounds))continue;
   geo.setDrawRange(item.start,item.count);
   crossings.length=0;mesh.raycast(pickRay,crossings);
   for(const hit of crossings)if(hit.distance<best){
    best=hit.distance;found={act:item.act,point:hit.point}
   }
  }
  geo.setDrawRange(0,Infinity)
 }
 // Allow a finger to start just off the fruit, including over its own tree.
 // Verify visibility at the actual grip points so a hidden banana stays hidden.
 if(assist&&tailRig.visible&&bunch.visible&&(!found?.act||['treeTail','sea','grass','tree'].includes(found.act.type))){
  const uv=new V();
  const nearGrip=bananaGrip.some(([gx,gy,radius])=>{
   uv.set(gx,gy,0).applyMatrix4(bunch.matrixWorld).project(camera);
   const x=rect.left+(1+uv.x)*rect.width*.5,y=rect.top+(1-uv.y)*rect.height*.5;
   return (px-x)**2+(py-y)**2<=radius*radius
  });
  // The curled tip can hide the stem even when the fruit below it is visible.
  if(nearGrip)for(const [gx,gy] of bananaGrip){
   uv.set(gx,gy,0).applyMatrix4(bunch.matrixWorld).project(camera);
   const grip=pickAt(rect.left+(1+uv.x)*rect.width*.5,rect.top+(1-uv.y)*rect.height*.5,false,candidates);
   if(grip?.act?.type==='banana')return grip
  }
 }
 // Keep a small tap margin on the sill, without selecting through the house or trees.
 if(assist&&found?.act===smokeAction&&!inspecting){
  const uv=lockCenter.clone().project(camera);
  const x=rect.left+(1+uv.x)*rect.width*.5,y=rect.top+(1-uv.y)*rect.height*.5;
  if(Math.hypot(px-x,py-y)<17){
    const centerHit=pickAt(x,y,false,candidates);
   if(centerHit?.act===lockAction)return centerHit
  }
 }
 if(!found?.act&&found){
  const p=found.point;
  if(abs(p.y-.717)<.017&&Math.hypot(p.x-pondX,p.z-pondZ)<2.17){
   found.act={type:'pond'};
   let nearest=Infinity;
    for(const a of ducks){
     if(!a.q.visible)continue;
    const uv=a.q.localToWorld(new V(0,.252,.097)).project(camera);
    const d=Math.hypot(px-rect.left-(1+uv.x)*rect.width*.5,py-rect.top-(1-uv.y)*rect.height*.5);
    if(d<nearest&&d<max(15,.31*a.s*rect.height*zoom/frame)){nearest=d;found.act=a}
   }
  }
  else if(abs(p.y-G)<.056){
   let nearest=.39;
   for(const action of patches){
    const d=Math.hypot(p.x-action.x,p.z-action.z);
    if(d<nearest){nearest=d;found.act=action}
   }
  }
 }
 return found
}
const patches=[];
for(const r of staticMesh.userData.ranges){
 const a=r.act;
 if(!a?.ranges||a.baseY>G+.05)continue;
 if(!a.bounds){a.bounds=r.bounds.clone();patches.push(a)}else a.bounds.union(r.bounds)
}
for(const a of patches){const q=a.bounds.getCenter(new V());a.x=q.x;a.z=q.z}
function flutter(a,t){
 const u=t-a.at,flora=a.type==='flower',cap=a.type==='mushroom',duration=flora?1.86:1.21;
 const k=clip(u/duration,0,1);
 const amp=(1-k)**1.35,wind=amp*sin(u*(flora?13:24));
 const pos=staticMesh.geometry.attributes.position;
 for(const r of a.ranges){
  const base=r.original;
  for(let i=0;i<base.length;i+=3){
   const x=base[i],y=base[i+1],z=base[i+2],h=max(0,y-a.baseY);
   const arc=wind*(flora?.732:.33);
   const wave=flora?amp*sin(u*15)*sin((x+z)*5)*.263:0;
   const undulate=cap?.43*amp*sin(u*16):0;
   pos.setXYZ((r.start+i)/3,x+h*(cap?.11*wind:sin(arc+wave)),y+h*(cap?undulate:cos(arc+wave)-1),z+h*wind*.126)
  }
  pos.addUpdateRange(r.start,base.length)
 }
 pos.needsUpdate=true;
 if(k>=1)plants.delete(a)
}
// The folded newspaper stays on the ground after its first delivery.
const postWorld=post.matrixWorld.clone(),mailRest=new T.Quaternion().setFromRotationMatrix(postWorld);
const letter=tag(group(scene),{type:'letter'});
box(letter,'#f7e5b7',0,0,0,.683,.474,.071,.026);
box(letter,'#eee0b1',0,.014,.039,.655,.424,.02,.014);
for(let d of [-1,1])for(let i=0;i<5;i++)box(letter,'#af9372',d*.155,.049-i*.046,.053,.258,.012,.008,.003);
box(letter,'#705139',0,.148,.054,.56,.056,.01,.004);
combine(letter);letter.visible=false;
let letterAt=-50;
function deliver(t){
 const u=t-letterAt;
 if(!quest.mail||u<.33){letter.visible=false;return}
 const fly=clip((u-.33)/.85,0,1),drop=clip((u-.56)/.62,0,1),bounce=pulse(u-1.18,.23)*.092;

 letter.visible=true;
 const dist=.368+.775*(1-(1-fly)**2);
 letter.position.set(.095*fly,1.112+.066*sin(fly*PI)-1.056*drop*drop+bounce,dist).applyMatrix4(postWorld);
 letter.quaternion.copy(mailRest);letter.rotateY(.317*fly);letter.rotateX(-PI*.5*ease(drop)+.38*sin(fly*TAU)+bounce*3.2);
 letter.rotateZ(.21*sin(fly*TAU));
 letter.scale.setScalar(.423+.577*ease(fly*1.96))
}
// Pooled 3D water rings and individual ballistic droplets.
const splashes=[];
for(let i=0;i<12;i++){
 const q=group(scene),wave=ring(q,'#e5ffff',0,0,0,1,.029,true,40);
 wave.material=new T.MeshBasicMaterial({color:'#defbff',transparent:true,depthWrite:false});
 wave.renderOrder=3;
 const drops=[];
 for(let j=0;j<9;j++){
  const b=ball(q,white,0,0,0,.038,.064,.038,10);
  b.material=new T.MeshBasicMaterial({color:j%2?'#f8fffe':'#90ebff'});b.renderOrder=3;drops.push(b)
 }
 q.visible=false;splashes.push({q,wave,drops,at:-50})
}
let splashIndex=0;
function splash(x,y,z,size,at){
 const s=splashes[splashIndex++%splashes.length];
 s.q.position.set(x,y+.029,z);s.at=at;s.size=size
}
function updateSplash(s,t){
 const u=(t-s.at)/.917;
 s.q.visible=u>=0&&u<1;if(!s.q.visible)return;
 s.q.scale.setScalar(s.size);
 s.wave.scale.setScalar(.144+.849*(1-(1-u)**2));s.wave.material.opacity=1-u*u;
 s.drops.forEach((b,j)=>{
  const k=u*(1.21+(j%3)*.32),a=j*2.4;
  b.visible=k<1;
  if(!b.visible)return;
  const r=.056+.776*k;
  b.position.set(r*cos(a),k*(1-k)*(1.38+.55*(j%4)),r*sin(a));
  b.scale.setScalar(.061*(1-k*k));b.scale.y*=1.62
 })
}
// The fish emerge at the picked water coordinates and follow an arc back to the surface.
const fishPool=[];
for(const c of ['#ff703c','#ffb425','#fa6082','#418edb','#ff8055','#36baa9']){
 const q=group(scene),body=group(q),tail=group(q,-.259,0,0);
 ball(body,c,0,0,0,.344,.191,.144);
 ball(body,'#ffeec4',.058,-.095,0,.261,.107,.125);
 ball(body,c,-.073,.146,0,.144,.106,.051).rotation.z=-.39;
 for(const sign of [-1,1]){
  ball(body,white,.164,.042,sign*.116,.073,.076,.044);
  ball(body,'#27324b',.183,.045,sign*.151,.039,.045,.018);
  ball(body,white,.196,.06,sign*.166,.011);
  ball(body,'#ffcb48',-.046,-.029,sign*.139,.117,.064,.046).rotation.z=.36;
  ball(tail,c,-.12,.064*sign,0,.16,.076,.046).rotation.z=-sign*.61
 }
 combine(body);combine(tail);q.visible=false;fishPool.push({q,tail,at:-80})
}
let nextFish=0;
function oceanLeap(p,t){
 const fish=fishPool[nextFish++%fishPool.length],screen=p.clone().project(camera);
 const right=new V(cos(yaw),0,-sin(yaw)),dir=new V(),candidate=new V(),point=new V(),local=new V();
 const dockInverse=dock.matrixWorld.clone().invert(),boatInverse=boat.matrixWorld.clone().invert();
 if(abs(screen.x)>.64?screen.x>0:(p.length()<8?right.dot(p)<0:nextFish%2===0))right.negate();
 fish.height=screen.y>.74?.74:1.28+.16*(nextFish%3);
 fish.length=1.37+.128*(nextFish%3);
 // Prefer a side-on jump. Check the arc and landing against the actual shore, pier and hull.
 let best=Infinity;
 for(let j=0;j<16;j++){
  candidate.copy(right).applyAxisAngle(axisY,j*TAU/16);
  let cost=1-candidate.dot(right);
  for(const u of [.29,.57,1]){
   point.copy(p).addScaledVector(candidate,u*fish.length);
   cost+=max(0,terrain(point.x,point.z)-waterLevel+.092*u)*115;
   local.copy(point).applyMatrix4(dockInverse);
   if(abs(local.x)<.94&&local.z>-.23&&local.z<3.05)cost+=32;
   local.copy(point).applyMatrix4(boatInverse);
   if(Math.hypot(local.x/1.68,local.z/.854)<1)cost+=32;
   point.y+=4*fish.height*u*(1-u)-.25;point.project(camera);
   cost+=26*(max(0,abs(point.x)-.953)+max(0,abs(point.y)-.942))
  }
  if(cost<best){dir.copy(candidate);best=cost}
  if(best<.0001)break
 }
 fish.p=p.clone();fish.dir=dir;fish.at=t;
 splash(p.x,waterLevel,p.z,.69,t);
 splash(p.x+dir.x*fish.length,waterLevel,p.z+dir.z*fish.length,.834,t+.97)
}
function updateFish(f,t){
 const u=(t-f.at)/1.087;
 f.q.visible=u>=0&&u<=1;if(!f.q.visible)return;
 f.q.position.copy(f.p).addScaledVector(f.dir,u*f.length);
 f.q.position.y=waterLevel-.25+4*f.height*u*(1-u);
 f.q.rotation.set(0,Math.atan2(-f.dir.z,f.dir.x),Math.atan2(4*f.height*(1-2*u),f.length),'YXZ');
 f.tail.rotation.y=.72*sin(33*u);f.q.scale.setScalar(.938+.154*sin(u*PI))
}
// Reusable airborne leaves, flower petals and hearts.
const accents=[];
for(let i=0;i<24;i++){
 const o=ball(scene,white,0,0,0,.1,.05,.06,10);o.material=new T.MeshLambertMaterial();
 o.visible=false;accents.push({o,at:-50})
}
let nextAccent=0;
function scatter(p,t,n,colors,range=.55){
 for(let i=0;i<n;i++){
  const s=accents[nextAccent++%accents.length];
  s.at=t+.038*i;s.start=p.clone();s.range=range;s.a=2.4*i+t;
  s.o.material.color.set(colors[i%colors.length]);s.life=.79+.14*(i%4)
 }
}
function updateMotes(t){
 for(const s of accents){
  const u=(t-s.at)/s.life;s.o.visible=u>=0&&u<1;if(!s.o.visible)continue;
  const r=s.range*u;
  s.o.position.copy(s.start).add(new V(r*cos(s.a)+.244*u,(1.24-u)*u*2.8,r*sin(s.a)));
  s.o.rotation.set(u*8,s.a+u*5,3*u);s.o.scale.set(.108,.043,.067).multiplyScalar(sin(u*PI)**.65)
 }
}
const hearts=[];
for(let j=0;j<5;j++){
 const h=new T.Shape();h.moveTo(0,-.119);h.bezierCurveTo(-.263,.064,-.084,.192,0,.076);
 h.bezierCurveTo(.084,.192,.263,.064,0,-.119);
 const q=group(scene);extrude(q,h,'#ff4962',0,0,0,.04,.014);combine(q,false,false);
 q.visible=false;hearts.push({q,at:-40})
}
let heartIndex=0;
function love(point,t){
 const heart=hearts[heartIndex++%hearts.length];heart.at=t;heart.p=point.clone()
}
function updateLove(t){
 for(let h of hearts){
  let u=(t-h.at)/1.34;h.q.visible=u>=0&&u<1;if(!h.q.visible)continue;
  h.q.position.copy(h.p).add(new V(.113*sin(7*u),.21+u*.924,0));
  h.q.quaternion.copy(camera.quaternion);h.q.scale.setScalar(1.23*pow(sin(PI*u),.427))
 }
}
// Ginger tabby. The torso, head, four paws and tail move on independent pivots.
const catAction={type:'cat'},cat=group(scene),fur='#ff9c3d',stripe='#c15c23',bib='#fff0cf',ink='#493038';
const tabPart=(p,x,y,z)=>tag(group(p,x,y,z),catAction);
const torso=tabPart(cat,0,.351,-.045);
ball(torso,fur,0,0,0,.229,.228,.363);
ball(torso,bib,0,-.031,.185,.197,.196,.204);
for(let i=0;i<3;i++)ball(torso,stripe,0,.203-abs(i-1)*.018,-.17+.139*i,.128,.023,.046);
combine(torso);
const head=tabPart(cat,0,.621,.237);
ball(head,fur,0,0,0,.313,.274,.255);
ball(head,bib,0,-.091,.131,.268,.164,.144);
for(let d of [-1,1]){
 const ear=group(head,.197*d,.209,0);ear.rotation.z=-d*.249;
 lathe(ear,0,0,0,[[0,-.12,fur],[.134,-.102,fur],[.136,-.027,fur],[.067,.155,fur],[.031,.201,fur],[0,.209,fur]],20).scale.z=.716;
 ball(ear,'#ffab94',0,.047,.064,.067,.11,.026);
 ball(head,ink,.127*d,.013,.231,.041,.052,.027);
 ball(head,white,.127*d-.012,.033,.252,.012);
 ball(head,'#ffab81',.204*d,-.05,.211,.04,.02,.014);
 ball(head,bib,.053*d,-.079,.26,.076,.057,.039);
 for(let i=0;i<2;i++)tube(head,'#95512b',[[.115*d,-.069-i*.034,.258],[.234*d,-.054-i*.06,.248],[.341*d,-.031-i*.094,.21]],.006,false,6,6)
}
for(let i=-1;i<=1;i++)ball(head,stripe,i*.074,.198,.151,.026,i?.059:.081,.032).rotation.x=-.724;
ball(head,'#a44b3b',0,-.05,.304,.033,.023,.019);combine(head);
const paws=[];
for(let d of [-1,1])for(let f of [-1,1]){
 const leg=tabPart(cat,d*.133,.28,f*.209-.048);
 ball(leg,fur,0,-.067,0,.084,.161,.086);
 ball(leg,bib,0,-.206,.025,.089,.079,.114);combine(leg);paws.push({leg,d,f})
}
const tail=tabPart(cat,0,.342,-.303);
tube(tail,fur,[[0,0,0],[0,.057,-.203],[.011,.271,-.338],[.031,.513,-.382]],.066,false,18,12);
tube(tail,bib,[[.031,.509,-.382],[.052,.59,-.335],[.065,.636,-.23]],.067,false,10,12);
ball(tail,bib,.065,.636,-.23,.067);combine(tail);
cat.visible=false;
const route=new T.CatmullRomCurve3([[-3.34,1.86],[-3.11,2.279],[-2.55,2.16],[-2.087,1.874],[-1.956,1.498]].map(([x,z])=>new V(x,G,z)));
let catAt=-50,petAt=-50,catSignal=false,eatAt=null,catVisiting=false;
function runCat(t){
 const u=t-catAt;
 if(catVisiting&&u>=5.65){
  catVisiting=false;changed('catReturned')
 }
 cat.visible=quest.found||catVisiting;if(!cat.visible)return;
 const back=catVisiting?ease((u-3.56)/2.09):0;
 const run=ease(u/2.01)*(1-back),walk=1-ease((u-1.76)/.32)+pulse(u-3.4,2.4)*(catVisiting?1:0);
 const eating=quest.found&&u>=2.03;
 if(eating&&eatAt===null){eatAt=t;islandLog.action('Character','eat')}
 const meal=eating?t-eatAt:0;
 const bite=ease(meal/.55),sniff=eating?0:pulse(u-2.05,1.2);
 // Briefly lift the muzzle between groups of bites.
 const chew=cos(9*meal)*bite,lick=pow(.5-.5*cos(2.32*meal),6)*bite;
 if(eating)kibbleGroup.scale.y=1-.1*ease(meal/4);
 const point=route.getPoint(run),tan=route.getTangent(run);
 const stride=16*u,pet=pulse(t-petAt,.713);
 const toward=Math.atan2(tan.x,tan.z);
 cat.position.copy(point);cat.position.y+=.056*abs(sin(stride))*walk+.076*pet;
 const face=catVisiting?ease((u-3.15)/.84):0;
 cat.rotation.y=toward+Math.atan2(sin(2.598-toward),cos(2.598-toward))*ease((u-1.55)/.46)-face*2.42;
 if(catVisiting){
  const turn=ease((u-3.12)/.52);
  const aim=toward+PI;
  cat.rotation.y+=Math.atan2(sin(aim-cat.rotation.y),cos(aim-cat.rotation.y))*turn
 }
 cat.scale.setScalar(.89*ease(u/.236)*(catVisiting?ease((5.65-u)/.39):1));
 head.position.y=.621-.124*bite-.104*sniff+.033*chew+.082*lick;
 head.position.z=.237+.196*bite-.041*lick;
 head.rotation.set(-.13+.92*bite+.66*sniff+.055*cos(stride)*walk-.102*chew-.24*lick,.13*sin(u*3),.152*pet);
 torso.rotation.x=.053*walk*cos(stride)+.14*bite-.037*chew;
 torso.position.y=.351+.013*chew;
 tail.rotation.y=.687*sin(u*4.66);tail.rotation.x=.49*walk-.169*sin(5*u);
 for(const {leg,d,f} of paws){
  leg.rotation.x=walk*.813*sin(stride)*d*f;
 }
 if(quest.found&&!catSignal&&u>2.14){catSignal=true;love(point.clone().add(new V(0,1,0)),t);effect('cat')}
}
// The fruit on the original branch is the same mesh that falls and rolls.
const falling=new Set();
function shakeApples(a,t,point){
 if(!a.fruit.length||quest.clicks>=3||t-a.lastDrop<.62)return;
 a.lastDrop=t;
 if(++quest.clicks===3){tailAt=t;return}
 const front=new V(sin(yaw),0,cos(yaw));
 const options=a.fruit.filter(f=>!f.pickedBranch);
 for(const f of options){
  f.start=f.obj.getWorldPosition(new V());
  f.score=f.start.dot(front)+(point.distanceTo(f.start)<.23?3:0)
 }
 options.sort((b,c)=>c.score-b.score);
 const f=options[0];if(!f)return;
 f.pickedBranch=true;
 const x=quest.clicks===1?-5.75:-5.814,z=quest.clicks===1?-.76:.192;
 f.site=new V(x,terrain(x,z)+.147,z);
 f.at=t+.05;f.duration=sqrt(max(.01,f.start.y-f.site.y)*2/10.8);
 f.landed=false;f.id='apple'+quest.clicks;
 f.outward=front.clone().multiplyScalar(.19);falling.add(f)
}
function dropFruit(t){
 for(const f of falling){
  const u=t-f.at,o=f.obj;
  if(u<0||f.resting)continue;
  const v=u-f.duration;
  if(o.parent===f.parent){
   scene.attach(o);f.start.copy(o.position);f.turn=o.quaternion.clone();f.size=o.scale.x
  }
  const roll=clip(u/(f.duration+.457),0,1);
  const bounce=(h,d,r)=>h*4*clip(d/r,0,1)*(1-clip(d/r,0,1));
  o.position.lerpVectors(f.start,f.site,1-(1-roll)**1.35).addScaledVector(f.outward,pulse(u,f.duration));
  o.position.y=f.start.y+(f.site.y-f.start.y)*min(u/f.duration,1)**2+bounce(.213,v,.368)+bounce(.048,v-.368,.186);
  o.quaternion.copy(f.turn);o.rotateZ(.78*roll);o.rotateX(.69*roll);
  o.scale.setScalar(f.size*(1+.45*ease(v/.42)));
  if(v>.56){
   f.resting=true;
   for(const r of o.children[0].userData.ranges)r.act=f.id==='apple1'?{type:f.id,fruit:f}:null
  }
  if(!f.landed&&v>=0){f.landed=true;effect('apple')}

 }
}
// Bees leave through the slot, fan out and circle home.
const swarm=[];
for(let i=0;i<5;i++){
 const q=group(scene),b=group(q),w=group(q,0,.071,0);
 const choco='#50302a';
 ball(b,'#ffbd19',0,0,0,.092,.087,.143);
 for(const z of [-.066,.017])ball(b,choco,0,0,z,z<0?.086:.095,z<0?.081:.091,.032);
 ball(b,choco,0,.019,.12,.088,.081,.073);
 for(const d of [-1,1]){
  ball(b,white,.042*d,.035,.18,.013,.017,.01);
  beam(b,choco,[.036*d,.066,.135],[.064*d,.125,.17],.006,.005,6);
  ball(b,choco,.064*d,.125,.17,.013);
  ball(w,'#fffcef',.087*d,.048,-.024,.104,.028,.064,12).rotation.z=d*.49
 }
 combine(b,false);combine(w,false);q.visible=false;
 swarm.push({q,w,i})
}
const beeDirection=new V();
function beePath(out,i,u,life){
 const a=i*2.4+u*(2.038+.19*i),s=ease(u/.95)*ease((life-u)/1.11);
 const r=.738+.13*i,exit=ease(min(u,life-u)/.392);
 out.copy(entrance);
 out.x+=s*(r*cos(a)+.22*sin(2.6*u));
 out.z-=.625*exit+s*(.172+.51*sin(a));
 out.y+=s*(1.027+.294*i+.218*sin(a*1.57))+.047*exit*sin(12*u);
 return exit
}
function flyBees(t){
 for(const {q,w,i} of swarm){
  const u=t-hiveAction.at-i*.225,life=5.3+i*.153;
  q.visible=u>0&&u<life;if(!q.visible)continue;
  const exit=beePath(q.position,i,u,life);
  beePath(beeDirection,i,min(u+.036,life),life);
  beeDirection.sub(q.position).normalize();
  q.rotation.set(-.53*beeDirection.y,Math.atan2(beeDirection.x,beeDirection.z),.274*cos(i+u*3),'YXZ');
  w.rotation.x=.31*sin(38*u);w.scale.x=.751+.249*cos(42*u);w.position.y=.094+.052*sin(42*u);
  q.scale.setScalar((1.018+.116*cos(i))*exit)
 }
}
let boostAt=-60,windOffset=0,boatAt=-40,smokeAt=-40;
function blocked(a){
 if(a?.type==='mail'&&quest.mail)return 'empty';
 if(a?.type==='letter'&&time-letterAt<1.17)return 'falling';
 if(a?.type==='hive'&&time-a.at<7.02)return 'cooldown';
 if(a?.type==='boat'&&time-boatAt<.76)return 'rocking';
}
function interact(hit){
 const a=hit?.act,p=hit?.point;
 if(!a){islandLog.debug('Interaction','miss');return}
 const target=a.catBush?'catBush':a.type;
 islandLog.action('Interaction','tap',{target});
 if(quest.leaving||modal)return;
 if(a.type==='lock'){inspectLock(true);return}
 if(paused)togglePause();
 enableAudio();const t=time, reason=blocked(a);
 if(reason){islandLog.action('Interaction','ignored',{target,reason});return}
 const leafColors=['#8ac742','#4fa544','#cfe659'],petals=['#fff3ce','#ff8471','#ffcf4a'];
 if(pickup(a))return;
 switch(a.type){
  case 'padlock':case 'door':
   if(a===redDoor||a.type==='padlock'){
    if(!quest.awake&&t-shakeAt>.58){shakeAt=t;playClip('Lock',.46)}
    return
   }
   a.goal=a.goal?0:1;break;
  case 'mail':
   quest.mail=true;letterAt=t;a.goal=1;break;
  case 'letter':openSheet('paper');break;
  case 'duck':
   for(const duck of ducks){duck.at=t+(a===duck?0:.25);splash(duck.x,.717,duck.z,duck.s*.609,duck.at+.505)}
   love(new V(a.x,1.17,a.z),t+.384);break;
  case 'pond':splash(p.x,.717,p.z,.46,t);break;
  case 'grass':case 'flower':case 'mushroom':
   a.at=t;plants.add(a);scatter(p,t,a.type==='grass'?6:5,a.type==='grass'?leafColors:petals,.425);
   if(a.catBush&&!quest.found&&!catVisiting){
    catAt=t;catSignal=false;quest.found=quest.filled;catVisiting=!quest.found;
    changed(quest.found?'found':'checkEmptyBowl')
   }
   if(a.blooms&&!quest.flower){
    const nearest=a.blooms.reduce((best,v,i)=>v.distanceToSquared(p)<a.blooms[best].distanceToSquared(p)?i:best,0);
    quest.flower=true;take('flower',pickedBloom(a,nearest))
   }
   break;
  case 'hive':
   a.at=t;break;
  case 'mill':
   if(!quest.fixed)return;
   windOffset+=spinBoost(t-boostAt);boostAt=t;
   scatter(hub,t,16,leafColors,2.43);break;
  case 'captain':
   if(quest.boarded&&!quest.installed)showMissingPaddle(t);
   else if(thoughtAt!==null&&!quest.found)askForCat(t);
   return;
  case 'boat':
   checkBoat();return;
  case 'sea':oceanLeap(p,t);break;
  case 'tree':
   a.at=t;scatter(p,t,9,leafColors,.867);shakeApples(a,t,p);break;
  case 'cat':petAt=t;love(cat.position.clone().add(new V(0,1,0)),t);break;
  case 'smoke':smokeAt=t;scatter(flue,t,7,petals,.86);break;
 }
 islandLog.action('Animation','start',{target,goal:a.goal});
 if(a.type!=='tree'||!a.fruit.length)effect(a.type);
 dirty=true
}
function spinBoost(age){return TAU*2.67*ease(age/3.72)}
function updateInteractions(t,dt){
 if(t-letterAt>2.04)mailAction.goal=0;
 for(const a of hinges){
  const mail=a===mailAction;
  a.value+=clip(a.goal-a.value,-dt*1.97,dt*(mail?2.71:1.55));
  a.pivot.quaternion.copy(a.rest).multiply(spinQ.setFromAxisAngle(mail?axisX:axisY,(mail?1.947:-1.846)*ease(a.value)))
 }
 deliver(t);
 for(const a of plants)flutter(a,t);
  for(const [i,{q,at,turn,x,z,s,wings}] of ducks.entries()){
   const age=t-fedAt-i*.34;
   q.visible=quest.fed&&age>=0;if(!q.visible)continue;
   const swim=ease(age/1.57);
   const u=t-at,v=pulse(u,1.718),bounce=pulse(u,.523)+.66*pulse(u-.586,.481);
   q.position.set(3.48+(x-3.48)*swim+.095*v*sin(6*u),.724+.315*bounce-.28*(1-ease(age/.5)),1.07+(z-1.07)*swim+.119*v);
   q.scale.setScalar(s*(.2+.8*ease(age/.4)));
  q.rotation.set(-.26*bounce,turn+.82*v*sin(u*5.7),.235*v*sin(u*12.7));
  wings.forEach((wing,i)=>{wing.rotation.z=(i?1:-1)*v*(1.166+.838*sin(u*25.8))})
 }
 for(const f of fishPool)updateFish(f,t);
 for(const s of splashes)updateSplash(s,t);
 dropFruit(t);flyBees(t);runCat(t);updateMotes(t);updateLove(t);tickQuest(t,dt)
}
// Orthographic orbit and time controls
const initPitch=PI/4;
let panX=0,panY=0,toX=0,toY=0;
let yaw=0,pitch=initPitch,zoom=1,az=0,el=initPitch,goal=1,aspect=1,frame=13,paused=false,time=0,dirty=true;
function resize(){
 const w=innerWidth,h=innerHeight,s=min(max(1.22,devicePixelRatio),2,2440/w,1700/h,sqrt(3180000/(w*h)));
 renderer.setPixelRatio(s);renderer.setSize(w,h,false);
 const size=renderer.getDrawingBufferSize(new T.Vector2());
 buffer.setSize(size.x,size.y);occlusion.setSize(Math.ceil(size.x*.65),Math.ceil(size.y*.65));stepUV.value.set(1/size.x,1/size.y);
 aspect=w/h;dirty=true
}
// Project a sparse set of outermost points to keep the full diorama inside the initial frame.
const anchors=[];
for(let obj of [land,...sway.map(item=>item.q),boat]){
 obj.updateWorldMatrix(true,true);
 const mesh=obj.children[0],v=mesh.geometry.attributes.position;
 for(let i=0;i<v.count;i+=19)if(obj!==land||v.getY(i)>=waterLevel-.001)anchors.push(new V().fromBufferAttribute(v,i).applyMatrix4(mesh.matrixWorld))
}
anchors.push(flue.clone().add(new V(.68,1.45,-.268)));
// Preserve the original foreground margin for the rocking boat and its wake.
anchors.push(new V(3.235,.488,7.32));
function compose(){
 const side=new V(cos(yaw),0,-sin(yaw)),up=new V(-sin(pitch)*sin(yaw),cos(pitch),-sin(pitch)*cos(yaw));
 let low=0,high=hub.dot(up)+2.055*Math.hypot(up.dot(new V(cos(.097),0,-sin(.097))),up.y),extent=0;
 for(let v of anchors){
  let h=v.dot(up);low=min(low,h);high=max(high,h);extent=max(extent,abs(v.dot(side)))
 }
 const padB=innerHeight<=510?clip(72/innerHeight,.145,.26):clip(100/innerHeight+.032,.14,.184);
 const padT=.051;
 frame=max(13.34,(high-low)/(1-padT-padB),max(15.6,extent*2.123)/aspect);
 const offset=(high+low)*.5-frame*(padB-padT)*.5;
 const center=up.multiplyScalar((aspect<.824?.16:offset)+(zoom-1)*.418 +panY).addScaledVector(side,panX);
 const k=ease(inspect),turn=yaw+k*Math.atan2(sin(lockYaw-yaw),cos(lockYaw-yaw)),elev=pitch+(.131-pitch)*k;
 const view=new V(sin(turn)*cos(elev),sin(elev),cos(turn)*cos(elev));
 const span=frame/zoom;
 const height=span*Math.pow(max(1.69,2.167/aspect)*lockRig.scale.x/1.168/span,k)*(quest.leaving?1+.42*ease((time-sailAt)/6):1);
 const y=height/2,x=y*aspect;
 Object.assign(camera,{left:-x,right:x,top:y,bottom:-y});
 camera.updateProjectionMatrix();units.value=height*stepUV.value.y;
 center.lerp(lockCenter,k);
 if(quest.leaving)center.lerp(new V(1.8,1,2.7),ease((time-sailAt)/3));
 camera.position.copy(center).addScaledVector(view,37);
 camera.lookAt(center);camera.updateMatrixWorld();
 viewHeight.value.set(camera.position.y,cos(elev),sin(elev));
 // An orthographic shift along the view ray leaves the projection unchanged
 // while keeping nearby tree crowns out of the inspection foreground.
 lockRig.position.copy(lockOrigin).addScaledVector(view,6*ease((k-.18)/.79));
 if(lockRig.userData.lifted!==(k>.18)){
  lockRig.userData.lifted=k>.18;
  lockRig.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=k<=.18})
 }
}
function animate(t){
 clock.value=t;
 wheel.rotation.z=.32+(quest.fixed?(t-repairedAt)*.49+windOffset+spinBoost(t-boostAt)-TAU*2.67:0);
 for(const {q,phase,speed,action} of sway){
  q.rotation.z=.026*sin(t*speed+phase)+.011*sin(t*1.57)+.129*pulse(t-action.at,1.57)*sin((t-action.at)*13);
  q.rotation.x=.018*cos(t*.74+phase)
 }
 boat.position.y=waterLevel+.028+.048*sin(t*1.216)+.014*sin(t*2.529);
 boat.rotation.x=.048*sin(t*1.45);boat.rotation.z=.034*cos(t*1.129);boat.rotation.y=.157+.042*sin(t*.574);
 const bu=t-boatAt,bp=pulse(bu,.76);
 boat.position.y+=bp*.074;
 boat.rotation.z+=.19*bp*sin(TAU*bu/.76);
 if(!quest.leaving)updateTie();
 for(let i=0;i<4;i++){
  let a=(t*.196+i*.25)%1;
  steam[i].position.copy(flue).add(new V(a*a*.716+.046*sin(3*a+t),.049+a*1.429,-a*.293));
  steam[i].scale.setScalar(.023+sin(a*PI)**.728*(.759+.529*a)).multiplyScalar(1+1.22*pulse(t-smokeAt,2));
  const q=clouds[i];q.visible=inspect<.46;
  const narrow=aspect<1.39,portrait=aspect<.85;
  const halfW=frame*aspect*.5,halfH=frame*.5;
  const width=[3.59,3.036,3.284,3.436][i]*min(1.1,narrow?.76:aspect*.631);
  const h=width*.5625;
  const sx=i%2?1:-1,sy=i<2?1:-1;
  const x=sx*(halfW-width*.5-.396)+.201*sin(.079*t+i*1.86);
  let y=halfH*(portrait?[.494,.409,-.467,-.578][i]:narrow?[.714,.63,-.676,-.648][i]:[.461,.567,-.456,-.407][i]);
  y=sy*min(abs(y),halfH-h*.5-.382);
  q.position.set(x-panX,y-panY,-22-i).applyMatrix4(camera.matrixWorld);
  q.scale.set(width,h,1);
 }
}
function setZoom(k,x=0,y=0){
 const before=goal;goal=clip(k,.64,2.52);
 if(goal<=1){toX=0;toY=0}
 else if(goal<before){let f=(goal-1)/(before-1);toX*=f;toY*=f}
 else if(x||y){pan(x*(1/goal-1/before),y*(1/goal-1/before))}
 $('minus').disabled=goal<=.64;$('plus').disabled=goal>=2.52;
 $('gesture').textContent=goal>1?'右键平移':'滚轮缩放';dirty=true}
function pan(dx,dy){
 const limit=Math.min(1,Math.max(0,goal-1)*2.5);
 toX=clip(toX-dx*frame/innerHeight,-6.35*limit,6.35*limit);
 toY=clip(toY+dy*frame/innerHeight,-5.82*limit,5.82*limit);
 dirty=true
}
function home(){
 az=Math.round(yaw/TAU)*TAU;el=initPitch;setZoom(1);islandLog.action('Scene','home')
}
$('minus').onclick=()=>setZoom(goal/1.189);
$('plus').onclick=()=>setZoom(goal*1.189);
$('reset').onclick=home;
function toggle(btn,state,name){
 btn.setAttribute('aria-pressed',String(state));btn.title=name;btn.setAttribute('aria-label',name)
}
function togglePause(){
 paused=!paused;dirty=true;islandLog.action('Animation','pause',{paused})
}
const pointers=new Map();
canvas.oncontextmenu=e=>e.preventDefault();
const dist=()=>{let [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
let lastHover=0;
const isTap=(p,e)=>p?.tap&&!e.shiftKey&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<(e.pointerType==='touch'?10:5);
$('leaveLock').onclick=()=>inspectLock(false);
canvas.onpointerdown=e=>{
 if(modal||quest.leaving||dragged)return;
 if(inspecting){pressLock(e);return}
 if(inspect>0)return;
 if(e.button!==0&&e.button!==2&&e.pointerType==='mouse')return;
 if(e.button===0&&!pointers.size&&startPropDrag(e))return;
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,tap:e.button===0&&!e.shiftKey});
 if(pointers.size>1)for(const p of pointers.values())p.tap=false;
 canvas.classList.add('moving')
};
canvas.onpointermove=e=>{
 if(propDrag){moveProp(e);return}
 if(modal||quest.leaving||dragged)return;
 if(inspecting){dragLock(e);return}
 let p=pointers.get(e.pointerId);
 if(!p){
  if(e.pointerType==='mouse'&&!pointers.size&&e.timeStamp-lastHover>84){
   const a=pickAt(e.clientX,e.clientY)?.act;
   canvas.classList.toggle('hit',!!a&&a.type!=='sea');lastHover=e.timeStamp
  }
  return
 }
 if(isTap(p,e))return;
 p.tap=false;
 let dx=e.clientX-p.x,dy=e.clientY-p.y,prev=pointers.size===2?dist():0;
 p.x=e.clientX;p.y=e.clientY;
 if(pointers.size===1&&((e.buttons&2)||e.shiftKey)){pan(dx/zoom,dy/zoom)}
 else if(pointers.size===1){az-=dx*5.5/min(innerWidth,innerHeight);el=clip(el+dy*3/innerHeight,.316,1.436)}
 if(pointers.size===2&&prev>2){setZoom(goal*dist()/prev);pan(dx*.5/zoom,dy*.5/zoom)}
 dirty=true
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{
 if(propDrag?.id===e.pointerId)endProp(e,true);
 if(e.type!=='pointerup'&&(pointers.has(e.pointerId)||inspectPointer?.id===e.pointerId))
  islandLog.action('Interaction','cancel',{reason:e.type});
 if(inspectPointer?.id===e.pointerId)inspectPointer=null;
 pointers.delete(e.pointerId);if(!pointers.size)canvas.classList.remove('moving')
};
canvas.onpointerup=e=>{
 if(propDrag?.id===e.pointerId){endProp(e,false);return}
 if(inspecting){releaseLock(e);return}
 const pointer=pointers.get(e.pointerId),tapped=isTap(pointer,e);
 if(pointer&&!tapped)islandLog.action('Interaction','drag',{target:'camera',result:'end'});
 canvas.onpointercancel(e);
 if(tapped)interact(pickAt(e.clientX,e.clientY))
};
canvas.addEventListener('wheel',e=>{e.preventDefault();if(modal||quest.leaving||dragged||propDrag)return;if(inspecting){rollLock(e);return}if(inspect>0)return;setZoom(goal*Math.exp(-clip(e.deltaY*(e.deltaMode?18:1),-180,180)*.00131),e.clientX-innerWidth*.5,e.clientY-innerHeight*.5)},{passive:false});
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(modal){if(e.key==='Escape'&&modal!=='end')closeSheet();return}
 if(quest.leaving||dragged||propDrag)return;
 if(inspecting){
  if(e.key==='Escape')inspectLock(false);
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft')activeDrum=(activeDrum+(e.key==='ArrowRight'?1:2))%3;
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')moveDrum(activeDrum,e.key==='ArrowUp'?1:-1);
  else if(/^[1-9]$/.test(e.key)){
   const d=Number(e.key)-dialValue(tumblers[activeDrum]);if(d)moveDrum(activeDrum,d);activeDrum=(activeDrum+1)%3
  }else return;
  e.preventDefault();return
 }
 switch(e.key){
  case 'ArrowLeft':az-=.157;break;case 'ArrowRight':az+=.157;break;
  case 'ArrowUp':el=clip(el+.108,.316,1.436);break;case 'ArrowDown':el=clip(el-.108,.316,1.436);break;
  case '+':case '=':setZoom(goal*1.189);break;case '-':setZoom(goal/1.189);break;
  case 'p':case 'P':if(!e.repeat)togglePause();break;
  case 'Home':case '0':home();break;default:return
 }
 e.preventDefault();dirty=true
});
// Band-limited noise with two unsynchronised swells
let audio,master,sounding=true,fxBus,fxNoise;
function enableAudio(){
 if(!sounding||!window.AudioContext)return;
 if(!audio){
  try{audio=new AudioContext()}catch(error){islandLog.warn('Audio','init',{},error);return}
  master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
  const noise=audio.createBuffer(1,9*audio.sampleRate,audio.sampleRate),data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  fxNoise=noise;fxBus=audio.createGain();fxBus.connect(audio.destination);
  for(let i=0;i<2;i++){
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain(),lfo=audio.createOscillator(),amount=audio.createGain();
   source.buffer=noise;source.loop=true;filter.type='bandpass';filter.frequency.value=i?1130:384;filter.Q.value=.58;
   gain.gain.value=i?.063:.158;lfo.frequency.value=i?.219:.142;amount.gain.value=gain.gain.value*.69;
   lfo.connect(amount).connect(gain.gain);lfo.start();source.connect(filter).connect(gain).connect(master);source.start(0,i*4.53)
  }
 }
 if(audio.state==='suspended')audio.resume();
 master.gain.setTargetAtTime(.233,audio.currentTime,.25);
 fxBus.gain.setTargetAtTime(1,audio.currentTime,.025)
}
$('sound').onclick=()=>{
 sounding=!sounding;islandLog.action('Audio','toggle',{sounding});
 if(sounding)enableAudio();
 else if(audio)for(const bus of [fxBus,master])bus.gain.setTargetAtTime(0,audio.currentTime,.018);
 toggle($('sound'),sounding,sounding?'\u5173\u95ed\u58f0\u97f3':'\u5f00\u542f\u58f0\u97f3')
};
// Embedded WAVs share the mute bus. Decode each clip once, on first use.
const wavData={/* AUDIO */},clipBuffers=new Map();
let voice=null,voiceId=0;
async function playClip(name,level){
 if(!sounding||!fxBus)return;
 const spoken=name.startsWith('animalese_'),id=spoken?++voiceId:0;
 try{
  if(!clipBuffers.has(name)){
   const bytes=Uint8Array.from(atob(wavData[name]),c=>c.charCodeAt(0));
   clipBuffers.set(name,audio.decodeAudioData(bytes.buffer))
  }
  const buffer=await clipBuffers.get(name);
  if(!sounding||(spoken&&id!==voiceId))return;
  const source=audio.createBufferSource(),gain=audio.createGain();
  source.buffer=buffer;gain.gain.value=level;
  source.connect(gain).connect(fxBus);
  if(spoken){
   if(voice)voice.stop();
   voice=source;source.onended=()=>{if(voice===source)voice=null}
  }
  source.start()
 }catch(error){
  clipBuffers.delete(name);islandLog.warn('Audio','clip',{name},error)
 }
}
// Short synthesised foley. Reuse the surf noise for foliage, paper, and splashes.
function effect(kind){
 if(!sounding||!fxBus)return;
 const now=audio.currentTime;
 function play(from,to,len,delay,level,shape='sine'){
  const start=now+delay,end=start+len,env=audio.createGain(),noise=shape==='noise';
  const src=noise?audio.createBufferSource():audio.createOscillator();
  const filter=noise?audio.createBiquadFilter():src;
  if(noise){src.buffer=fxNoise;filter.type='bandpass';filter.Q.value=1.66;src.connect(filter)}
  else src.type=shape;
  filter.frequency.setValueAtTime(from,start);
  filter.frequency.exponentialRampToValueAtTime(to,end);
  env.gain.setValueAtTime(0,start);
  env.gain.linearRampToValueAtTime(level,start+len*(noise?.31:.101));
  env.gain.exponentialRampToValueAtTime(.0001,end);
  filter.connect(env).connect(fxBus);
  if(noise)src.start(start,Math.random()*6);else src.start(start);
  src.stop(end)
 }
 const rustle=(a,b,len,at,v)=>play(a,b,len,at,v,'noise');
 switch(kind){
  case 'click':play(702,307,.065,0,.062,'triangle');play(216,113,.095,.022,.041);break;
  case 'apple':play(309,122,.176,0,.091,'triangle');break;
  case 'hive':
   for(let i=0;i<4;i++)play(214+i*9,346-i*11,1.119,i*.394,.027,'triangle');
   break;
  case 'tree':case 'grass':
   for(let i=0;i<5;i++)rustle(1900+Math.random()*900,4900-i*500,.268+.034*i,i*.134,.326-i*.034);
   break;
  case 'sea':case 'pond':
   rustle(5400,640,.52,0,.29);break;
  case 'duck':
   for(let i=0;i<2;i++){play(550+130*i,229+40*i,.286,i*.31,.097,'triangle');play(1032,460,.24,i*.31,.027,'square')}break;
  case 'cat':play(468,806,.208,0,.092,'triangle');play(801,431,.468,.139,.108,'triangle');break;
  case 'boat':play(310,328,.52,0,.102);play(470,490,.62,.068,.073);rustle(3230,585,.77,.206,.169);break;
  case 'fail':play(290,202,.16,0,.11,'triangle');play(198,114,.26,.13,.103,'triangle');break;
  case 'mill':rustle(431,2000,2.34,0,.168);[523,659,784,1046].forEach((f,i)=>play(f,f,.72,.166*i,.058));break;
  case 'mail':play(262,140,.113,0,.131);rustle(4120,1820,.51,.374,.231);play(748,740,.353,1.17,.076);break;
  case 'door':play(428,166,.124,0,.091,'triangle');play(372,276,.446,.061,.062,'triangle');play(205,89,.162,.523,.093);break;
  case 'flower':case 'letter':play(884,879,.422,0,.071);play(1326,1318,.493,.118,.05);break;
  default:play(294,728,.343,0,.079)
 }
}
let last=performance.now();
function loop(now){
 const dt=clip((now-last)*.001,0,.1);last=now;
 if(!paused||dirty){
  if(!paused)time+=dt;
  const k=1-Math.exp(-dt*(pointers.size?29:11.4));
  panX+=(toX-panX)*k;panY+=(toY-panY)*k;
  yaw+=(az-yaw)*k;pitch+=(el-pitch)*k;zoom+=(goal-zoom)*k;
  dirty=Math.abs(toX-panX)+Math.abs(toY-panY)+Math.abs(az-yaw)+Math.abs(el-pitch)+Math.abs(goal-zoom)>.00015;
  if(!dirty){yaw=az;pitch=el;zoom=goal;panX=toX;panY=toY}
  tickLock(dt);compose();animate(time);updateInteractions(time,paused?0:dt);draw();
 }
 requestAnimationFrame(nextFrame)
}
window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',()=>{$('notice').textContent='正在恢复场景…';islandLog.error('Animation','interrupted','WebGL context lost')});
canvas.addEventListener('webglcontextrestored',()=>{$('notice').textContent='';resize();islandLog.info('Scene','restored')});
const nextFrame=islandLog.guard('Animation','frame',loop);
for(const name of ['onpointerdown','onpointermove','onpointerup'])
 canvas[name]=islandLog.guard('Interaction',name,canvas[name]);
/* QUEST */
islandLog.bind(()=>({
 phase:modal|| (quest.leaving?'离岛':inspecting?'密码盒':inspect?'返回小岛':'自由探索'),
 inventory:quest.bag.join(',')||'空',pending:remaining().join('、')||'无',
 mill:quest.fixed?'已修好':'缺叶片',inputs:quest.ingredients.join(','),
 cloth:quest.swipes,craft:quest.cuts.map(k=>Math.round(k*100)).join('/'),captain:quest.boarded?'已登船':quest.awake?'已醒':'睡眠',
 digits:tumblers.map(d=>dialValue(d)||'-').join(''), ducks:ducks.filter(a=>a.q.visible).length,
 cat:cat.visible,letter:letter.visible,doors:hinges.filter(a=>a!==mailAction).map(a=>a.goal).join(','),
 falling:falling.size,paused,sounding,yaw:+yaw.toFixed(2),zoom:+zoom.toFixed(2),
 pitch:+pitch.toFixed(2),time:+time.toFixed(1)
}));
resize();loop(last);
islandLog.info('Game','ready');
/* DEV_BRIDGE */
})();
