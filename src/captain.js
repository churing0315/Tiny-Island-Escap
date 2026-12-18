// The captain walks in world space, then rides in boat-local coordinates.
const captain=group(scene),navy='#24567a',coat='#257897',skin='#f2ac74',boots='#654433';
const captainAction={type:'captain'};
const capPart=(x,y,z)=>tag(group(captain,x,y,z),captainAction);
const capBody=capPart(0,.528,0),capHead=capPart(0,1.034,0);
const legs=[],thighs=[],arms=[];
ball(capBody,coat,0,0,0,.258,.314,.194);
ball(capBody,navy,0,-.141,0,.247,.132,.186);
for(let i=0;i<3;i++)ball(capBody,gold,0,.103-i*.09,.19,.023);
tube(capBody,'#ed6037',[[-.181,.19,.095],[0,.14,.167],[.181,.19,.095]],.045);
combine(capBody);
ball(capHead,skin,0,.021,0,.305,.31,.286);
ball(capHead,white,0,-.137,.045,.319,.259,.283);
ball(capHead,skin,0,.021,.066,.297,.222,.264);
for(const d of [-1,1]){
 const thigh=capPart(.115*d,.347,0);
 beam(thigh,navy,[0,0,0],[0,0,.208],.102,.093);
 combine(thigh);thighs.push(thigh);
 const leg=capPart(.115*d,.347,0);
 pill(leg,navy,0,-.127,0,.092,.249);
 ball(leg,boots,0,-.258,.036,.106,.086,.14);
 combine(leg);legs.push(leg);
 const arm=capPart(d*.219,.664,0);
 beam(arm,coat,[0,0,0],[.045*d,-.26,0],.089,.079);
 pill(arm,cream,.045*d,-.226,0,.084,.046);
 ball(arm,skin,.045*d,-.335,.014,.092,.102,.086);
 combine(arm);arms.push(arm);
 ball(capHead,skin,d*.288,0,0,.063,.08,.067);
 ball(capHead,'#ed9164',d*.179,-.047,.267,.055,.032,.021);
 ball(capHead,'#422e24',d*.113,.054,.302,.029,.043,.024);
 ball(capHead,white,d*.109,-.105,.322,.128,.062,.063).rotation.z=-.24*d;
 ball(capHead,white,d*.119,.121,.28,.077,.026,.031).rotation.z=-.15*d
}
ball(capHead,'#ed8757',0,-.037,.347,.084,.077,.082);
pill(capHead,navy,0,.226,0,.333,.141);
ball(capHead,white,0,.316,-.032,.383,.159,.368);
ball(capHead,navy,0,.18,.24,.315,.042,.238);
frontDisk(capHead,gold,0,.256,.339,.064,.028);combine(capHead);
captain.visible=false;
const doorWalk=new T.CatmullRomCurve3([[-2.49,1.18,-.09],[-2.69,1.12,.322],[-2.76,G,.947],[-2.65,G,1.35]].map(p=>new V(...p)));
const toPier=new T.CatmullRomCurve3([[-2.314,G,1.475],[-2.44,G,1.91],[-1.59,G,2.89],[-.715,.935,4.153],[-.86,.898,5.654]].map(p=>new V(...p)));
const byBowl=new V(-2.303,G,1.113);
const bowlYaw=Math.atan2(kibbleGroup.position.x-byBowl.x,kibbleGroup.position.z-byBowl.z);
let wakeAt,thoughtAt=null,careAt=null,jumpAt=null,missingAt=null,sailAt,strokeIndex=-1;

// Reuse the tabby's face without registering another pick target.
const thought=group(scene);
ball(thought,white,.38,.84,0,.547,.496,.155,32);
ball(thought,white,.118,.299,0,.094);
ball(thought,white,.018,.105,0,.059);
combine(thought,false,false);
const portrait=new T.Mesh(head.children[0].geometry,clay);
portrait.position.set(.38,.765,.164);portrait.scale.setScalar(1.08);
thought.add(portrait);thought.visible=false;
function askForCat(t){
 thoughtAt=t;playClip('animalese_cat_hungry',.56);
 islandLog.action('Character','askForCat')
}
function animateThought(t){
 const u=t-thoughtAt;
 thought.visible=u<1;
 if(!thought.visible)return;
 capHead.getWorldPosition(thought.position);
 thought.quaternion.copy(camera.quaternion);
 thought.translateY(.47+.054*u);
 const pop=ease(u/.126)*(1-ease((u-.858)/.142));
 const size=clip(38*(camera.top-camera.bottom)/innerHeight,1,1.7);
 // Bring the enlarged mobile bubble clear of the cottage eaves.
 thought.translateZ(2.4*size);
 thought.scale.setScalar(size*pop*(1+.086*pulse(u,.29)))
}
function showMissingPaddle(t){
 missingAt=t;playClip('animalese_nooar',.56);islandLog.action('Character','missingPaddle')
}
// The centre bench is .418 high and the floor is .158 above the boat origin.
const seatY=.158,seatYaw=-1.03;
function moveCaptain(t){
 if(!quest.awake)return;
 const age=t-wakeAt;if(age<.45)return;
 captain.visible=true;
 const exit=ease((age-.45)/1.18);
 if(exit>=.67&&redDoor.goal){redDoor.goal=0;effect('door');changed('doorClosed')}
 // Turn toward the dish, take two steps, then lower the head to inspect it.
 const walk=ease((age-1.83)/.7),turn=ease((age-1.58)/.49);
 const look=ease((age-2.49)/.45);
 let walking=exit<1||walk>0&&walk<1?1:0,pat=0,sit=0,row=0;
 captain.scale.setScalar(.96*ease((age-.45)/.3));
 captain.position.copy(doorWalk.getPoint(exit)).lerp(byBowl,walk);
 captain.rotation.y=-.354+.92*exit+(bowlYaw-.566)*turn;
 if(age>=3.28&&thoughtAt===null&&!quest.found)askForCat(t);
 if(eatAt!==null&&t-eatAt>.43&&walk===1&&careAt===null){
  careAt=t;islandLog.action('Character','care')
 }
 const approach=careAt===null?0:ease((t-careAt)/.56);
 const waiting=thoughtAt!==null&&!quest.found;
 const scan=waiting?((t-thoughtAt)%2.55-1.44):0;
 const glance=pulse(scan,1.06);
 const speak=thoughtAt===null?0:pulse(t-thoughtAt,.56);
 const bend=look*(1-glance)*(1-approach);
 capHead.rotation.set(.08+.58*bend-.115*speak,.96*glance*sin(TAU*scan/1.06),.067*speak);
 if(careAt!==null){
  const u=t-careAt,march=ease((u-2.46)/3.34);
  pat=pulse(u-.43,1.97);
  captain.position.lerp(toPier.getPoint(march),approach);
  const dir=toPier.getTangent(march);
  captain.rotation.y=bowlYaw+(1.781-bowlYaw)*approach+(Math.atan2(dir.x,dir.z)-1.781)*ease((u-2.14)/.54)+1.626*ease((march-.884)/.116);
  capHead.rotation.set(.55*pat+.08*(1-approach)+.58*bend,.084*sin(4*t)*approach,.093*pat);
  walking=(approach<1||march>0&&march<1)?1:0;
  if(march===1&&jumpAt===null)jumpAt=t;
  if(jumpAt!==null){
   const jump=ease((t-jumpAt)/1.12);
   sit=ease((jump-.46)/.54);
   if(!quest.boarded){
    captain.position.lerp(boat.localToWorld(new V(0,seatY,0)),jump);
    captain.position.y+=sin(jump*PI)*.855;
    const turn=seatYaw+boat.rotation.y-captain.rotation.y;
    captain.rotation.y+=Math.atan2(sin(turn),cos(turn))*jump;
    if(jump===1){
     quest.boarded=true;boat.add(captain);changed('boarded');
     if(!quest.installed)showMissingPaddle(t)
    }
   }
   if(quest.boarded){
    row=quest.leaving?ease((t-sailAt)/.68):0;
    captain.position.set(0,seatY,0);
    captain.rotation.y=seatYaw+(-PI/2-seatYaw)*row;
    capHead.rotation.set(-.23+.26*row,.56*(1-row)+.084*sin(4*t),0)
   }
  }
 }
 const waveTime=missingAt===null?0:t-missingAt;
 const wave=quest.installed?0:pulse(waveTime,1.86);
 if(wave>0){
  capHead.rotation.y+=.68*wave*sin(10.4*waveTime);
  capHead.rotation.z=.14*wave*cos(10.4*waveTime)
 }
 const lean=row*.193*cos(4*(t-(sailAt??t)));
 capBody.rotation.x=.31*pat+lean+.17*bend;
 capHead.position.set(0,1.034-.243*pat-.042*bend,.115*pat+.53*lean+.094*bend);
 if(thoughtAt!==null&&(thought.visible||t-thoughtAt<1))animateThought(t);
 legs.forEach((leg,i)=>{
  const d=i?1:-1;
  thighs[i].visible=sit>0;
  thighs[i].scale.z=max(.001,sit);
  leg.position.z=.208*sit;
  leg.rotation.x=d*walking*.47*sin(t*12);
  const arm=arms[i];
  arm.scale.y=1;arm.position.y=.664;arm.position.z=0;
  arm.rotation.set(-d*walking*.54*sin(t*12)-.72*sit,0,d*.126);
  if(wave>0){
   arm.rotation.z=d*(.126+ease(wave*1.65)*(2.19+.36*sin(waveTime*13)));
   arm.rotation.x+=.28*wave
  }
  if(pat>0){
   // Reach toward the moving head during each bite.
   const target=captain.worldToLocal(head.localToWorld(new V(0,.211,.018)));
   if((target.x>0)===!!i){
    const reach=ease(pat*1.8);
    arm.position.z=.171*reach;
    arm.position.y=.664-.071*reach;
    target.y+=.054*sin(t*11);target.sub(arm.position);
    arm.scale.y=1+reach*clip(target.length()/.335-1,0,.46);
    const rest=new V(d*.045,-.335*arm.scale.y,.014).normalize();
    arm.quaternion.slerp(new T.Quaternion().setFromUnitVectors(rest,target.normalize()),reach)
   }
  }
 })
}
function remaining(){
 return [['installed','船桨'],['awake','船长'],['filled','装盆'],['found','小猫']].filter(([key])=>!quest[key]).map(([,name])=>name)
}
function checkBoat(){
 if(remaining().length){
  boatAt=time;effect('fail');islandLog.action('Game','notReady');return
 }
 if(!quest.boarded||quest.leaving)return;
 quest.leaving=true;sailAt=time;line.visible=false;
 document.body.classList.add('sailing');home();pointers.clear();effect('boat');changed('leaving')
}
function finishTrip(t){
 const u=t-sailAt,k=clip((u-.52)/7,0,1),stroke=4*u;
 boat.position.x=1.856+16*k*k+max(0,frame*aspect*.708-14)*k**4;
 boat.position.z=6.244+3.1*ease(k);
 boat.rotation.y=.157-.48*ease(u/1.95);
 boat.rotation.z+=.062*sin(stroke);
 const lift=ease(u/.68),cycle=Math.floor((stroke-.88)/TAU);
 for(const [i,pin] of oars.entries()){
  const side=i?-1:1;
  // Sweep both blades aft during immersion and recover above the water.
  pin.rotation.set(0,side*(-PI/2+.49*cos(stroke))*lift,(-.224-.31*sin(stroke))*lift,'YXZ');
  const arm=arms[1-i],grip=captain.worldToLocal(pin.localToWorld(new V(-.345,.04,0))).sub(arm.position);
  arm.scale.y=1+lift*(grip.length()/.338-1);
  const rest=new V(side*.045,-.335*arm.scale.y,.014).normalize();
  arm.quaternion.slerp(new T.Quaternion().setFromUnitVectors(rest,grip.normalize()),lift);
  if(cycle>strokeIndex&&u<7.52){
   const tip=pin.localToWorld(new V(1.56,0,0));
   splash(tip.x,waterLevel,tip.z,.48,t)
  }
 }
 strokeIndex=cycle;
 if(u>=8.45&&!modal){
  islandLog.action('Game','complete');openSheet('end')
 }
}
