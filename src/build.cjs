const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
function build(dev=false){
 const three=read('build/three.module.min.js').replace(/export\s*\{([^}]+)\};?\s*$/,(_,names)=>'return {'+names.split(',').map(n=>n.replace(/(.+) as (.+)/,'$2:$1')).join(',')+'};');
 const lib='/*\n'+read('LICENSE')+'\n*/\nconst THREE=(()=>{\n'+three+'\n})();';
 const bootstrap=read('logger.js')+
  "\nconst islandLog=createIslandLogger({level:'"+(dev?'DEBUG':'WARN')+"'});\nislandLog.listen(window);\n"+
  (dev?read('debug.js')+'\nconst islandTools=installIslandTools(islandLog);\n':'');
 const gameplay=['props.js','captain.js','sheets.js','tray.js','play.js'].map(read).join('\n');
 const clips={};
 for(const name of ['Lock','Unlock','animalese_cat_hungry','animalese_nooar']){
  clips[name]=fs.readFileSync(path.join(__dirname,'audio',name+'.wav')).toString('base64')
 }
 const scene=read('island.js').replace('{/* AUDIO */}',()=>JSON.stringify(clips))
  .replace('/* QUEST */',()=>gameplay).replace('/* DEV_BRIDGE */',()=>dev?read('bridge.js'):'');
 return read('page.html').replace('/* THREE */',()=>bootstrap+'</script>\n<script>\n'+lib).replace('/* SCENE */',()=>scene)
}
if(require.main===module){
 const dev=process.argv.includes('--dev');
 const root=path.join(__dirname,'..');
 // The original local workspace and GitHub distribution use different filenames.
 const name=dev?'dev/风车小岛.html':fs.existsSync(path.join(root,'风车小岛.html'))?'风车小岛.html':'index.html';
 const html=build(dev);
 fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});
 fs.writeFileSync(path.join(root,name),html);
 console.log('Built',name,Buffer.byteLength(html),'bytes')
}
module.exports=build;
