// Printed newspaper illustrations and the saw in the crafting close-up.
function icon(id){
 const paw='<g fill="#7b402a"><ellipse cx="32" cy="44" rx="8" ry="6"/><circle cx="23" cy="37" r="3.2"/><circle cx="32" cy="34" r="3.2"/><circle cx="41" cy="37" r="3.2"/></g>';
 const food=`<path fill="#46b59d" d="M25 17L19 6q10-5 13 0 4-5 13-1l-6 13q25 32 8 39-16 5-31 0Q2 51 25 17Z"/><path d="M23 17h18" stroke="#975326" stroke-width="5"/><circle cx="32" cy="40" r="15" fill="#fff7dc"/><g stroke="none">${paw}</g>`;
 const body={
  saw:'<path fill="#e3f1ef" d="M5 50L36 14l14 15-6 6-5-1 1 5-6 1v5l-6 1v5l-7-1v5h-6l-3 3Z"/><path fill="#ed6a37" fill-rule="evenodd" d="M30 15 44 4q5-3 9 2l7 9q3 4-2 10l-10 9ZM41 16l6-6 7 9-5 6Z"/><path stroke="#83a5ad" d="M12 50l21-23"/>',
  apple:'<path fill="#ed4e34" d="M32 20Q5 8 7 34q5 31 25 22 20 9 25-22Q59 8 32 20Z"/><path d="M32 21Q33 11 26 6" stroke-width="4"/><path fill="#8bb83a" d="M33 16Q34 1 52 5q-4 14-19 11Z"/><path stroke="#ffb18a" stroke-width="5" d="M16 33q0-6 6-7"/>',
  fish:'<path fill="#ff7841" d="M18 28Q2 10 5 25l3 7-3 8q-2 13 13-4C34 57 58 44 61 32 57 17 38 16 32 19l-9-6-2 11Z"/><path d="M21 38Q40 42 57 35 45 49 28 43Z" fill="#ffedbc" stroke="none"/><path fill="#ffc448" d="M37 33q-18-7-10 6 5 0 10-6Z"/><circle cx="49" cy="28" r="5" fill="#fffaf2"/><circle cx="50" cy="28" r="2" fill="#472b20" stroke="none"/>',
  honey:'<rect fill="#f9a427" x="12" y="17" width="40" height="41" rx="12"/><rect x="12" y="8" width="40" height="12" rx="4" fill="#d95635"/><path fill="#ffe097" d="M14 21h36q0 14-9 7-4 14-10 0-14 7-17-7Z"/><rect x="14" y="34" width="36" height="17" fill="#fff5ce" rx="3"/><path d="M32 36q12 12 0 12t0-12" fill="#e9950c" stroke="none"/>',
  catFood:food,
  mill:'<path fill="#fff0c9" d="M20 18h24l6 41H14Z"/><path fill="#d65335" d="M9 22 31 3l24 19Z"/><path d="M27 58V48a5 5 0 0 1 10 0v10" fill="#539789"/>'+[45,135,225,315].map(n=>'<path transform="rotate('+n+' 32 29)" fill="#fff1cf" d="M32 29V2h9l-4 21Z"/>').join('')+'<circle fill="#d55333" cx="32" cy="29" r="5"/>'
 };
 return `<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#794727" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body[id]}</svg>`
}
function openSheet(which){
 if(modal)return;
 modal=which;document.body.classList.add('overlay');
 $(which).hidden=false;pointers.clear();canvas.classList.remove('moving');
 if(which==='craft')drawCuts();
 islandLog.action('Scene','open',{target:which})
}
function closeSheet(){
 if(!modal)return;
 $(modal).hidden=true;modal='';toolDrag=null;
 document.body.classList.remove('overlay');canvas.focus({preventScroll:true});dirty=true
}
$('paper').innerHTML=`<article>
 <div class="mast">✦　 CLOVER COVE　 •　 THE ISLAND DAILY　 ✦</div>
 <h1>A Special Feast for Kittens</h1>
 <div class="newsrow"><i></i><div class="recipe">
 <div class="raw" role="img" aria-label="苹果、蜂蜜和鱼">${recipe.map(icon).join('')}</div>
 <svg viewBox="0 0 300 47" fill="none" stroke="#64452e" stroke-linecap="round" stroke-width="4">
 <path d="M50 3Q52 25 115 39l-9-12m9 12-15 3M150 3v36m-10-11 10 12 10-12M250 3q-2 22-65 36l9-12m-9 12 15 3"/></svg>
 <div class="millpic">${icon('mill')}</div>
 <div class="down">↓</div>
 <div class="product">${icon('catFood')}</div>
 </div><i></i></div><footer></footer>
 </article><button class="back" aria-label="收起报纸">×</button>`;
for(const id of ['paper','craft']){
 $(id).onclick=e=>{if(!toolDrag&&(e.target===$(id)||e.target.closest('.back')))closeSheet()}
}
$('replay').onclick=()=>location.reload();
// Cutting uses the very same SVG paths for hit testing and paint.
const board=$('board');
const cutPath='M171 63 C165 145 179 196 236 221 S254 316 245 410';
board.innerHTML=`<defs>
 <linearGradient id="plank" x2="1" y2=".16"><stop stop-color="#eaa04e"/><stop offset=".47" stop-color="#ffda8b"/><stop offset="1" stop-color="#f5b563"/></linearGradient>
 <radialGradient id="scoop" cy=".27"><stop stop-color="#aa5929"/><stop offset="1" stop-color="#f7ba64"/></radialGradient>
 <pattern id="grain" width="41" height="290" patternUnits="userSpaceOnUse">
  <path d="M8-1C22 75-1 170 8 291M25-1C7 95 40 195 25 291" fill="none" stroke="#ba682f" stroke-width="2" opacity=".19"/>
 </pattern></defs>
 <rect x="6" y="6" width="538" height="454" rx="38" fill="#874427"/>
 <rect x="6" y="0" width="538" height="451" rx="38" fill="#b97140" stroke="#d39258" stroke-width="6"/>
 ${[77,155,233,311,389].map(y=>`<path d="M10 ${y}h530" stroke="#965832" stroke-width="5"/><path d="M10 ${y+4}h530" stroke="#d78c50" stroke-width="3"/>`).join('')}
 ${[0,1].map(i=>`<g transform="${i?'translate(550 0) scale(-1 1)':''}">
  <g class="scrap"><path d="${cutPath} H87 Q78 410 78 398 V76 Q78 63 95 63Z" fill="url(#plank)" stroke="#ab5e32" stroke-width="4"/>
   <path d="${cutPath} H78V63Z" fill="url(#grain)"/></g>
 </g>`).join('')}
 <g id="finishedOar"><g id="spoon">
 <path id="blank" d="${cutPath}Q275 428 305 410C296 316 257 246 314 221S385 145 379 63Q275 26 171 63Z" fill="url(#plank)" stroke="#f7c478" stroke-width="6"/>
 <use href="#blank" fill="url(#grain)" opacity=".15"/>
 <ellipse cx="275" cy="135" rx="82" ry="74" fill="url(#scoop)" stroke="#ffdb93" stroke-width="6"/></g>
 </g>
 <use id="secondOar" href="#spoon"/>
 ${[0,1].map(i=>`<g transform="${i?'translate(550 0) scale(-1 1)':''}">
  <path d="${cutPath}" class="guide" fill="none" stroke="#81532c" stroke-width="4" stroke-dasharray="9 7"/>
  <path d="${cutPath}" class="kerf" pathLength="1" fill="none" stroke="#773b1b" stroke-width="7" stroke-linecap="round"/>
  <circle class="notch" r="12" fill="#fff5ca" stroke="#2a9780" stroke-width="5"/>
 </g>`).join('')}
 <g id="handSaw"><g transform="translate(-13 -74) scale(1.52)">${icon('saw').replace('<svg ','<svg width="64" height="64" ')}</g></g>`;
let toolDrag=null;
const guides=[...board.querySelectorAll('.guide')],kerfs=board.querySelectorAll('.kerf');
const cutLength=guides[0].getTotalLength();
function tipAt(i,k){
 const v=guides[i].getPointAtLength(k*cutLength);return {x:i?550-v.x:v.x,y:v.y}
}
function drawCuts(){
 const active=toolDrag?.side??quest.cuts.findIndex(n=>n<1);
 quest.cuts.forEach((v,i)=>{
  kerfs[i].setAttribute('stroke-dasharray',v+' 1');
  board.querySelectorAll('.scrap')[i].classList.toggle('cut',v>=1);
  const p=tipAt(0,v),dot=board.querySelectorAll('.notch')[i];
  dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.style.opacity=v>=1?0:1
 });
 if(active<0){$('handSaw').style.display='none';return}
 const p=tipAt(active,quest.cuts[active]);
 $('handSaw').setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+(toolDrag?7*sin(p.y*.19):0)+')')
}
const boardPoint=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
board.onpointerdown=e=>{
 if(toolDrag||e.button!==0||quest.crafted)return;
 const p=boardPoint(e);
 let side=quest.cuts.findIndex((k,i)=>{const a=tipAt(i,k);return k<1&&Math.hypot(p.x-a.x,p.y-a.y)<38});
 if(side<0&&e.target.closest('#handSaw'))side=quest.cuts.findIndex(n=>n<1);
 if(side<0)return;
 board.setPointerCapture(e.pointerId);
 const tip=tipAt(side,quest.cuts[side]);
 toolDrag={side,id:e.pointerId,x:p.x-tip.x,y:p.y-tip.y};drawCuts()
};
board.onpointermove=e=>{
 if(!toolDrag||e.pointerId!==toolDrag.id)return;
 const {side,x,y}=toolDrag,p=boardPoint(e),k=quest.cuts[side];
 let best=k,dist=42;
 for(let j=k;j<min(1.01,k+.27);j+=.01){
  const a=tipAt(side,min(j,1)),d=Math.hypot(a.x+x-p.x,a.y+y-p.y);
  if(d<dist){best=j;dist=d}
 }
 if(best<=k)return;
 quest.cuts[side]=best>.966?1:best;
 if(Math.floor(best*9)>Math.floor(k*9))effect('click');
 if(quest.cuts[side]===1){
  toolDrag=null;effect('apple');islandLog.action('Puzzle','cut',{side});
  if(quest.cuts.every(v=>v===1)){
   quest.crafted=true;woodPile.visible=false;spend('saw');take('paddle');
   board.classList.add('done');
   document.querySelector('#craft p').textContent='做好了一对船桨！';
   islandLog.action('Inventory','craft',{target:'paddle',count:2});
   const scrap=board.querySelectorAll('.scrap')[side];
   scrap.addEventListener('transitionend',()=>{if(modal==='craft')closeSheet()},{once:true});
   setTimeout(()=>{if(modal==='craft')closeSheet()},760)
  }
 }
 drawCuts()
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
 if(toolDrag?.id===e.pointerId){toolDrag=null;drawCuts()}
};
