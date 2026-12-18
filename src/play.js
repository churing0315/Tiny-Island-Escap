let drawerOpen=0,shakeAt=-10,fedAt=-10,repairedAt=0,millAt=null;
let page=0,dragged=null,propDrag=null,modal='',foldSide=1;
const names={saw:'锯子',paddle:'一对勺子船桨',blade:'风车叶片',duckFood:'鸭粮',key:'钥匙',apple1:'苹果',net:'白色抄网',fish:'鱼',flower:'花朵',honey:'蜂蜜',catFood:'猫粮'};
const slots=[...document.querySelectorAll('#inventory .slot')];
const tray=createTray();
const itemKind=id=>id==='apple1'?'apple':id;
function changed(event){
 dirty=true;islandLog.action('Game',event,{pending:remaining().join(',')})
}
function take(id,geo){
 if(quest.bag.includes(id))return;
 quest.bag.push(id);page=Math.floor((quest.bag.length-1)/6);
 islandLog.action('Inventory','take',{target:id});renderBag();effect('letter');
 tray.add(id,geo)
}
function spend(id){
 const i=quest.bag.indexOf(id);if(i<0)return;
 quest.bag.splice(i,1);renderBag();islandLog.action('Inventory','use',{target:id})
}
function pickup(a){
 switch(a.type){
  case 'net':if(!fishingNet.visible)return true;fishingNet.visible=false;break;
  case 'saw':if(!sawProp.visible)return true;sawProp.visible=false;break;
  case 'blade':if(quest.blade)return true;looseBlade.visible=false;quest.blade=true;break;
  case 'duckFood':if(!feedPile.visible)return true;feedPile.visible=false;break;
  case 'catFood':if(!catSack.visible)return true;catSack.visible=false;break;
  case 'honey':if(!honeyPot.visible)return true;quest.honey=true;honeyPot.visible=false;break;
  case 'apple1':
   if(!a.fruit.obj.visible)return true;
   a.fruit.obj.visible=false;falling.delete(a.fruit);
   take(a.type,a.fruit.obj.children[0].geometry);return true;
  case 'rack':checkBoat();return true;
  case 'cloth':case 'logs':case 'hopper':case 'bowl':return true;
  default:return false
 }
 take(a.type);return true
}
function renderBag(){
 page=clip(page,0,Math.floor(max(0,quest.bag.length-1)/6));
 for(const [i,slot] of slots.entries()){
  const id=quest.bag[page*6+i];
  slot.dataset.item=id||'';slot.title=names[id]||'';
  slot.setAttribute('aria-label',slot.title||'空位')
 }
 $('prevItems').hidden=page===0;$('nextItems').hidden=(page+1)*6>=quest.bag.length;
 tray.request();
 $('inventory').setAttribute('aria-label','道具栏 '+(quest.bag.map(id=>names[id]).join('、')||'空'))
}
// Roll up the leading edge and carry the stitched patches with the cloth.
// Work from the original vertices so a cancelled drag restores the last fold.
const linen=cover.children[0].geometry,flatLinen=linen.attributes.position.array.slice();
function setFold(k){
 const attr=linen.attributes.position,edge=1.08-2.27*k;
 for(let i=0;i<attr.count;i++){
  const x=flatLinen[3*i]*foldSide,y=flatLinen[3*i+1],z=flatLinen[3*i+2];
  const arc=max(0,x-edge),theta=arc/.165;
  const radius=.165-.044*arc;
  const curled=edge+radius*sin(theta);
  const lifted=y+radius*(1-cos(theta))+.12*arc;
  attr.setXYZ(i,arc?curled*foldSide:flatLinen[i*3],lifted,z)
 }
 attr.needsUpdate=true;linen.computeVertexNormals();
 linen.computeBoundingBox();linen.computeBoundingSphere();
 // Keep each picker range aligned with the deformed sheet.
 const v=new V();
 for(const r of cover.children[0].userData.ranges){
  r.bounds.makeEmpty();
  for(let i=r.start;i<r.start+r.count;i++)r.bounds.expandByPoint(v.fromBufferAttribute(attr,linen.index.getX(i)))
 }
}
function startPropDrag(e){
 const hit=pickAt(e.clientX,e.clientY)?.act;
 const type=hit===woodAction&&!quest.uncovered?'cloth':hit?.type;
 if(type==='net'){
  canvas.setPointerCapture(e.pointerId);
  dragged={id:'net',pointer:e.pointerId,startX:e.clientX,startY:e.clientY,tap:true};
  return true
 }
 if(type!=='cloth'||quest.uncovered)return false;
 if(!quest.swipes)foldSide=cos(cover.rotation.y-yaw)>=0?1:-1;
 canvas.setPointerCapture(e.pointerId);
 propDrag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0,
  threshold:clip(min(innerWidth,innerHeight)*.066,22,50)};
 return true
}
function moveProp(e){
 if(e.pointerId!==propDrag.id)return;
 const dx=e.clientX-propDrag.x,dy=e.clientY-propDrag.y;
 propDrag.distance=-dx>abs(dy)?-dx:0;
 setFold((quest.swipes+clip(propDrag.distance/propDrag.threshold,0,.96))/3);
 dirty=true
}
function endProp(e,cancel){
 if(!cancel)moveProp(e);
 const {distance,threshold}=propDrag;propDrag=null;
 const ok=!cancel&&inside(e)&&distance>=threshold;
 if(ok){
  quest.swipes++;effect('grass');
  if(quest.swipes===3){quest.uncovered=true;cover.visible=false;changed('uncovered')}
 }
 setFold(quest.swipes/3);
 if(paused&&ok)togglePause();
 dirty=true;islandLog.action('Interaction','drag',{target:'cloth',result:ok?'ok':'cancel',swipes:quest.swipes})
}
function inside(e){return e.clientX>=0&&e.clientY>=0&&e.clientX<innerWidth&&e.clientY<innerHeight}
// The missing sail has no triangles. Restrict its drop corridor to the
// projected open spoke, and require the hub itself to be visible.
function dropHit(id,x,y,index){
 if(id==='net'&&document.elementFromPoint(x,y)!==canvas)return null;
 const direct=pickAt(x,y,true,index);
 const point=v=>{v.project(camera);return new T.Vector2((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2)};
 // Do not let the cat's moving tail intercept a drop directly over its bowl.
 if(id==='catFood'&&direct?.act===catAction){
  const center=point(kibbleGroup.position.clone().add(new V(0,.165,0)));
  if(center.distanceTo(new T.Vector2(x,y))<.34*innerHeight*zoom/frame)return {act:bowlAction}
 }
 if(id!=='blade'||quest.fixed||cos(yaw-.097)<.1)return direct;
 const start=point(hub.clone()),axis=point(wheel.localToWorld(new V(1.98,0,0))).sub(start);
 const d=new T.Vector2(x,y).sub(start),u=clip(d.dot(axis)/max(axis.lengthSq(),.001),0,1);
 if(d.addScaledVector(axis,-u).length()>max(13,.165*axis.length()))return direct;
 const center=pickAt(start.x,start.y,true,index);
 return center?.act===millAction?center:direct
}
function accepts(id,hit){
 const a=hit?.act,kind=itemKind(id);
 switch(kind){
  case 'net':return a?.type==='sea';
  case 'saw':return a?.type==='logs'&&quest.uncovered&&!quest.crafted;
  case 'paddle':return (a?.type==='rack'||a===boatAction&&racks.some(r=>hit.point.distanceTo(r.getWorldPosition(new V()))<.68))&&!quest.installed;
  case 'key':return (a?.type==='padlock'||a===redDoor&&hit.point.distanceTo(padlock.position)<.49)&&!quest.awake;
  case 'duckFood':return !quest.fed&&(a?.type==='pond'||(a?.type==='flower'&&a.baseY<G));
  case 'catFood':return a===bowlAction&&!quest.filled;
  case 'blade':return a===millAction&&!quest.fixed&&cos(yaw-.097)>.1&&hit.point.distanceTo(hub)<.59;
  case 'flower':return a===hiveAction&&!quest.offered;
  default:return a?.type==='hopper'&&!quest.ingredients.includes(kind)&&!quest.milled&&recipe.includes(kind)
 }
}
function useItem(id,hit,fromFence=false){
 if(!accepts(id,hit)||(fromFence?id!=='net':!quest.bag.includes(id)))return false;
 const kind=itemKind(id);
 if(kind==='saw'){openSheet('craft');return true}
 if(!fromFence)spend(id);
 switch(kind){
  case 'net':
   oceanLeap(hit.point,time,fishPool[0]);effect('sea');take('fish');break;
  case 'key':quest.awake=true;wakeAt=time;redDoor.goal=1;padlock.visible=false;playClip('Unlock',.62);break;
  case 'duckFood':quest.fed=true;fedAt=time;effect('duck');splash(2.5,.717,1.65,.6,time);break;
  case 'catFood':quest.filled=true;kibbleGroup.visible=true;effect('letter');break;
  case 'paddle':quest.installed=true;for(const pin of oars)pin.visible=true;effect('boat');break;
  case 'flower':quest.offered=true;bouquet.visible=true;honeyPot.visible=true;hiveAction.at=time;effect('hive');break;
  case 'blade':quest.fixed=true;repairedAt=time;spareBlade.visible=true;effect('mill');break;
  default:quest.ingredients.push(kind);ingredientProps[recipe.indexOf(kind)].visible=true;effect('apple')
 }
 if(quest.fixed&&quest.ingredients.length===recipe.length&&millAt===null){
  millAt=time;islandLog.action('Windmill','grind')
 }
 changed(kind);return true
}
function moveItem(e){
 if(!dragged||dragged.pointer!==e.pointerId)return;
 if(!dragged.ghost){
  if(!dragged.slot){
   if(isTap(dragged,e))return;
   fishingNet.visible=false;enableAudio();if(paused)togglePause()
  }
  const ghost=document.createElement('div');ghost.className='dragItem';
  document.body.append(ghost);dragged.ghost=ghost;tray.carry(dragged)
 }
 const {ghost,id}=dragged;tray.request();
 ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
 ghost.classList.toggle('accept',inside(e)&&accepts(id,dropHit(id,e.clientX,e.clientY)))
}
function dropItem(e,cancel=false){
 if(!dragged||e.pointerId!==dragged.pointer)return;
 if(!cancel&&!dragged.ghost)moveItem(e);
 const item=dragged,{id,ghost,slot}=item;dragged=null;
 if(!ghost){
  if(!cancel)interact({act:fishingNet.userData.act});
  return
 }
 slot?.classList.remove('held');
 const hit=!cancel&&inside(e)?dropHit(id,e.clientX,e.clientY):null;
 const ok=hit&&useItem(id,hit,!slot);
 if(!slot&&!ok)fishingNet.visible=true;
 islandLog.action('Interaction','drop',{target:id,onto:hit?.act?.type||'-',result:ok?'ok':'return',reason:ok?'':!hit?'cancel':'invalid target or duplicate'});
 if(ok||!slot){tray.release(item);ghost.remove()}
 else{
  const r=slot.getBoundingClientRect();
  ghost.classList.remove('accept');
  const back=ghost.animate([{left:(r.x+r.width/2)+'px',top:(r.y+r.height/2)+'px',opacity:.2}],{duration:216,easing:'ease-out'});
  item.returning=true;tray.request();
  back.onfinish=()=>{tray.release(item);ghost.remove()}
 }
}
for(const slot of slots){
 slot.onpointerdown=e=>{
  const id=slot.dataset.item;
  if(!id||dragged||modal||inspecting||inspect>0||pointers.size||propDrag||e.button!==0||quest.leaving)return;
  e.preventDefault();enableAudio();if(paused)togglePause();
  slot.setPointerCapture(e.pointerId);
  dragged={id,pointer:e.pointerId,slot};moveItem(e)
 };
 slot.onpointermove=moveItem;
 slot.onpointerup=islandLog.guard('Inventory','drop',e=>dropItem(e));
 slot.onlostpointercapture=slot.onpointercancel=e=>dropItem(e,true)
}
window.addEventListener('blur',()=>{
 if(dragged)dropItem({pointerId:dragged.pointer},true);
 if(propDrag)endProp(null,true)
});
$('prevItems').onclick=()=>{if(!dragged){page--;renderBag()}};
$('nextItems').onclick=()=>{if(!dragged){page++;renderBag()}};
function tickQuest(t,dt){
 padlock.rotation.z=pulse(t-shakeAt,.58)*.42*sin((t-shakeAt)*32);
 if(quest.fixed)grinding.rotation.y=(t-repairedAt)*2.1;
 if(millAt!==null&&!quest.milled&&t-millAt>=1.52){
  quest.milled=true;quest.ingredients.length=0;ingredientProps.forEach(q=>q.visible=false);
  if(feedPile.visible){feedPile.position.x=-.29;feedPile.scale.x=.49}
  catSack.visible=true;effect('letter');changed('catFood')
 }
 moveCaptain(t);if(quest.leaving)finishTrip(t)
}
renderBag();
