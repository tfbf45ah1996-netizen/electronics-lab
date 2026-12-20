import * as T from 'three'
import {scene} from '../scene/room.js'
import {nodes,parts} from '../board/layout.js'
import {titles} from '../experiments/lessons.js'
const $=id=>document.getElementById(id)
let ctx,gain,hum,timer,tune,live=false,ps=true
function tone(freq,d=.055,vol=.07,delay=0,end=freq){
 if(!ctx||!live)return
 const t=ctx.currentTime+delay,o=ctx.createOscillator(),v=ctx.createGain()
 o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
 v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(vol,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v);v.connect(gain);o.start(t);o.stop(t+d)
}
function audio(){
 if(!live&&!ctx)return
 try{
 if(!ctx){ctx=new AudioContext();gain=ctx.createGain();gain.connect(ctx.destination);hum=ctx.createGain();hum.connect(gain);const osc=ctx.createOscillator();osc.frequency.value=100;osc.connect(hum);osc.start()}
 if(live)ctx.resume()
 gain.gain.setTargetAtTime(live?+$('volume7').value/100:0,ctx.currentTime,.025)
 hum.gain.setTargetAtTime(ps?.014:0,ctx.currentTime,.05)
 clearInterval(tune)
 if(live&&$('music7').checked){
 let n=0
 const note=()=>{const f=[220,329.63,440,493.88,392,329.63,293.66,246.94][n++%8];tone(f,1.75,.037);tone(f/2,1.9,.023)}
 note();tune=setInterval(note,870)
 }
 }catch{}
}
export function notice(msg,speak=false){
 $('toast7').textContent=msg;$('toast7').hidden=false;clearTimeout(timer)
 timer=setTimeout(()=>$('toast7').hidden=true,3900)
 if(speak&&$('voice7').checked&&window.speechSynthesis){
 const u=new SpeechSynthesisUtterance(msg);u.lang='ar';u.volume=+$('volume7').value/100
 const v=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('ar'))
 if(v){u.voice=v;speechSynthesis.speak(u)}
 }
}
const key='bench7-progress'
let best={}
try{best=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
let started=0,trial=-1,helped=false
function progress(){
 const score=Object.values(best).reduce((a,x)=>a+x.stars,0)*50
 $('xp7').textContent='المستوى '+(1+Math.floor(score/200))+'　·　'+score+' XP'
 $('rank7').innerHTML=titles.map((name,i)=>({name,...best[i]})).sort((a,b)=>(a.seconds||Infinity)-(b.seconds||Infinity)).map(r=>'<div>'+r.name+'<b>'+('★'.repeat(r.stars||0)||'—')+'　'+(r.seconds?r.seconds+'s':'')+'</b></div>').join('')
 $('badges7').textContent=[best[2]&&'أول موجة',best[5]&&'مهندس القنطرة',Object.values(best).some(r=>r.stars===3)&&'إتقان',Object.keys(best).length===9&&'خبير الدايود'].filter(Boolean).join('  •  ')||'أكمل تجربة لتكسب نجومك الأولى'
}
export function challenge(i){
 trial=i;started=performance.now();helped=false
 $('clock7').textContent='تحدّي الزمن • 180 ثانية'
}
export function resetTrial(){trial=-1;helped=false}
export function assisted(){helped=true}
export function award(i,pass){
 if(!pass){notice('راجع الوحدات وفرق القمة عن القيمة الفعّالة.',true);return}
 const timed=i===trial,seconds=Math.max(1,Math.ceil((performance.now()-started)/1000))
 const stars=helped?1:timed&&seconds<=180?3:2
 const r=best[i]||{}
 best[i]={stars:Math.max(stars,r.stars||0),seconds:timed&&!helped?Math.min(seconds,r.seconds||Infinity):r.seconds}
 trial=-1
 $('clock7').textContent='تحدٍّ جديد • تفريغ اللوحة'
 let saved=true
 try{localStorage.setItem(key,JSON.stringify(best))}catch{saved=false}
 progress();notice('★'.repeat(stars)+'　'+titles[i]+(saved?'':' • لهذه الجلسة فقط'),true)
 ;[523,659,784].forEach((f,i)=>tone(f,.38,.12,.11*i))
}
const lamps=[],burnt=new Set()
let lastFault=''
function spriteMap(){
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d'),r=g.createRadialGradient(64,64,1,64,64,64)
 r.addColorStop(0,'white');r.addColorStop(.19,'#ffffffad');r.addColorStop(.5,'#ffffff38');r.addColorStop(1,'#ffffff00')
 g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
function burst(pos,smoke){
 const box=$('burst7')
 box.style.left=pos[0]+'px';box.style.top=pos[1]+'px'
 for(let i=0;i<12;i++){
 const dot=document.createElement('i');box.append(dot)
 if(smoke)dot.className='smoke'
 const x=smoke?Math.sin(i)*22:Math.cos(i*2.4)*56,y=smoke?-80:Math.sin(i*2.4)*48
 dot.animate([{opacity:1,transform:'scale(.4)'},{opacity:0,transform:'translate('+x+'px,'+y+'px) scale('+(smoke?3:1)+')'}],{duration:smoke?1300:420,delay:i*(smoke?48:6)}).onfinish=()=>dot.remove()
 }
}
export function effects(data,power,board){
 if(ps!==power){ps=power;audio()}
 const fault=[data.error,...(data.warnings||[])].find(s=>s?.includes('قصر'))||''
 if(fault&&fault!==lastFault){
  notice(fault,true);tone(730,.3,.14,0,180);tone(550,.32,.11,.27,140)
  const n=nodes.find(n=>n.id===(fault.includes('المولّد')?'GEN1.IN':'PS.2'))
  if(board&&n.screen)burst(n.screen,false)
 }
 lastFault=fault
 for(const {id,watts} of data.overloads||[]){
  if(burnt.has(id))continue
  burnt.add(id)
  tone(310,.24,.14,0,65)
  notice('تلف '+id+' • '+watts.toFixed(2)+' W تجاوزت حد المحاكاة 0.25 W • استبدله من الإعدادات')
  const pin=nodes.find(n=>n.id===id+'.1')
  if(board&&pin?.screen)burst(pin.screen,true)
 }
 for(const {p,glow,core} of lamps){
  const I=data.leds?.[p.id]||0
  if(I>.03&&!burnt.has(p.id)){
   burnt.add(p.id);tone(400,.24,.14,0,70);notice('تلف '+p.id+' • افصل الدائرة ثم استبدله من الإعدادات.',true)
   if(board)burst(nodes.find(n=>n.id===p.pins[0]).screen||[0,0],true)
  }
  glow.material.opacity=burnt.has(p.id)?0:Math.min(1,Math.sqrt(I/.015))
  core.material.color.set(burnt.has(p.id)?'#242424':p.value).multiplyScalar(1+glow.material.opacity*3)
 }
 $('damage9').hidden=!burnt.size; $('damage9').textContent='تالف  '+[...burnt].join(' • ')
 return [...burnt]
}
export function install(meter){
 const texture=spriteMap()
 for(const p of parts.filter(p=>p.type==='LED')){
 const glow=new T.Sprite(new T.SpriteMaterial({map:texture,color:p.value,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}))
 glow.position.set(p.x,.967,p.z);glow.scale.setScalar(.126)
 const core=new T.Mesh(new T.SphereGeometry(.011,16,10),new T.MeshBasicMaterial({color:p.value}))
 core.position.set(p.x,.952,p.z);scene.add(glow,core);lamps.push({p,glow,core})
 }
 for(const [x,y,z,w,d] of [[0,.002,0,4.8,2.9],[0,.862,.24,3.7,1.67],[-.99,.862,-.56,1.38,.75],[0,.862,-.56,1.3,.75],[.91,.862,-.56,.85,.72]]){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color:0x0b1824,map:texture,transparent:true,opacity:.62,depthWrite:false}))
 mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);scene.add(mesh)
 }
 progress()
 $('go').addEventListener('click',()=>{live=true;audio()})
 $('volume7').oninput=audio;$('music7').onchange=audio
 $('repair7').onclick=()=>{burnt.clear();meter.repair();$('repair7').textContent='تم الاستبدال • افحص الربط'}
 document.addEventListener('click',e=>{if(e.target.closest('button'))tone(700,.055,.078,0,270)})
 document.addEventListener('bench-audio',e=>{if(e.detail==='detach'){tone(290,.068,.1,0,880);tone(190,.045,.06,.055,110)}else if(e.detail==='plug'){tone(940,.055,.14,0,185);tone(320,.04,.08,.035,110)}else tone(1650,.16,.11)})
 new MutationObserver(()=>{live=$('menu').hidden;audio()}).observe($('menu'),{attributes:true,attributeFilter:['hidden']})
 setInterval(()=>{if(trial>=0&&$('clock7'))$('clock7').textContent='تحدّي الزمن　'+Math.floor((performance.now()-started)/1000)+' / 180 s'},500)
}
