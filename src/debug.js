// Loaded before Three.js so initialization errors are available even without WebGL.
function diagnosis(log,env){
 const rows=log.list(),s=log.state();
 const latest=(predicate,n)=>rows.filter(predicate).reverse().sort((a,b)=>(b.last??b.at)-(a.last??a.at)).slice(0,n);
 const faults=latest(r=>r.level==='ERROR'||r.level==='WARN',5);
 const actions=latest(r=>r.level==='INFO',15);
 const time=r=>new Date(r.last??r.at).toISOString().slice(11,19);
 const label=r=>time(r)+' '+r.module+'.'+r.event;
 const brief=r=>Object.entries(r.data).map(([k,v])=>k+'='+v).join(' ');
 const lines=[
  '风车小岛 DEV · '+s.phase+' · 时间 UTC',
  '异常（新到旧）',
  ...faults.map(r=>(label(r)+' ×'+r.count+' '+r.reason+' '+brief(r)).slice(0,198)),
  faults[0]?.stack?.split('\n').slice(1,3).join('\n').slice(0,190),
  '状态 '+JSON.stringify(s).slice(0,350),
  '道具 '+(s.inventory||'空')+' · 待完成 '+(s.pending||'无'),
  '环境 '+env.slice(0,140),
  '操作（新到旧）',
  ...actions.map(r=>(label(r)+' '+brief(r)).slice(0,75))
 ];
 return lines.filter(Boolean).join('\n').slice(0,3000)
}

function installIslandTools(log){
 document.title+=' · 开发版 F2 调试';
 if(performance.getEntriesByType('navigation')[0]?.type==='reload')log.action('Game','reset',{result:'reloaded'});
 const panel=document.createElement('aside');
 panel.id='island-debug';panel.hidden=true;
 const shadow=panel.attachShadow({mode:'open'});
 shadow.innerHTML=`
 <style>
 :host{position:fixed;left:8px;top:10px;z-index:10;width:min(300px,88vw);max-height:calc(100dvh - 20px);
  overflow:auto;overscroll-behavior:contain;background:#102e3bee;color:#edf9ff;border-radius:14px;
  font:13px/1.55 system-ui;box-shadow:0 4px 20px #0a223947;user-select:text}
 :host([hidden]){display:none}
 section{padding:10px 12px}
 nav{background:#103443;position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;padding:8px 12px}
 b{font-size:15px}button{border:0;background:#d9f6f2;color:#103443;padding:7px 9px;margin:2px;border-radius:7px;cursor:pointer;font:inherit;font-weight:600}
 button:hover{background:white}button:disabled{opacity:.5}pre,textarea{font:12px/1.65 monospace;overflow-wrap:anywhere;white-space:pre-wrap}
 pre{margin:6px 0}textarea{width:96%;height:90px}
 small{display:block;color:#a6cdd5;margin:6px 0}output{color:#ffe597}label{display:block;padding-top:10px}
 </style>
 <nav><b>风车小岛 · 开发</b><button id="close">收起 F2</button></nav>
 <section>
 <button id="copy">复制诊断信息</button><button id="export">导出日志</button>
 <output id="status"></output><textarea hidden readonly aria-label="手动复制诊断"></textarea>
 <pre id="state"></pre>
 <div id="presets" hidden>
 <button data-view="front">正面 / 初始镜头</button><button data-view="rear">背面</button>
 <button data-view="lock">密码盒近景</button>
 </div>
 <button id="restart">重置游戏</button>
 <label><input id="heat" type="checkbox"> 交互热区</label>
 <small>绿 · 点击　蓝 · 拖拽　黄 · 可投放　红 · 受限<br>色块为分批采样，指针标签为实时判定。收起后仍可检查，按 H 关闭热区。</small>
 <details open><summary>近期日志</summary><pre id="records"></pre></details>
 </section>`;
 document.body.append(panel);
 const get=id=>shadow.getElementById(id);
 let game,timer,stopMap;
 function refresh(){
  const s=log.state();
  get('state').textContent=game?
   [s.phase+'  '+s.digits+'  '+(s.paused?'暂停':'运行')+'  '+(s.sounding?'有声':'静音'),
    '鸭子 '+s.ducks+'  猫 '+(s.cat?'可见':'隐藏')+'  信件 '+(s.letter?'可见':'隐藏'),
    '门目标 '+s.doors+'  落果 '+s.falling,
    '道具 '+s.inventory,'待完成 '+s.pending,'风车 '+s.mill+'  投料 '+s.inputs,
    '掀布 '+s.cloth+'/3  锯线 % '+s.craft+'  船长 '+s.captain,
    '视角 '+s.yaw+' / '+s.pitch+'  缩放 '+s.zoom].join('\n'):s.phase;
  get('records').textContent=log.list(12).reverse().map(r=>
   r.level+' '+r.module+'.'+r.event+' '+(r.reason||JSON.stringify(r.data))+(r.count>1?' ×'+r.count:'')).join('\n')
 }
 function toggle(){
  panel.hidden=!panel.hidden;
  if(panel.hidden)clearInterval(timer);
  else{refresh();timer=setInterval(refresh,450)}
 }
 get('close').onclick=toggle;
 get('heat').disabled=true;
 get('heat').onchange=()=>{
  stopMap?.();stopMap=null;
  if(get('heat').checked)stopMap=showHits(game)
 };
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='F2'){e.preventDefault();toggle()}
  if(e.code==='KeyH'&&game&&shadow.activeElement?.tagName!=='TEXTAREA')get('heat').click()
 });
 // Touch devices can also long-press the existing audio control.
 document.getElementById('sound').addEventListener('contextmenu',e=>{e.preventDefault();toggle()});
 panel.addEventListener('keydown',e=>{if(e.key!=='F2'&&e.code!=='KeyH')e.stopPropagation()});
 get('restart').onclick=()=>{
  log.action('Game','reset',{result:'reload'});
  location.reload()
 };
 get('presets').onclick=e=>{
  if(!e.target.dataset.view)return;
  game.view(e.target.dataset.view);
  document.getElementById('view').focus({preventScroll:true});
  refresh()
 };
 get('copy').onclick=async()=>{
  const note=get('status'),field=shadow.querySelector('textarea');
  const text=diagnosis(log,[innerWidth+'×'+innerHeight,'DPR '+devicePixelRatio,navigator.userAgent].join(' '));
  field.hidden=true;
  try{await navigator.clipboard.writeText(text);note.textContent='已复制 '+text.length+' 字符'}
  catch{field.hidden=false;field.value=text;field.select();note.textContent='剪贴板不可用，请手动复制下方文本'}
 };
 get('export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(log.list(),null,2)],{type:'application/json'}));
  a.download='clover-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 };
 return {connect(api){game=api;get('presets').hidden=false;get('heat').disabled=false;refresh()}}
}

function showHits(game){
 const layer=document.createElement('canvas'),tip=document.createElement('div');
 layer.id='island-hits';tip.id='island-probe';
 layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;image-rendering:pixelated;z-index:2;pointer-events:none';
 tip.style.cssText='position:fixed;z-index:3;pointer-events:none;background:#092935ed;padding:4px 8px;border-radius:6px;font:13px monospace';
 tip.hidden=true;document.body.append(layer,tip);
 const ctx=layer.getContext('2d'),colors={drop:'#ffe24ca1',sea:'#47e99424',click:'#22eb7378',drag:'#2c8fff99',blocked:'#ff353590'};
 const pointer=document.getElementById('view'),index=game.index();
 function cell(col,row,w,h){
  const [kind]=game.probe((col+.5)*innerWidth/w,(row+.5)*innerHeight/h,index);
  ctx.clearRect(col,row,1,1);
  if(colors[kind]){ctx.fillStyle=colors[kind];ctx.fillRect(col,row,1,1)}
 }
 let x,y,frame,key='',cursor=0,again=0,focus=-1;
 function move(e){x=e.clientX;y=e.clientY}
 function leave(){x=undefined;tip.hidden=true}
 pointer.addEventListener('pointermove',move);
 pointer.addEventListener('pointerleave',leave);
 function paint(now){
  const next=game.cameraKey();
  if(next!==key){
   key=next;cursor=0;again=0;focus=-1;
   const step=Math.max(5,Math.sqrt(innerWidth*innerHeight/4200));
   layer.width=Math.ceil(innerWidth/step);layer.height=Math.ceil(innerHeight/step)
  }
  const w=layer.width,h=layer.height,deadline=performance.now()+8;
  if(x!==undefined){
   const u=Math.floor(x*w/innerWidth),v=Math.floor(y*h/innerHeight);
   if(focus!==u+v*w){
    focus=u+v*w;
    cell(u,v,w,h)
   }
   const [kind,name]=game.probe(x,y);
   tip.hidden=false;tip.textContent=name;
   tip.style.color=kind==='blocked'?'#ff9080':kind==='drag'?'#80cfff':kind==='none'?'white':'#88ffae';
   tip.style.left=Math.max(0,Math.min(innerWidth-tip.offsetWidth,x+14))+'px';
   tip.style.top=Math.max(0,y-32)+'px'
  }
  // Bound CPU time per frame. Sample the centre of each cell through the real picker.
  while(now>=again&&performance.now()<deadline){
   // Start near the middle of the scene.
   const row=(Math.floor(cursor/w)+Math.floor(h*.45))%h;
   cell(cursor%w,row,w,h)
   if(++cursor===w*h){cursor=0;again=now+160;break}
  }
  frame=requestAnimationFrame(paint)
 }
 frame=requestAnimationFrame(paint);
 return ()=>{
  cancelAnimationFrame(frame);pointer.removeEventListener('pointermove',move);
  pointer.removeEventListener('pointerleave',leave);layer.remove();tip.remove()
 }
}
