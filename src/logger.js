// Shared by the offline builds and Node tests. No network or persistent storage.
function createIslandLogger({level='WARN',now=Date.now}={}){
 const levels=['DEBUG','INFO','WARN','ERROR'], threshold=levels.indexOf(level);
 const slots=Array(200), encoder=new TextEncoder(), handled=new WeakSet();
 const size=row=>encoder.encode(JSON.stringify(row)).length;
 const limit=96*1024;
 let head=0,count=0,bytes=0,readState=()=>({phase:'初始化'});
 const recent=[];
 const cut=(v,n)=>String(v??'').slice(0,n);
 function fields(data,maxFields=16){
  const out=Object.create(null);
  if(!data||typeof data!=='object'||Array.isArray(data)||ArrayBuffer.isView(data))return out;
  let n=0;
  for(const key in data){
   if(++n>maxFields)break;
   if(!Object.hasOwn(data,key))continue;
   const v=data[key];
   if(['boolean','number','string'].includes(typeof v)&&!/^data:|^blob:/.test(v))
    out[cut(key,32)]=typeof v==='string'?cut(v,96):v
  }
  return out
 }
 function state(){
  try{return fields(readState(),20)}catch{return {phase:'状态读取失败'}}
 }
 const entryAt=i=>slots[(head+i)%slots.length];
 function discard(){
  bytes-=slots[head].size;slots[head]=undefined;
  head=(head+1)%slots.length;count--
 }
 function record(level,module,event,data,error){
  if(levels.indexOf(level)<threshold)return;
  try{
   const at=now(),fault=level==='ERROR'||level==='WARN';
   const row={at,level,module:cut(module,32),event:cut(event,56),data:fields(data)};
   if(fault){
    const message=error?.message??error??data?.reason;
    row.reason=typeof message==='object'?'非文本异常':cut(message,320);
    const key=JSON.stringify([level,row.module,row.event,row.reason,row.data.source]);
    // Fixed window from the first occurrence. No unbounded index of error keys.
    for(let i=count-1;i>=0;i--){
     const slot=entryAt(i);
     if(at-slot.row.at>3000)break;
     if(slot.key===key){
      slot.row.count++;slot.row.last=at;
      const updated=size(slot.row);bytes+=updated-slot.size;slot.size=updated;
      while(bytes>limit)discard();
      return
     }
    }
    row.count=1;row.last=at;
    row.stack=cut(error?.stack,720);row.recent=recent.slice(-5);row.state=state();
    append(row,key)
   }else append(row)
  }catch{} // Diagnostics must never replace a game exception.
 }
 function append(row,key){
  let length=size(row);
  if(length>3000){
   row.data={truncated:true};
   if(size(row)>3000)row.stack=cut(row.stack,160);
   if(size(row)>3000)row.state={phase:cut(row.state?.phase,32)};
   if(size(row)>3000)row.recent=row.recent?.slice(-1);
   if(size(row)>3000){row.reason=cut(row.reason,150);delete row.stack}
   length=size(row);
   if(length>3060)return
  }
  while(count===slots.length||bytes+length>limit)discard();
  slots[(head+count)%slots.length]={row,key,size:length};
  bytes+=length;count++
 }
 function action(module,event,data={}){
  recent.push(cut(module+'.'+event+(data.target?' '+data.target:''),64));
  if(recent.length>5)recent.shift();
  record('INFO',module,event,data)
 }
 function failure(module,event,error,data){
  if(error&&typeof error==='object'){
   if(handled.has(error))return;
   handled.add(error);queueMicrotask(()=>handled.delete(error))
  }
  record('ERROR',module,event,data,error)
 }
 function guard(module,event,fn){
  return function(...args){
   try{return fn.apply(this,args)}
   catch(error){failure(module,event,error);throw error}
  }
 }
 function listen(win){
  win.addEventListener('error',e=>{
   const node=e.target;
   if(node&&node!==win){
    if(!/^(IMG|SCRIPT|AUDIO|VIDEO|LINK|SOURCE)$/.test(node.tagName))return;
    resource(node.currentSrc||node.src||node.href,node.tagName);
   }else failure('Game','runtime',e.error??e.message,{line:e.lineno,column:e.colno})
  },true);
  win.addEventListener('unhandledrejection',e=>failure('Game','promise',e.reason))
 }
 function resource(url,kind='Three'){
  const source=/^(data:|blob:)/i.test(url)?'embedded':String(url||'').split(/[?#]/)[0].split(/[\\/]/).pop();
  record('ERROR','Scene','resource',{source,kind},'资源加载失败 '+kind)
 }
 return {
  bind:fn=>{readState=fn},state,action,guard,listen,resource,
  debug:(m,e,d)=>record('DEBUG',m,e,d),info:(m,e,d)=>record('INFO',m,e,d),
  warn:(m,e,d,err)=>record('WARN',m,e,d,err),error:(m,e,err,d)=>record('ERROR',m,e,d,err),
  list:(n=count)=>Array.from({length:Math.min(n,count)},(_,i)=>structuredClone(entryAt(Math.max(0,count-n)+i).row))
 }
}
