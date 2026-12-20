import {install} from './polish.js'
import {guide} from '../experiments/guide.js'
import {controller} from '../devices/panel.js'
import {multimeter} from '../devices/meter.js'
import {setup,wiring} from '../board/wires.js'
import * as T from 'three'
import {scene,room,finish,targets,obstacles} from '../scene/room.js'
import {instruments} from '../devices/models.js'
const $=s=>document.getElementById(s)
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
document.body.append(renderer.domElement)
const canvas=renderer.domElement,cam=new T.PerspectiveCamera(57,1,.018,32)
renderer.shadowMap.type=T.BasicShadowMap
renderer.shadowMap.autoUpdate=false
room();instruments();setup();finish()
let dirty=true,playing=false,drag=false,focus=null,hit=null,hints=true,fly=null
const keys=new Set(),ray=new T.Ray(),pt=new T.Vector3(),up=new T.Vector3(0,1,0)
const meter=multimeter(()=>dirty=true)
install(meter)
const wire=wiring(renderer,()=>dirty=true,meter)
const study=guide(wire,meter)
const velocity=new T.Vector3()
const rack=controller(()=>meter.refresh(),()=>dirty=true,()=>device(-1))
function device(i){
 keys.clear();drag=false;velocity.set(0,0,0)
 rack.open(i)
 if(i>=0)document.exitPointerLock?.()
 else if(playing&&!wire.active){try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}}
 dirty=true
}
$('open4').onclick=()=>device(0)
function toggleMeter(){wire.cancel();meter.toggle();meter.overlay();dirty=true}
$('meter').onclick=toggleMeter
function mode(on){
 velocity.set(0,0,0);keys.clear();drag=false;wire.set(on);meter.panel(on);$('hud').hidden=on
 if(on)document.exitPointerLock?.()
 else if(playing){try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}}
 dirty=true
}
$('leave').onclick=()=>mode(false)
let full=1,ratio=1,until=0,slow=0,fast=0,previousDraw=0
function resolution(v){
 if(Math.abs(v-ratio)<.002)return
 ratio=v;renderer.setPixelRatio(v)
}
function pace(now){
 const gap=now-previousDraw
 previousDraw=now
 if(gap>100||gap<=0){slow=fast=0;return}
 until=now+220
 if(gap>21){slow++;fast=0}else{slow=Math.max(0,slow-.22);fast++}
 if(slow>=4){
  resolution(Math.max(Math.min(full,Math.sqrt(500000/(innerWidth*innerHeight))),ratio*.80))
  slow=fast=0
 }else if(fast>=100){resolution(Math.min(full,ratio*1.08));fast=0}
}
function resize(){
 if(wire.active)wire.resize()
 const q=+$('quality').value
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 full=Math.min(q,Math.sqrt(2400000/(innerWidth*innerHeight)))
 ratio=full;renderer.setDrawingBufferSize(innerWidth,innerHeight,full)
 until=0;slow=fast=0
 renderer.shadowMap.enabled=q>=1;renderer.shadowMap.needsUpdate=true;dirty=true
}
window.onresize=resize;$('quality').onchange=resize;resize()
function reset(){
 velocity.set(0,0,0);focus=fly=null;cam.position.set(0,1.63,1.78);cam.rotation.set(-.325,0,0,'YXZ');dirty=true
}
reset()
function pick(){
 if(focus)return focus
 ray.origin.copy(cam.position);cam.getWorldDirection(ray.direction)
 let best=3.4,obj=null
 for(const t of targets)if((t!==meter.item||!meter.held)&&ray.direction.z<0&&ray.intersectBox(t.bounds,pt)){
 const d=pt.distanceTo(ray.origin);if(d<best){obj=t;best=d}}
 return obj
}
function show(){
 $('help').hidden=!playing||!hints
 $('aim').hidden=!playing||!!focus
 $('hint').hidden=!playing||!hints||!hit
 $('hint').textContent=hit?hit.name+'　•　F '+(hit===meter.item?'للحمل':hit===targets[0]?'للتوصيل':focus?'للرجوع':'للتقريب'):''
 $('help').innerHTML=focus?'<kbd>F</kbd> رجوع　 <kbd>R</kbd> بداية　 <kbd>Esc</kbd> القائمة':'<kbd>M</kbd> ملتي ميتر　<kbd>B</kbd> توصيل　<kbd>WASD</kbd> حركة　 <kbd>F</kbd> فحص　 <kbd>1–3</kbd> الأجهزة　 <kbd>Tab</kbd> الدليل'
 if(focus)$('hint').style.top='3%';else $('hint').style.top='54%'
}
let home
function inspect(){
 if(!playing||fly)return
 const t=pick();if(!t)return
 if(!focus&&targets.indexOf(t)>=1&&targets.indexOf(t)<=3){device(targets.indexOf(t)-1);return}
 if(t===meter.item){toggleMeter();return}
 if(!focus&&t===targets[0]){mode(true);return}
 velocity.set(0,0,0);const from=cam.position.clone(),q=cam.quaternion.clone()
 if(focus){fly={from,q,to:home.from,end:home.q,time:0};focus=null}
 else{
 home={from,q};focus=t
 const eye=t.eye.clone()
 const ratio=Math.max(1,1.69/cam.aspect)
 eye.sub(t.center).multiplyScalar(ratio).add(t.center)
 const end=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,t.center,up))
 fly={from,q,to:eye,end,time:0}
 }
 hit=focus;show()
}
function pause(guide=false){
 playing=false;velocity.set(0,0,0);drag=false;keys.clear();if(wire.active)mode(false);document.exitPointerLock?.()
 $('menu').hidden=false;$('go').textContent='متابعة'
 $('title').textContent=guide?'دليل التوصيل':'استراحة'
 $('desc').textContent=guide?'اضغط B ثم انقر مقبسين. لنقل سلك انقر طرفه باليمين ثم اختر مقبسًا آخر، أو اضغط Delete لفصله. اضغط Q وكبّر بالعجلة لقراءة الأسماء. لكل قناة طرف إشارة وطرف أرضي. اضغط M للقياس ثم انقر طرفين. اختر V للجهد، أو افتح المسار وضع مقياس mA بالتوالي. قراءة AC تستبعد المركبة المستمرة. غيّر شكل الموجة والتردد من إعدادات AC.':'اضغط متابعة للرجوع إلى نفس المكان. R يعيدك إلى الطاولة وH يخفي التلميحات.'
 show()
}
$('options').onclick=()=>{$('settings').hidden=!$('settings').hidden}
$('pause').onclick=()=>pause()
$('go').onclick=()=>{
 $('menu').hidden=true;playing=true;show()
 try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
}
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&playing&&!wire.active&&!rack.showing)pause()}
window.onblur=()=>{keys.clear();drag=false;if(playing&&!rack.showing)pause()}
window.onkeydown=e=>{
 if(!playing)return
 if(!e.repeat&&/^(Digit|Numpad)[123]$/.test(e.code)&&!['INPUT','SELECT'].includes(e.target.tagName)){device(+e.code.slice(-1)-1);return}
 if(rack.showing){if(!e.repeat&&['Escape','KeyF','KeyB'].includes(e.code)){e.preventDefault();device(-1)}return}
 if(['INPUT','SELECT'].includes(e.target.tagName)){if(e.code==='Escape'){e.target.blur();return}if(!['KeyM','KeyB','KeyQ','KeyF','KeyR'].includes(e.code))return;e.target.blur()}
 if(e.code==='Tab'){e.preventDefault();if(!e.repeat){if(!wire.active){mode(true);study.toggle(true)}else study.toggle()}return}
 const k=e.code
 if(k==="KeyM"&&!e.repeat){toggleMeter();return}
 if(wire.active){
  if(e.repeat)return
  if(wire.key(e))return
  if(['KeyB','KeyF','Escape'].includes(k))mode(false)
  if(k==='Tab'){e.preventDefault();pause(true)}
  return
 }
 if(k==='KeyB'&&!e.repeat&&!fly){mode(true);return}
 if(k==='Tab'||k==='Escape')e.preventDefault()
 if(e.repeat)return
 keys.add(k)
 if(k==='KeyR')reset()
 if(k==='KeyH'){hints=!hints;show()}
 if(k==='KeyF')inspect()
 if(k==='Tab'||k==='Escape')pause(k==='Tab')
}
window.onkeyup=e=>keys.delete(e.code)
let moved=0
canvas.onmousedown=e=>{if(!wire.active&&e.button===0){drag=true;moved=0}}
window.onmouseup=e=>{if(e.button===0&&drag){drag=false;if(moved<5)inspect()}}
window.onmousemove=e=>{
 if(!playing||rack.showing||wire.active||focus||fly||(!document.pointerLockElement&&!drag))return
 moved+=Math.abs(e.movementX)+Math.abs(e.movementY)
 const speed=+$('speed').value*.00019
 cam.rotation.y-=e.movementX*speed;cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-e.movementY*speed,-1.48,1.43);dirty=true
}
function valid(x,z){return Math.abs(x)<4.02&&Math.abs(z)<3.58&&!obstacles.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)}
const desired=new T.Vector3(),stepMove=new T.Vector3()
// The board camera is orthographic. During a wheel gesture the entire
// image obeys one affine transform, including the leads and the device faces.
const boardPoint=new T.Vector3()
let cache=null
canvas.style.transformOrigin='0 0'
function boardProjection(){
 const cam=wire.cam
 boardPoint.set(0,.93,0).project(cam)
 return {x:(1+boardPoint.x)*innerWidth/2,y:(1-boardPoint.y)*innerHeight/2,scale:innerWidth*cam.zoom/(cam.right-cam.left)}
}
function drawBoard(reuse){
 const cam=wire.cam
 if(wire.zooming){
  const current=boardProjection()
  if(reuse&&cache){
   const k=current.scale/cache.scale,x=current.x-k*cache.x,y=current.y-k*cache.y
   if(k<1.64&&x<=0&&y<=0&&x+k*innerWidth>=innerWidth&&y+k*innerHeight>=innerHeight){
    canvas.style.transform='matrix('+[k,0,0,k,x,y]+')'
    return
   }
  }
  cam.zoom=.80;cam.updateProjectionMatrix()
  cache=boardProjection()
  renderer.render(scene,cam)
  cam.zoom=1;cam.updateProjectionMatrix()
  const k=current.scale/cache.scale
  canvas.style.transform='matrix('+[k,0,0,k,current.x-k*cache.x,current.y-k*cache.y]+')'
 }else{
  cache=null;canvas.style.transform=''
  renderer.render(scene,cam)
 }
}
let prev=performance.now()
function frame(now){
 const dt=Math.min(.05,(now-prev)/1000),elapsed=(now-prev)/1000;prev=now
 const reuse=!dirty
 if(wire.active&&!rack.showing)wire.animate(now)
 if(playing&&!wire.active&&fly){
 const f=fly;f.time+=elapsed;const u=T.MathUtils.smootherstep(f.time,0,.46)
 cam.position.lerpVectors(f.from,f.to,u);cam.quaternion.slerpQuaternions(f.q,f.end,u);dirty=true
 if(u>=1)fly=null
 }else if(playing&&!wire.active&&!focus&&(keys.size||velocity.lengthSq()>0)){
 const dx=+keys.has('KeyD')-keys.has('KeyA'),dz=+keys.has('KeyS')-keys.has('KeyW')
 desired.set(dx,0,dz).normalize().applyAxisAngle(up,cam.rotation.y).multiplyScalar(1.72)
 velocity.lerp(desired,1-Math.exp(-dt*20))
 if(velocity.lengthSq()<.0004)velocity.set(0,0,0)
 const v=stepMove.copy(velocity).multiplyScalar(dt)
 const p=cam.position
 if(valid(p.x+v.x,p.z))p.x+=v.x
 if(valid(p.x,p.z+v.z))p.z+=v.z
 dirty=true
 }
 if(playing&&!rack.showing&&meter.tick(Math.min(.4,elapsed),velocity.length()))dirty=true
 if((!dirty||wire.active)&&ratio<full&&(wire.active||now>until)){resolution(full);dirty=true}
 if(dirty&&!rack.showing){if(wire.active)drawBoard(reuse)
 else{cache=null;canvas.style.transform='';pace(now);renderer.render(scene,cam);meter.draw(renderer,velocity.lengthSq()>.001,now)}
 dirty=false;if(!wire.active){const previous=hit;hit=pick();if(previous!==hit)show()}}
 requestAnimationFrame(frame)
}
frame(prev)



