// Movable puzzle props use the island's mesh builder and original ray picker.
function prop(type,parent,x,y,z,yaw=0){
 return tag(group(parent,x,y,z,yaw),{type})
}
const padlock=prop('padlock',scene,...house.localToWorld(new V(-.43,.78,1.52)).toArray(),-.425);
ring(padlock,'#694a3c',0,.035,0,.104,.039);
box(padlock,'#ca7925',0,-.103,0,.321,.268,.122,.061);
box(padlock,'#ffcc53',0,-.087,.03,.31,.24,.099,.054);
frontDisk(padlock,'#603327',0,-.063,.087,.04,.017);
box(padlock,dark,0,-.116,.09,.041,.073,.01);
combine(padlock);
const drawer=tag(group(lockRig,0,.239,.01),lockAction);
box(drawer,wood,0,0,0,1.23,.412,.077,.055);
box(drawer,'#532e20',0,0,.039,1.162,.356,.021,.031);
box(drawer,'#336863',0,0,.052,1.09,.308,.02,.05);
combine(drawer);
const keyModel=tag(group(drawer,0,0,.094),lockAction);
const brass='#ffcb48';
ring(keyModel,brass,-.245,0,0,.114,.033);
beam(keyModel,brass,[-.133,0,0],[.35,0,0],.038);
for(const x of [.18,.317])box(keyModel,brass,x,-.058,0,.071,.133,.056,.018);
combine(keyModel);drawer.visible=false;

const sawProp=prop('saw',scene,3.594,1.466,-2.657,2.7);
sawProp.rotation.z=-.44;
box(sawProp,'#b4cdcb',0,-.326,0,.213,.55,.042);
box(sawProp,dark,0,-.065,0,.337,.104,.115);
tube(sawProp,'#e75e32',[[-.117,-.092,0],[-.18,.143,0],[.006,.216,0],[.151,.17,0],[.112,-.074,0]],.063);
for(let d of [-1,1])ball(sawProp,gold,d*.101,-.062,.056,.029);
combine(sawProp);
const looseBlade=spareBlade.clone(true);
looseBlade.children[0].userData.ranges=spareBlade.children[0].userData.ranges.map(r=>({...r,act:{type:'blade'}}));
looseBlade.visible=true;
looseBlade.position.set(3.54,.806,-1.16);looseBlade.scale.setScalar(.785);
looseBlade.rotation.set(.052,.213,-.435);scene.add(looseBlade);targets.push(looseBlade.children[0]);
// Either rowlock accepts the pair. Each oar turns about its own pin.
const racks=[],oars=[];
for(const side of [1,-1]){
 const rack=prop('rack',boat,-.306,.5,side*.574);
 box(rack,'#803e22',0,.127,0,.376,.072,.12);
 for(const d of [-1,1])pill(rack,lightWood,d*.137,.115,0,.052,.31);
 box(rack,lightWood,0,.016,0,.4,.086,.137);
 combine(rack);racks.push(rack);
 const pin=group(boat,-.306,.687,side*.574);
 const oar=tag(group(pin,.5,0,0),boatAction);
 beam(oar,lightWood,[-.92,.04,0],[.691,0,0],.046,.089);
 ball(oar,wood,-.914,.04,0,.088,.068,.075);
 ball(oar,oak,.897,0,0,.441,.1,.253);
 ball(oar,'#ffce78',.897,.037,0,.412,.091,.232);
 ball(oar,'#c77939',.914,.074,0,.306,.064,.169);
 combine(oar);pin.visible=false;oars.push(pin);
}
const rearMill=group(scene,2.734,G,-2.017,PI+.097);
const feeder=prop('hopper',rearMill,0,1.83,1.019);
box(feeder,wood,0,0,0,1.35,.496,.35,.091);
box(feeder,'#704127',0,.228,0,1.16,.045,.305);
for(let d of [-1,1])box(feeder,lightWood,0,.25,d*.187,1.474,.084,.089);
for(let x of [-.421,0,.421]){
 frontDisk(feeder,'#914b2a',x,0,.178,.195,.043);
 frontDisk(feeder,'#64391f',x,0,.206,.164,.017)
}
combine(feeder);
const grinding=prop('hopper',rearMill,0,1.48,1.078);
pill(grinding,'#827461',0,0,0,.468,.169);
for(let i=0;i<12;i++){
 const a=i*TAU/12;
 box(grinding,'#e9c291',.453*cos(a),0,.453*sin(a),.072,.136,.073)
}
combine(grinding);
function sack(type,x,c){
 const q=prop(type,rearMill,x,.355,1.349);
 const cloth=group(q);cloth.scale.z=.85;
 lathe(cloth,0,0,0,[[.001,0,c],[.193,0,c],[.26,.081,c],[.269,.193,c],[.217,.341,c],[.089,.45,c],[.136,.537,c],[.158,.573,c],[.092,.607,c],[.001,.534,c]],32);
 ring(q,wood,0,.446,0,.104,.027,true);
 ball(q,lightWood,.043,.45,.09,.041);
 for(const dir of [-1,1])tube(q,cream,[[.043,.45,.094],[.045+dir*.04,.432,.109],[.045+dir*.066,.384,.133]],.025);
 const badge=group(q,0,0,.033);
 frontDisk(badge,white,0,.236,.19,.162,.043);
 if(type==='duckFood'){
  ball(badge,gold,0,.21,.217,.115,.064,.018);
  ball(badge,gold,.049,.292,.216,.058,.058,.019);
  ball(badge,red,.109,.278,.218,.04,.023,.014);
  ball(badge,dark,.061,.304,.237,.012)
 }else{
  ball(badge,wood,0,.202,.222,.079,.058,.018);
  for(let d of [-1,0,1])ball(badge,wood,d*.072,.287-.021*abs(d),.224,.031,.041,.013)
 }
 combine(q);return q
}
// Loose corn fills the trough. The cinched sack only appears in the tray.
const feedPile=prop('duckFood',rearMill,0,0,1.325);
box(feedPile,'#d98d2c',0,.405,0,1.14,.309,.487,.084);
ball(feedPile,'#efaa31',0,.528,0,.578,.139,.243);
{
 const saved=seed;
 for(let i=0;i<143;i++){
  const x=rand(-.53,.53),z=rand(-.201,.201);
  const y=.553+.108*sqrt(max(0,1-(x/.58)**2-(z/.25)**2))+rand(-.018,.017);
  const kernel=ball(feedPile,pick(['#ffde6d','#ffc546','#ffe693','#f9ad15']),x,y,z,.054,.04,.035,7);
  kernel.rotation.set(rand(-1,1),rand(0,PI),rand(-.54,.54))
 }
 seed=saved
}
combine(feedPile);
const duckBag=sack('duckFood',0,'#f3ba41'),catSack=sack('catFood',.31,'#54bda2');
duckBag.visible=catSack.visible=false;
function fruitShape(q,id){
 if(id==='apple'){
  for(const d of [-1,1])ball(q,'#f74b2e',d*.052,0,0,.106,.134,.114);
  ball(q,green,.054,.137,0,.088,.043,.045).rotation.z=.44
 }else if(id==='fish'){
  const fish=group(q);fish.scale.setScalar(.396);
  buildFish(fish,group(fish,-.259,0,0),catchColor)
 }else{
  box(q,'#ffac16',0,-.01,0,.262,.245,.218,.075);
  pill(q,red,0,.135,0,.13,.063);box(q,cream,0,-.005,.108,.159,.091,.023)
 }
}
const recipe=['apple','honey','fish'];
const ingredientProps=recipe.map((id,i)=>{
 const q=prop('hopper',rearMill,(i-1)*.421,1.83,1.266);
 fruitShape(q,id);q.scale.setScalar(.765);combine(q);q.visible=false;return q
});
// A short-handled landing net hanging on the seaward fence.
const fishingNet=prop('net',scene,-1.073,G,-3.831,PI+.064);
{
 const hoop=group(fishingNet,-.35,.474,.218),radius=.437,porcelain='#fffdf5';
 hoop.rotation.x=-.49;
 ring(hoop,porcelain,0,0,0,radius,.039,false,48);
 // Two crossing families of white cords bow out into a shallow pocket.
 for(const side of [-1,1])for(let i=-2;i<=2;i++){
  const offset=radius*i/2.86,span=sqrt(radius*radius-offset*offset);
  const cord=Array.from({length:9},(_,j)=>{
   const u=span*(j/4-1),depth=1-(u*u+offset*offset)/(radius*radius);
   return [(u+offset)*Math.SQRT1_2,side*(u-offset)*Math.SQRT1_2-.056*depth,.20*depth]
  });
  tube(hoop,'#ffffff',cord,.013,false,14,6)
 }
 const handle=group(hoop);
 handle.rotation.z=.441;
 beam(handle,porcelain,[.42,0,0],[1.19,0,0],.047);
 beam(handle,'#a3c9cf',[.413,0,0],[.56,0,0],.068,.057);
 pill(handle,porcelain,1.052,0,0,.068,.356).rotation.z=PI/2;
 combine(fishingNet);
 // The transparent disc lets a finger grab through the mesh openings.
 const geo=new T.CircleGeometry(radius,40);
 geo.applyMatrix4(hoop.matrix);geo.computeBoundingBox();
 const hit=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,visible:false}));
 hit.userData.ranges=[{bounds:geo.boundingBox,start:0,count:geo.index.count,act:fishingNet.userData.act}];
 fishingNet.add(hit);targets.push(hit)
}
const honeyPot=prop('honey',scene,...hive.localToWorld(new V(-.254,.489,.541)).toArray(),2.919);
honeyPot.scale.setScalar(1.58);fruitShape(honeyPot,'honey');combine(honeyPot);honeyPot.visible=false;
const bouquet=prop('hive',scene,...hive.localToWorld(new V(.201,.397,.417)).toArray(),2.919);
daisy(bouquet,0,0,0,'#ff8278',1.48,.185);tag(bouquet.children[0],hiveAction);combine(bouquet);bouquet.visible=false;
