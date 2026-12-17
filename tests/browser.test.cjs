// Offline integration tests. Reuse the project's Playwright + installed Chrome.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const build=require('../src/build.cjs');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.dirname(process.execPath)]}));
const root=path.resolve(__dirname,'..');
const html=dev=>path.join(root,dev?'dev/风车小岛.html':fs.existsSync(path.join(root,'风车小岛.html'))?'风车小岛.html':'index.html');
let browser;
before(async()=>{browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})});
after(async()=>browser?.close());
async function open(t,dev=true,setup){
 const p=await browser.newPage({viewport:{width:860,height:580},offline:true,hasTouch:true});
 const errors=[];
 t.after(async()=>{await p.close();assert.deepEqual(errors,[])});
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 if(setup)await p.addInitScript(setup);
 const file=html(dev);
 assert.ok(fs.readFileSync(file,'utf8')===build(dev),'请重新构建 HTML');
 await p.goto(pathToFileURL(file).href);
 return p
}
const state=p=>p.evaluate(()=>islandLog.state());
const toggle=p=>p.keyboard.press('F2');
const view=(p,name)=>p.locator('[data-view="'+name+'"]').click();
const heat=p=>p.locator('#island-hits');
const ready=p=>p.waitForFunction(()=>islandLog.state().phase==='自由探索');
const settle=p=>p.waitForFunction(()=>islandLog.state().time>.7);

test('正式页面离线启动，F2 / H 无入口，点击海面仍可触发',async t=>{
 const p=await open(t,false);
 await ready(p);await toggle(p);await p.keyboard.press('h');
 assert.equal(await p.locator('#island-debug,#island-hits').count(),0);
 await p.mouse.click(74,350);
 assert.deepEqual(await p.evaluate(()=>islandLog.list()),[]);
 assert.equal((await state(p)).digits,'---')
});
test('开发面板初始收起、切换正背面、关闭后仍可拖动小岛',async t=>{
 const p=await open(t);await ready(p);
 assert.equal(await p.locator('#island-debug').isVisible(),false);
 await toggle(p);await view(p,'rear');
 await p.waitForFunction(()=>islandLog.state().yaw===3.14);
 await view(p,'front');
 await p.waitForFunction(()=>islandLog.state().yaw%6.28===0);
 await toggle(p);
 const initial=(await state(p)).yaw;
 await p.mouse.move(90,220);await p.mouse.down();await p.mouse.move(220,245,{steps:3});await p.mouse.up();
 await p.waitForFunction(n=>Math.abs(islandLog.state().yaw-n)>.3,initial);
 assert.ok(await p.evaluate(()=>islandLog.list().some(r=>r.event==='drag'&&r.data.target==='camera')))
});
test('真实热区可关闭，密码轮支持手机尺寸与触摸，退出保留数字',async t=>{
 const p=await open(t);await ready(p);await toggle(p);
 await p.locator('#heat').check();await toggle(p);
 await p.mouse.move(55,350);
 await p.waitForFunction(()=>document.querySelector('#island-probe').textContent==='sea');
 assert.equal(await heat(p).evaluate(c=>getComputedStyle(c).pointerEvents),'none');
 await p.mouse.click(55,350);
 assert.ok(await p.evaluate(()=>islandLog.list().some(r=>r.event==='start'&&r.data.target==='sea')));
 await toggle(p);await view(p,'lock');await toggle(p);
 await p.setViewportSize({width:393,height:760});
 await p.mouse.move(196,403);
 await p.waitForFunction(()=>document.querySelector('#island-probe').textContent==='滚轮 2');
 await p.waitForFunction(()=>{
  const c=document.querySelector('#island-hits');
  return c.getContext('2d').getImageData(c.width>>1,Math.floor(c.height*.53),1,1).data[2]===255
 });
 await p.touchscreen.tap(196,403);
 assert.equal((await state(p)).digits,'-1-');
 await p.keyboard.press('Escape');await ready(p);
 await p.keyboard.press('h');assert.equal(await heat(p).count(),0);
 assert.equal(await p.locator('#island-probe').count(),0);
 assert.equal((await state(p)).digits,'-1-')
});
test('重置清除密码、暂停、静音、视角和热区，旧页面回调无法回写',async t=>{
 const p=await open(t);await ready(p);
 const start=await state(p);
 assert.equal(start.digits,'---');assert.equal(start.cat,false);assert.equal(start.letter,false);
 await p.locator('#sound').click();await p.keyboard.press('p');
 assert.equal((await state(p)).paused,true);
 await toggle(p);await view(p,'rear');await view(p,'lock');await toggle(p);
 await p.keyboard.press('3');await p.keyboard.press('4');await p.keyboard.press('6');
 assert.equal((await state(p)).digits,'346');
 await toggle(p);await p.locator('#heat').check();
 await p.evaluate(()=>{window.oldRun=true;setTimeout(()=>document.body.dataset.stale='1',1200)});
 await Promise.all([p.waitForEvent('load'),p.locator('#restart').click()]);
 await ready(p);await settle(p);await p.waitForTimeout(1250);
 const reset=await state(p);
 for(const key of Object.keys(start))if(key!=='time')assert.equal(reset[key],start[key],key);
 assert.equal(await heat(p).count(),0);
 assert.equal(await p.evaluate(()=>Boolean(window.oldRun||document.body.dataset.stale)),false)
});
test('复制受限时提供可选择文本，完整日志可单独下载',async t=>{
 const p=await open(t,true,()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
 await ready(p);await toggle(p);await view(p,'lock');await p.locator('#copy').click();
 const report=await p.locator('textarea').inputValue();
 assert.ok(report.length<=3000);assert.match(report,/密码盒/);assert.match(report,/Puzzle.inspect/);
 const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
 const rows=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 assert.ok(rows.some(r=>r.event==='ready'))
});
test('WebGL 不可用时可以打开面板并找到初始化异常',async t=>{
 const p=await open(t,true,()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(name,...args){
   return name==='webgl2'?null:get.call(this,name,...args)
  }
 });
 await toggle(p);
 assert.match(await p.locator('#records').innerText(),/Game.init WebGL 2/);
 assert.equal(await p.locator('#heat').isDisabled(),true)
});
test('密码盒遮挡与旋转后热区服从同一条实际点击射线',async t=>{
 const p=await browser.newPage({viewport:{width:860,height:580},offline:true});
 t.after(()=>p.close());
 // Same projection technique as src/check/rightLock.cjs. Only expose a screen point.
 await p.setContent(build(true).replace('resize();loop(last);',`
  window.sill=()=>{
   const uv=lockCenter.clone().project(camera);
   return [(uv.x+1)*innerWidth/2,(1-uv.y)*innerHeight/2]
  };
  resize();loop(last);`));
 await ready(p);await p.keyboard.press('h');
 const point=()=>p.evaluate(()=>sill());
 const front=await point();
 await p.mouse.move(...front);
 await p.waitForFunction(()=>!document.querySelector('#island-probe').hidden);
 assert.notEqual(await p.locator('#island-probe').innerText(),'lock');
 await p.mouse.click(...front);
 assert.equal((await state(p)).phase,'自由探索');
 await toggle(p);await view(p,'rear');await toggle(p);
 await p.waitForFunction(()=>islandLog.state().yaw===3.14);
 const rear=await point();
 await p.mouse.move(...rear);
 await p.waitForFunction(()=>document.querySelector('#island-probe').textContent==='lock');
 await p.waitForFunction(()=>{
  const c=document.querySelector('#island-hits');
  const [x,y]=sill();
  const data=c.getContext('2d').getImageData(Math.floor(x*c.width/innerWidth)-1,Math.floor(y*c.height/innerHeight)-1,3,3).data;
  return data.some((v,i)=>i%4===3&&v===120)
 },null,{timeout:15000});
 await p.mouse.click(...await point());
 assert.equal((await state(p)).phase,'密码盒')
});
test('异常在 Chrome 中既进入本地日志，也保留浏览器原始报错',async t=>{
 const p=await browser.newPage({offline:true,viewport:{width:640,height:440}});
 t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(html(true)).href);
 await ready(p);
 await p.evaluate(()=>{
  setTimeout(islandLog.guard('Interaction','test',()=>{throw Error('tap failure')}),0);
  Promise.reject(Error('async failure'));
  THREE.DefaultLoadingManager.itemError('models/absent.glb')
 });
 await p.waitForFunction(()=>islandLog.list().some(r=>r.event==='promise')&&islandLog.list().some(r=>r.event==='test'));
 const faults=await p.evaluate(()=>islandLog.list().filter(r=>r.level==='ERROR'));
 assert.deepEqual(errors.sort(),['async failure','tap failure']);
 assert.deepEqual(faults.map(r=>r.event).sort(),['promise','resource','test']);
 assert.equal(faults.find(r=>r.event==='resource').data.source,'absent.glb');
 assert.ok(faults.every(r=>r.state.phase==='自由探索'))
});
