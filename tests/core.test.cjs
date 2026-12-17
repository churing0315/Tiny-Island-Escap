const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const build=require('../src/build.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
const {createIslandLogger,diagnosis}=new Function(read('logger.js')+read('debug.js')+';return {createIslandLogger,diagnosis}')();
const dev=()=>createIslandLogger({level:'DEBUG'});

test('正式版只留 WARN / ERROR，不可通过参数恢复面板',()=>{
 const log=createIslandLogger();
 log.debug('Test','debug');log.action('Scene','tap',{target:'lock'});
 log.warn('Audio','init',{reason:'denied'});log.error('Game','init',new Error('failed'));
 assert.deepEqual(log.list().map(r=>r.level),['WARN','ERROR']);
 assert.deepEqual(log.list()[1].recent,['Scene.tap lock']);
 const html=build();
 assert.doesNotMatch(html,/islandTools|installIslandTools|island-debug|island-hits|DEV_BRIDGE|view\(name\)/);
 assert.match(html,/level:'WARN'/);
 assert.match(build(true),/islandTools.connect/);
});
test('离线构建可重复、内联脚本可解析',()=>{
 for(const flag of [false,true]){
  const html=build(flag);
  assert.equal(html,build(flag));
  assert.doesNotMatch(html,/<script[^>]+src=|\/\* (THREE|SCENE) \*\//);
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,3);
  for(const m of scripts)new Function(m[1])
 }
});
test('环形日志只保留最后 200 条，读取副本不改变缓存',()=>{
 const log=dev();
 for(let i=0;i<450;i++)log.debug('Game','step',{i});
 const rows=log.list();
 assert.equal(rows.length,200);
 assert.equal(rows[0].data.i,250);rows[199].data.i=0;
 assert.equal(log.list().at(-1).data.i,449)
});
test('限制 UTF-8 大小，跳过模型、二进制和 data URI',()=>{
 const log=dev(),obj={};obj.self=obj;
 log.info('Scene','model',{model:obj,bytes:new Uint8Array(8192),asset:'data:audio/a;base64,AAA',id:'cat'});
 assert.deepEqual(log.list()[0].data,{id:'cat'});
 for(let i=0;i<300;i++)log.error('Test','heavy',new Error('汉'.repeat(800)+i),{source:String(i),value:'汉'.repeat(10000)});
 const sizes=log.list().map(r=>Buffer.byteLength(JSON.stringify(r)));
 assert.ok(sizes.length>0&&Math.max(...sizes)<=3072);
 assert.ok(sizes.reduce((a,b)=>a+b)<=96*1024)
});
test('相同错误跨操作合并，超出时间窗口重新记录',()=>{
 let t=1;const log=createIslandLogger({now:()=>t,level:'DEBUG'});
 log.error('Scene','hit','bad');t+=200;log.action('Game','tap');log.error('Scene','hit','bad');
 t+=3001;log.error('Scene','hit','bad');
 assert.deepEqual(log.list().map(r=>r.count),[2,undefined,1])
});
test('异常保留原对象、状态快照和最近动作，不吞错',()=>{
 const log=dev(),err=Error('broken');
 let phase='自由探索';log.bind(()=>({phase}));
 log.action('Scene','tap',{target:'cat'});
 assert.throws(log.guard('Interaction','tap',()=>{throw err}),x=>x===err);
 phase='密码盒';
 const fault=log.list().at(-1);
 assert.equal(fault.state.phase,'自由探索');assert.match(fault.stack,/broken/);
 assert.deepEqual(fault.recent,['Scene.tap cat'])
});
test('运行时、Promise 和资源异常保留原因与来源',()=>{
 const log=dev(),listeners={};
 const win={addEventListener:(name,fn)=>listeners[name]=fn};
 log.listen(win);
 listeners.error({target:win,error:new Error('boom')});
 listeners.unhandledrejection({reason:'rejected'});
 listeners.error({target:{tagName:'IMG',src:'file:///tmp/texture.png?secret'}});
 log.resource('data:application/octet-stream;base64,AAAA');
 const rows=log.list();
 assert.deepEqual(rows.map(r=>r.event),['runtime','promise','resource','resource']);
 assert.equal(rows[1].reason,'rejected');assert.equal(rows[2].data.source,'texture.png');
 assert.equal(rows[3].data.source,'embedded')
});
test('诊断限制 3000 字符，保留最新 15 条操作和 5 条异常',()=>{
 const log=createIslandLogger({level:'DEBUG',now:()=>42});log.bind(()=>({phase:'密码盒'}));
 for(let i=10;i<35;i++)log.action('Game','step'+i,{target:'x'.repeat(100)});
 for(let i=10;i<17;i++)log.error('Scene','fail','failure'+i+'!'.repeat(400));
 const report=diagnosis(log,'Chrome');
 assert.ok(report.length<=3000);assert.match(report,/密码盒/);assert.match(report,/failure16/);
 assert.doesNotMatch(report,/failure11|step19/);
 assert.equal(report.match(/Game.step/g).length,15);assert.equal(report.match(/Scene.fail/g).length,5)
});
