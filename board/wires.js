import * as T from 'three'
import {nodes,parts,buildBoard} from './layout.js'
import {scene,cyl} from '../scene/room.js'
export function setup(){
 buildBoard()
 function terminal(id,label,x,y,hot,off=0){
  const pos=new T.Vector3(x,y,-.305+off)
  nodes.push({id,label,pos,hot,device:true})
  if(off){cyl(x,y,pos.z-.024,.014,.047,hot?'#c73629':'#171e24',true);cyl(x,y,pos.z,.008,.002,'#071018',true)}
 }
 for(let i=0;i<3;i++)terminal('PS.'+i,'DC  /  '+['−','GND','+'][i],.883+i*.091,.978,i===2)
 for(let i=0;i<2;i++){
  for(const [id,x,y] of [['CH',-1.46+.647+i*.099,.967],['GEN',-.43+.47+i*.13,.973]]){
   const k=id+(i+1)
   for(const plus of [true,false])terminal(k+(plus?'.IN':'.GND'),k+(plus?'  /  إشارة':'  /  مشبك الأرضي'),x+(plus?-.019:.019),y,plus,.046)
  }
 }
}
export class Connections{
 history=[[]];index=0
 get all(){return this.history[this.index]}
 commit(next){this.history.splice(++this.index,Infinity,next)}
 add(a,b,color,old=null){
  if(a===b)return false
  const remaining=this.all.filter(e=>e!==old)
  if(remaining.some(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a)))return false
  this.commit([...remaining,{a,b,color}]);return true
 }
 undo(){if(this.index)this.index--}
 redo(){if(this.index<this.history.length-1)this.index++}
}
const materials=new Map()
function mat(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.39}));return materials.get(color)}
function add(group,geo,color,pos){const m=new T.Mesh(geo,mat(color));m.position.copy(pos);group.add(m);return m}
function clear(group){for(const m of group.children)m.geometry.dispose();group.clear()}
function lead(group,a,b,color,preview=false){
 const p=a.pos.clone(),q=b.pos.clone()
 const cable=a.id?.startsWith('CH')||b.id?.startsWith('CH')
 const points=[]
 function tip(n,v){
  const axis=n.device?new T.Vector3(0,0,1):new T.Vector3(0,1,0)
  const len=n.device?.078:.079
  if(n.id){
   const plug=add(group,new T.CylinderGeometry(.011,.014,len,12),color,v.clone().addScaledVector(axis,len/2))
   if(n.device)plug.rotation.x=Math.PI/2
   for(const d of [.012,.061,.068]){
    const grip=add(group,new T.CylinderGeometry(.013,.013,.004,12),d===.012?'#aeb8bc':color,v.clone().addScaledVector(axis,d))
    if(n.device)grip.rotation.x=Math.PI/2
   }
   if(cable&&!n.device){
    const band=add(group,new T.CylinderGeometry(.015,.015,.016,12),color==='#131d2d'?'#9da6a7':'#f9ad3a',v.clone().addScaledVector(axis,.056))
    if(color==='#131d2d')add(group,new T.BoxGeometry(.013,.035,.026),'#475059',band.position.clone().add(new T.Vector3(.014,-.009,0)))
   }
   v.addScaledVector(axis,len)
  }
 }
 tip(a,p);tip(b,q)
 const span=p.distanceTo(q),bend=Math.min(.15,span*.18)
 // Normalized catenary, with strain relief and clearance above the posts.
 const side=new T.Vector3(q.z-p.z,0,p.x-q.x).normalize()
 if(side.z<0)side.negate()
 for(let i=0;i<=20;i++){
  const t=i/20,s=(Math.cosh(1.5)-Math.cosh((t-.5)*3))/(Math.cosh(1.5)-1)
  const v=p.clone().lerp(q,t).addScaledVector(side,bend*s)
  v.y=Math.max(.985,v.y-Math.min(.052,span*.09)*s)
  if(a.device&&b.device)v.z+=.12*s
  v.addScaledVector(side,.016*Math.sin(2*Math.PI*t)*s*Math.min(span,1))
  points.push(v)
 }
 const curve=new T.CatmullRomCurve3(points)
 add(group,new T.TubeGeometry(curve,preview?20:36,cable?.007:.0058,8,false),color,new T.Vector3())
}
export function wiring(renderer,invalidate,meter){
 const $=s=>document.getElementById(s),cv=renderer.domElement
 const cam=new T.OrthographicCamera(-1,1,1,-1,1.65,15)
 const look=new T.Vector3(0,.93,.122),axis=new T.Vector3(0,2.9,1.38)
 const data=new Connections(),byId=new Map(nodes.map(n=>[n.id,n]))
 const lines=new T.Group(),ghost=new T.Group(),ring=new T.Mesh(new T.TorusGeometry(.022,.003,8,24),new T.MeshBasicMaterial({color:0x00fff0,depthTest:false}))
 ring.renderOrder=10;ring.visible=false;scene.add(lines,ghost,ring)
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.961)
 let active=false,zoom=1,held=null,old=null,hover=null,color='auto',pan=null,ctx,labels=false
 let lastHover=null
 let mouse=new T.Vector2(),cursor=new T.Vector3()
 function sound(detail='plug'){document.dispatchEvent(new CustomEvent('bench-audio',{detail}))}
 const projected=new T.Vector3(),projection=new T.Matrix4()
 const tags=new Map()
 function projectAll(){
  const w=innerWidth*.5,h=innerHeight*.5
  projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  for(const n of nodes){
   projected.copy(n.pos).applyMatrix4(projection)
   n.screen??=[0,0]
   n.screen[0]=(1+projected.x)*w;n.screen[1]=(1-projected.y)*h
  }
 }
 function place(){
  const percent=Math.round(zoom*100)+'%'
  const side=$("guide").hidden?0:$("guide").offsetWidth
  const w=Math.max(side?2.99*innerWidth/(innerWidth-side):3.22,innerWidth/innerHeight*1.72)/zoom,h=w*innerHeight/innerWidth
  cam.left=-w/2-side*w/innerWidth/2;cam.right=cam.left+w;cam.top=h/2;cam.bottom=-h/2
  cam.position.copy(look).add(axis);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  projectAll()
  meter.overlay();api.onplace?.()
  if($('pct8').textContent!==percent)$('pct8').textContent=percent
  if(!labels&&tags.size){$('tags').replaceChildren();tags.clear()}
  if(labels)for(const n of nodes){
   const [x,y]=n.screen
   let e=tags.get(n)
   if(zoom<2&&!n.device||x<0||x>innerWidth||y<0||y>innerHeight){if(e)e.hidden=true;continue}
   if(!e){e=document.createElement('span');e.textContent=n.id;tags.set(n,e);$('tags').append(e)}
   e.hidden=false;e.style.left=x+'px';e.style.top=(y+(n.hot?-18:17))+'px'
  }
  invalidate()
 }
 let tween=null
 function easeZoom(f,anchor=look,mouseAt=null){
  const target=T.MathUtils.clamp((tween?.target??zoom)*f,1,9)
  const to=target===1?new T.Vector3(0,.93,.122):look.clone().lerp(anchor,1-zoom/target)
  tween={target,to,mouseAt,start:performance.now(),old:zoom,from:look.clone()}
 }
 function animate(now){
  if(!active||!tween)return
  const {target,to,mouseAt,start,old,from}=tween
  const u=1-(1-T.MathUtils.clamp((now-start+8)/150,0,1))**3
  zoom=T.MathUtils.lerp(old,target,u);look.lerpVectors(from,to,u);place()
  if(mouseAt)locate(...mouseAt);else paint()
  if(u>=1){tween=null;if(mouseAt)locate(...mouseAt)}
 }
 function resetView(full=false){tween=null;zoom=full?1:1.16;look.set(0,.93,full?.122:.185);place()}
 function magnify(f){
  hover=null;easeZoom(f)
 }
 $('in8').onclick=()=>magnify(1.3)
 $('out8').onclick=()=>magnify(1/1.3)
 $('pct8').onclick=()=>{resetView();paint()}
 function rebuild(){
  meter.update(data.all);api.onchange?.()
  const present=new Set(data.all)
  for(const group of [...lines.children])if(!present.has(group.userData.edge)){
   clear(group);lines.remove(group)
  }
  const cache=new Map(lines.children.map(g=>[g.userData.edge,g]))
  for(const e of data.all){
   let g=cache.get(e)
   if(!g){g=new T.Group();g.userData.edge=e;lead(g,byId.get(e.a),byId.get(e.b),e.color);lines.add(g)}
   g.visible=e!==old
  }
  $('total').textContent=data.all.length+' سلك'
  $('undo').disabled=!data.index;$('redo').disabled=data.index===data.history.length-1
  $('resetW').disabled=!data.all.length
  invalidate()
 }
 function paint(){
  const [x,y]=hover?.screen||[(mouse.x+1)*innerWidth/2,(1-mouse.y)*innerHeight/2]
  $('halo').setAttribute('cx',hover?x:-80);$('halo').setAttribute('cy',y)
  const rope=$('rope')
  if(held){
   const [a,b]=held.screen
   rope.setAttribute('stroke',chosen());rope.setAttribute('d','M'+a+' '+b+' Q '+(a+x)/2+' '+((b+y)/2+Math.min(90,Math.hypot(x-a,y-b)*.27))+' '+x+' '+y)
  }else rope.removeAttribute('d')
  $('readout').textContent=(held?'من '+held.id+'  ←  ':'')+(hover?hover.label:held?'اختر الطرف الثاني':labels&&zoom<2?'كبّر بالعجلة لقراءة الرموز':'مرّر المؤشر على مقبس')
 }
 function chosen(){return old?.color||(color==='auto'?(held?.hot?'#dc2826':'#131d2d'):color)}
 function locate(x,y){
  mouse.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(mouse,cam);ray.ray.intersectPlane(plane,cursor)
  let best=Math.max(8,innerWidth/(cam.right-cam.left)*.025)**2;hover=null
  for(const n of nodes){const d=(x-n.screen[0])**2+(y-n.screen[1])**2;if(d<best){best=d;hover=n}}
  cv.style.cursor=hover?'pointer':held?'crosshair':'default'
  if(held||hover!==lastHover)paint()
  lastHover=hover
  if(!hover&&!held&&!tween){
   const p=parts.find(p=>Math.abs(cursor.x-p.x)<p.w/2&&Math.abs(cursor.z+.017-p.z)<p.h/2)
   if(!p)$('readout').textContent='مرّر المؤشر على مقبس'
   if(p)$('readout').textContent=p.id+'　'+p.name+'　'+p.value
  }
 }
 function cancel(){dragStart=null;lastHover=null;held=old=pan=hover=null;rebuild();paint()}
 function act(type){
  if(type==='fit'){resetView(true);paint();return}
  if(type==='names'){labels=!labels;$('names').classList.toggle('on',labels);place();paint();return}
  if(type==='cut'&&old||type==='resetW'&&data.all.length||type==='undo'&&data.index)sound('detach')
  if(type==='undo')data.undo()
  if(type==='redo')data.redo()
  if(type==='resetW'&&data.all.length)data.commit([])
  if(type==='cut'&&old)data.commit(data.all.filter(e=>e!==old))
  cancel()
 }
 for(const id of ['undo','redo','resetW','fit','names','cut'])$(id).onclick=()=>act(id)
 $('color').onchange=e=>{color=e.target.value;paint();e.target.blur()}
 let dragStart=null
 function press(e){
  if(!active)return
  if(tween){tween=null;invalidate()}pending=null;e.preventDefault();locate(e.clientX,e.clientY)
  if(e.button===1||e.shiftKey||(!hover&&!held&&e.button===0)){pan=[e.clientX,e.clientY];return}
  if(meter.held){
   if(hover&&e.button===0)dragStart={node:hover,meter:true}
   if(hover&&e.button===2){meter.touch(hover,true);sound('detach')}
   return
  }
  if(!hover){if(e.button===2)cancel();return}
  if(!held){
   dragStart={node:hover}
   if(e.button===2){
    old=data.all.findLast(l=>l.a===hover.id||l.b===hover.id)
    if(old){sound('detach');held=byId.get(old.a===hover.id?old.b:old.a);rebuild()}
   }
   held??=hover
  }else if(held===hover){cancel();return}
  else if(data.add(held.id,hover.id,chosen(),old)){
   sound();held=old=null;rebuild()
  }else{$('readout').textContent='هذان الطرفان متصلان مسبقاً';return}
  paint()
 }
 cv.addEventListener('mousedown',press)
 cv.oncontextmenu=e=>{if(active)e.preventDefault()}
 window.addEventListener('mouseup',e=>{
   pan=null
   const d=dragStart;dragStart=null
   if(!active||!d||e.target!==cv)return
   pending=null;locate(e.clientX,e.clientY)
   if(d.meter){
    if(hover){meter.drop(d.node,hover);sound()}
   }else if(held&&hover&&hover!==d.node)press(e)
 })
 window.addEventListener('blur',()=>{dragStart=pan=null})
 // At most one preview geometry update per displayed frame.
 let pending=null,scheduled=false
 cv.addEventListener('mousemove',e=>{
  if(!active)return
  pending=e
  if(scheduled)return
  scheduled=true
  requestAnimationFrame(()=>{scheduled=false;if(active&&pending)move(pending);pending=null})
 })
 function move(e){
  if(!active)return
  if(pan){
   const f=(cam.right-cam.left)/innerWidth
   look.x=T.MathUtils.clamp(look.x+(pan[0]-e.clientX)*f,-1.32,1.32)
   look.z=T.MathUtils.clamp(look.z+(pan[1]-e.clientY)*f*1.107,-.58,.84)
   pan=[e.clientX,e.clientY];place()
  }
  locate(e.clientX,e.clientY)
 }
 cv.addEventListener('wheel',e=>{
  if(!active)return
  pending=null;e.preventDefault();locate(e.clientX,e.clientY)
  easeZoom(Math.exp(-.0014*e.deltaY),cursor.clone(),[e.clientX,e.clientY])
 },{passive:false})
 const api={cam,animate,get zooming(){return !!tween},cancel,get all(){return data.all},replace(edges){data.commit(edges);cancel()},get active(){return active},resize:place,
 set(on){active=on;$('wires').hidden=!on;cv.style.cursor='default';cancel();if(on)resetView()},
 key(e){
  const k=e.code
  if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(k)){e.preventDefault();magnify(k==='Equal'||k==='NumpadAdd'?1.3:1/1.3);return true}
  if(k==='Escape'&&held){cancel();return true}
  const a={KeyQ:'names',KeyR:'fit',Delete:'cut',Backspace:'cut',KeyZ:e.shiftKey?'redo':'undo',KeyY:'redo'}[k]
  if(a){e.preventDefault();act(a);return true}
  return false
 }}
 return api
}
