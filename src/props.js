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
// Sweep a rounded, softly ridged peel from the cut stem to the blossom tip.
// Stations are x, y, radius and colour in fruit-local space.
function makeBanana(q){
 const stem='#99ad39',golden='#ffd331',tip='#86452a';
 const path=[
  [-.046,.213,.0001,tip],[-.048,.211,.02,tip],[-.054,.208,.025,'#826031'],
  [-.059,.205,.027,stem],[-.076,.196,.024,stem],[-.101,.183,.022,'#afbd36'],
  [-.126,.164,.024,'#c0cb3c'],[-.147,.139,.029,'#d7d93e'],[-.16,.112,.035,'#efdc37'],
  [-.166,.083,.041,'#ffdc35'],[-.165,.054,.047,golden],[-.155,.026,.053,golden],
  [-.137,-.002,.06,golden],[-.111,-.027,.065,golden],[-.08,-.047,.069,golden],
  [-.042,-.061,.072,golden],[0,-.066,.072,golden],[.043,-.064,.069,golden],
  [.083,-.056,.063,golden],[.12,-.04,.054,golden],[.153,-.016,.044,golden],
  [.18,.012,.033,'#ffcc29'],[.2,.043,.022,'#f5af25'],[.21,.062,.016,'#db8721'],
  [.212,.066,.016,tip],[.217,.075,.017,tip],[.221,.082,.012,tip],[.223,.085,.0001,tip]
 ];
 const sides=20;
 const peel=loft(q,path.map(([,y,r,c])=>[r,y,c]),(a,r,y,i)=>{
  const prev=path[max(0,i-1)],next=path[min(path.length-1,i+1)];
  const angle=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
  const width=r*(1+.038*cos(5*a));
  return [path[i][0]+sin(angle)*width*cos(a),y-cos(angle)*width*cos(a),width*sin(a)]
 },sides);
 // A warmer underside and pale inner curve keep the shape legible at slot size.
 const tint=peel.geometry.attributes.color;
 for(let i=9*sides;i<23*sides;i++){
  const shade=cos(TAU*(i%sides)/sides);
  tint.setY(i,tint.getY(i)-.19*shade);
  tint.setZ(i,tint.getZ(i)+.105*max(0,-shade))
 }
}
function fruitShape(q,id){
 if(id==='apple'){
  for(const d of [-1,1])ball(q,'#f74b2e',d*.052,0,0,.106,.134,.114);
  ball(q,green,.054,.137,0,.088,.043,.045).rotation.z=.44
 }else if(id==='banana'){
  makeBanana(q)
 }else{
  box(q,'#ffac16',0,-.01,0,.262,.245,.218,.075);
  pill(q,red,0,.135,0,.13,.063);box(q,cream,0,-.005,.108,.159,.091,.023)
 }
}
const recipe=['apple','banana','honey'];
const ingredientProps=recipe.map((id,i)=>{
 const q=prop('hopper',rearMill,(i-1)*.421,1.83,1.266);
 fruitShape(q,id);q.scale.setScalar(.765);combine(q);q.visible=false;return q
});
const tailRig=group(scene,-4.59,3.005,-1.43);
const monkey=prop('treeTail',tailRig,0,0,0);
tube(monkey,'#94512e',[[0,0,0],[.527,.489,-.116],[.93,.41,.025],[1.01,.119,.216],[.795,.049,.255],[.843,.209,.274]],.055,false,36,14);
ball(monkey,'#db904d',.843,.209,.274,.059,.059,.059,20);
combine(monkey);
const bunch=prop('banana',tailRig,.99,-.2,.284);
bunch.scale.setScalar(1.73);fruitShape(bunch,'banana');
combine(bunch);tailRig.visible=false;
// Local points on the fruit, its two ends and the stem held by the tail.
const bananaGrip=[[0,-.025,22],[-.111,-.027,14],[.083,-.056,14],[-.166,.083,12],[.18,.012,12],[-.076,.196,14]];
const honeyPot=prop('honey',scene,...hive.localToWorld(new V(-.254,.489,.541)).toArray(),2.919);
honeyPot.scale.setScalar(1.58);fruitShape(honeyPot,'honey');combine(honeyPot);honeyPot.visible=false;
const bouquet=prop('hive',scene,...hive.localToWorld(new V(.201,.397,.417)).toArray(),2.919);
daisy(bouquet,0,0,0,'#ff8278',1.48,.185);tag(bouquet.children[0],hiveAction);combine(bouquet);bouquet.visible=false;
