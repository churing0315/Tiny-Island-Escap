// Inserted inside the scene closure only in the development build.
islandTools.connect({
 view(name){
  if(quest.leaving||dragged||propDrag)return;
  if(modal)closeSheet();
  if(name==='lock'){inspectLock(true);return}
  inspectLock(false);home();
  if(name==='rear'){az+=PI;el=.73}
  islandLog.action('Scene','preset',{target:name})
 },
 cameraKey:()=>[innerWidth,innerHeight,yaw,pitch,zoom,panX,panY,inspect,inspecting,modal,dragged?.id,quest.unlocked,quest.keyTaken,quest.swipes].join('/'),
 // Index large rigid triangle runs in local space. Preserve draw order and keep
 // the original expanded bounds for plants whose vertices move during play.
 index(){
  const cache=new WeakMap(),point=new V();
  function build(mesh){
   const geo=mesh.geometry,leaves=[];
   for(const r of mesh.userData.ranges){
    if(r.count<=576||r.act?.ranges){leaves.push(r);continue}
    const end=r.start+r.count;
    for(let start=r.start;start<end;start+=144){
     const count=min(144,end-start),bounds=new T.Box3();
     for(let i=start;i<start+count;i++)
      bounds.expandByPoint(point.fromBufferAttribute(geo.attributes.position,geo.index.getX(i)));
     leaves.push({start,count,bounds,act:r.act})
    }
   }
   function group(start,end){
    const bounds=new T.Box3();
    for(let i=start;i<end;i++)bounds.union(leaves[i].bounds);
    if(end-start<=12)return {bounds,items:leaves.slice(start,end)};
    const mid=(start+end)>>1;
    return {bounds,left:group(start,mid),right:group(mid,end)}
   }
   return group(0,leaves.length)
  }
  function query(node,ray,hits){
   if(!ray.intersectsBox(node.bounds))return;
   if(node.items)hits.push(...node.items);
   else{query(node.left,ray,hits);query(node.right,ray,hits)}
  }
  return (mesh,ray)=>{
   if(mesh.parent===cover)return mesh.userData.ranges;
   if(!cache.has(mesh))cache.set(mesh,build(mesh));
   const hits=[];query(cache.get(mesh),ray,hits);return hits
  }
 },
 probe(x,y,index){
  if(quest.leaving||modal)return ['none','近景'];
  if(inspecting){
   const z=lockZone({clientX:x,clientY:y});
   if(z?.key)return ['click','钥匙'];
   if(!z)return ['click','返回'];
   return z.i>=0?['drag','滚轮 '+(z.i+1)]:['blocked','盒面']
  }
  if(inspect>0)return ['blocked','镜头过渡'];
  const hit=dragged?dropHit(dragged.id,x,y,index):pickAt(x,y,true,index),a=hit?.act;
  if(dragged&&accepts(dragged.id,hit))return ['drop',a.type];
  if(a?.type==='cloth'||a?.type==='banana'||a===woodAction&&!quest.uncovered)return ['drag',a.type];
  if(!a)return ['none','无交互'];
  if(['logs','hopper','bowl','treeTail'].includes(a.type)||a===millAction&&!quest.fixed)return ['blocked',a.type];
  const reason=blocked(a);
  if(reason)return ['blocked',a.type+' · '+reason];
  return [a.type==='sea'?'sea':'click',a.catBush?'catBush':a.type]
 }
});
