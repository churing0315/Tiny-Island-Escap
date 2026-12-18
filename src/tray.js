// A single transparent WebGL layer for all visible slots and the held object.
// Only redraw for a changed layout, pickup, hover or drag. No UI hit meshes.
function createTray(){
 const layer=document.createElement('canvas');
 layer.id='trayModels';layer.setAttribute('aria-hidden','true');
 document.body.append(layer);
 const uiScene=new T.Scene(),eye=new T.OrthographicCamera(0,1,1,0,.1,600);
 eye.position.z=300;
 const light=new T.DirectionalLight(0xfff1cf,2.25);
 light.position.set(-3,5,4);
 uiScene.add(light,new T.HemisphereLight(0xfffbef,0xffcbad,1.94));
 const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.69});
 const models=new Map(),poses={
  blade:[-.14,.14,-.73],saw:[-.24,-.26,-.52],paddle:[0,0,0],
  net:[.21,-.15,-.13],fish:[.12,-.23,.23],key:[.17,.24,.6],honey:[.25,.28,.09],
  flower:[.05,.03,-.23],apple1:[.16,-.32,-.13]
 };
 const sources={blade:looseBlade,saw:sawProp,paddle:oars[0].children[0],key:keyModel,net:fishingNet,fish:ingredientProps[recipe.indexOf('fish')],
  duckFood:duckBag,catFood:catSack,honey:honeyPot};
 let ui=null,raf=0,held=null;
 function model(id,geo){
  if(models.has(id))return models.get(id);
  // Use the same vertex buffers as the prop, without its world transform.
  const mesh=new T.Mesh(geo||sources[id].children[0].geometry,finish);
  const pose=group(uiScene),axis=group(pose);
  axis.rotation.set(...(poses[id]||[.18,-.19,.06]),'ZYX');
  if(id==='paddle'){
   for(const d of [-1,1]){
    const pivot=group(axis,0,0,d*.092),blade=d===1?mesh:mesh.clone();
    pivot.rotation.z=PI/2+d*.69;
    blade.rotation.x=1.43;
    pivot.add(blade)
   }
  }else axis.add(mesh);
  const bounds=new T.Box3().setFromObject(axis,true),size=bounds.getSize(new V());
  axis.position.copy(bounds.getCenter(new V())).negate();
  const result={pose,extent:max(size.x,size.y),at:-1000};
  models.set(id,result);return result
 }
 function arrange(){
  raf=0;
  const rect=$('inventory').getBoundingClientRect();
  if((!quest.bag.length&&!held)||!rect.width){layer.hidden=true;return}
  if(!ui){
   ui=new T.WebGLRenderer({canvas:layer,antialias:true,alpha:true});
   ui.setPixelRatio(min(2,devicePixelRatio));
   ui.setClearColor(0x000000,0);
  }
  layer.hidden=false;
  const left=held?0:Math.floor(rect.left),top=held?0:Math.floor(rect.top);
  const w=held?innerWidth:Math.ceil(rect.width)+2,h=held?innerHeight:Math.ceil(rect.height)+2;
  if(eye.right!==w||eye.top!==h){
   ui.setSize(w,h);eye.right=w;eye.top=h;eye.updateProjectionMatrix()
  }
  layer.style.left=left+'px';layer.style.top=top+'px';
  for(const {pose} of models.values())pose.visible=false;
  const now=performance.now();
  for(const slot of held&&!held.slot?[...slots,null]:slots){
   const id=slot?slot.dataset.item:held.id;if(!id)continue;
   const active=held?.id===id,r=(active?held.ghost:slot).getBoundingClientRect();
   const {pose,extent,at}=model(id);
   const intro=clip((now-at)/345,0,1),pop=sin(intro*PI);
   const hover=!held&&slot.matches(':hover');
   pose.visible=true;pose.position.set(r.left+r.width/2-left,h-(r.top+r.height/2-top),active?90:0);
   pose.scale.setScalar(min(r.width,r.height)/extent*(hover?.91:.846)*(.64+.36*intro+.26*pop));
   pose.rotation.y=(hover?.37:active?-.27:0)+.62*pop;
   pose.rotation.z=active?-.18:0;
   if(intro<1||active&&held.returning)request()
  }
  ui.render(uiScene,eye)
 }
 function request(){if(!raf)raf=requestAnimationFrame(arrange)}
 for(const slot of slots){
  slot.onpointerenter=request;slot.onpointerleave=request
 }
 new ResizeObserver(request).observe($('inventory'));
 window.addEventListener('resize',request);
 layer.addEventListener('webglcontextrestored',request);
 return {
  request,
  add(id,geometry){model(id,geometry).at=performance.now();request()},
  carry(item){held=item;request()},
  release(item){if(held===item){held=null;request()}}
 }
}

// A picked flower is part of the batched terrain. Extract the particular
// stalk and petals before the island removes them from the flower bed.
function pickedBloom(action,bloom){
 const geo=staticMesh.geometry,pos=[],idx=[],colors=[],normals=[];
 for(const part of action.ranges){
  if(part.bloom!==bloom)continue;
  const {start,original,indexStart,indexCount}=part,base=pos.length/3-start/3;
  for(let j=indexStart;j<indexStart+indexCount;j++)idx.push(geo.index.getX(j)+base);
  pos.push(...original);
  for(let j=start;j<start+original.length;j++){
   colors.push(geo.attributes.color.array[j]);normals.push(geo.attributes.normal.array[j])
  }
  original.fill(0)
 }
 return geometry(pos,idx,colors,normals)
}
