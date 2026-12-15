const fs=require('fs');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const three=read('build/three.module.min.js').replace(/export\s*\{([^}]+)\};?\s*$/,(_,names)=>'return {'+names.split(',').map(n=>n.replace(/(.+) as (.+)/,'$2:$1')).join(',')+'};');
const lib='/*\n'+read('LICENSE')+'\n*/\nconst THREE=(()=>{\n'+three+'\n})();';
const html=read('page.html').replace('/* THREE */',()=>lib).replace('/* SCENE */',()=>read('island.js'));
fs.writeFileSync('../index.html',html);
console.log('Built',Buffer.byteLength(html),'bytes');
