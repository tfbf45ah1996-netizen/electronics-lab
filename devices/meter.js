import faceURL from './face.jpg?inline'
import {effects,notice} from '../game/polish.js'
import {options,received,render} from './panel.js'
import Solver from '../circuit/worker.js?worker&inline'
import {updateSupply} from './models.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {scene,target,targets} from '../scene/room.js'
import {resistance,format} from './ohms.js'
import {parts} from '../board/layout.js'
const $=s=>document.getElementById(s)
export function multimeter(invalidate){
 const body=new T.Group(),glove=new T.Group(),heldScene=new T.Scene()
 const eye=new T.PerspectiveCamera(48,1,.01,3)
 const sun=new T.DirectionalLight(0xffffff,1.9);sun.position.set(-2,4,3)
 heldScene.add(new T.HemisphereLight(0xffffff,0xb2cbdd,1.9),sun)
 function mesh(g,x,y,z,c,parent=body){
 const m=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c,roughness:.61}));m.position.set(x,y,z);parent.add(m);return m
 }
 function box(x,y,z,w,h,d,c,r=.005){return mesh(new RoundedBoxGeometry(w,h,d,2,r),x,y,z,c)}
 function round(x,y,z,r,h,c){let m=mesh(new T.CylinderGeometry(r,r,h,36),x,y,z,c);m.rotation.x=Math.PI/2;return m}
 const ink=0x172332,gold=0xf3a61b
 box(0,0,0,.213,.393,.072,gold,.024)
 box(0,0,.031,.189,.362,.035,ink,.013)
 const a=$('face');a.width=710;a.height=1500
 const g=a.getContext('2d'),tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace
 mesh(new T.PlaneGeometry(.196,.381),0,0,.049,new T.MeshBasicMaterial({map:tex}))
 // Curled fingers wrap the enclosure. The wrist follows the hand, independent of the view camera.
 function finger(x,y,z,w,h,d,k,c=0x285c81){
 const f=mesh(new T.SphereGeometry(1,20,12),x,y,z,c,glove);f.scale.set(w,h,d);f.rotation.z=k
 }
 finger(.023,-.07,-.063,.111,.147,.048,.23)
 finger(.072,-.23,-.079,.085,.176,.066,.35,0x163451)
 for(let i=0;i<4;i++){
  finger(-.1,-.012-i*.04,-.003,.024,.018,.057,.05)
  finger(-.094,-.012-i*.04,.039,.031,.018,.019,.09)
 }
 finger(.104,-.053,.001,.032,.086,.049,-.16)
 finger(.097,-.021,.045,.024,.066,.023,-.23)
 finger(.097,-.176,-.075,.097,.035,.077,.28,0x183d59)
 finger(.087,-.199,-.077,.096,.022,.079,.28,0x35719b)
 for(let j=0;j<4;j++)finger(-.109,-.007-j*.04,.024,.017,.016,.034,.06,0x37749e)
 let stride=0,swing=0
 body.add(glove)
 target('ملتي ميتر  •  M',1.51,1.027,.39,.26,.34,.4,[1.5,1.6,1])
 const item=targets.at(-1)
 let held=false,board=false,mode=2,selected=0,probes=[null,null],connections=[],audio,elapsed=0,lastBeep=false
 let burnt=[],supply=5,solution={},job=0,last='',timer
 const worker=new Solver()
 const controls=['freq','peak','offset','phase','duty','ratio','pot']
 const ranges=[],ports={'20A':132,mA:274,'VΩ':554},photo=new Image()
 function add(m,angle,max,u,scale=1,dp=Math.max(0,3-Math.floor(Math.log10(max))),label){
 ranges.push({m,angle,limit:max,unit:u,scale,dp,label:label||(['Ω','', 'DC','AC','DC','AC','Cx'][m]+'  '+max+' '+u)})
 }
 add(0,0,20,'kΩ',1000);add(0,13,200,'kΩ',1000);add(0,26,2,'MΩ',1e6);add(0,39,20,'MΩ',1e6)
 add(7,51,2000,'',1,0,'hFE • BC107')
 add(2,64,200,'mV',.001)
 ;[2,20,200,1000].forEach((v,i)=>add(2,77+i*13,v,'V'))
 ;[750,200,20,2].forEach((v,i)=>add(3,129+i*13,v,'V',1,v===750?0:undefined))
 add(5,181,2,'mA',.001);add(5,194,200,'mA',.001);add(5,207,20,'A')
 add(4,220,20,'A');add(4,233,200,'mA',.001);add(4,246,2,'mA',.001);add(4,259,20,'µA',1e-6)
 add(6,272,20,'nF',1e-9);[2,20,200].forEach((v,i)=>add(6,285+13*i,v,'µF',1e-6))
 add(1,321,2000,'Ω',1,3,')))  •  Diode');add(0,333,200,'Ω');add(0,347,2,'kΩ',1000)
 let range=ranges[7],jack='VΩ',on=true,transistor=0,sleep
 const amps=()=>mode===4||mode===5,required=()=>amps()?(range.unit==='A'?'20A':'mA'):mode===6?'mA':'VΩ'
 const valid=()=>mode===7||jack===required()
 function wake(){clearTimeout(sleep);if(on)sleep=setTimeout(()=>{on=false;display()},900000)}
 function change(next){
 const was=amps();range=next;mode=next.m
 if(was!==amps()){probes=[null,null];selected=0}
 $('range').value=String(ranges.indexOf(next));wake();display();overlay()
 }
 $('range').replaceChildren(...ranges.map((r,i)=>new Option(r.label,i)))
 $('range').value='7'
 function paint(str){
 if(!photo.naturalWidth)return
 g.fillStyle='#f7ac28';g.fillRect(0,0,710,1500)
 g.save();g.beginPath();g.roundRect(0,0,710,1500,90);g.clip()
 g.drawImage(photo,0,0,710,1500);g.restore()
 g.save();g.translate(347,842);g.beginPath();g.arc(0,0,166,0,7);g.clip()
 g.rotate((range.angle+13)*Math.PI/180);g.drawImage(photo,-347,-842,710,1500);g.restore()
 function dot(x,y,r,color){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=color;g.fill()}
 for(const [x,c] of [[414,'#101822'],[ports[jack],'#db3025']]){
 dot(x,1203,47,'#626266');dot(x,1203,42,c);dot(x,1203,23,'#0007')
 }
 dot(155,646,12,on?'#ff4131':'#551618')
 if(!on)return
 if(mode===7&&transistor)for(let x of [520,540,560])dot(x,transistor===1?570:592,8,'#ffd64c')
 g.fillStyle='#19221e';g.textAlign='center';g.direction='ltr'
 g.font='bold 39px monospace';g.fillText(range.label,353,222,450)
 g.font='bold 100px monospace';g.fillText(str,353,362,460)
 }
 photo.onload=()=>display();photo.src=faceURL;wake()
 function turn(x,y){
 const t=Math.atan2(x-347,842-y)
 const score=r=>Math.cos(t-r.angle*Math.PI/180)
 const next=ranges.reduce((a,b)=>score(a)>score(b)?a:b)
 if(next!==range)change(next)
 }
 function point(e){const b=a.getBoundingClientRect();return [(e.clientX-b.left)*710/b.width,(e.clientY-b.top)*1500/b.height]}
 a.onpointerdown=e=>{
 e.stopPropagation();wake()
 const [x,y]=point(e)
 if(y>500&&y<628&&x<230)on=!on
 else if(y>520&&y<622&&x>475){transistor=y<581?1:2;change(ranges[4])}
 else if(Math.abs(y-1203)<75){
 const port=Object.entries({...ports,COM:414}).find(([,v])=>Math.abs(x-v)<66)?.[0]
 if(!port)return
 if(port==='COM')selected=1
 else {jack=port;selected=0}
 }else if(Math.hypot(x-347,y-842)<260){a.setPointerCapture(e.pointerId);turn(x,y);return}
 display();overlay()
 }
 a.onpointermove=e=>{if(a.hasPointerCapture(e.pointerId)&&e.buttons)turn(...point(e))}
 a.onwheel=e=>{e.preventDefault();e.stopPropagation();change(ranges[(ranges.indexOf(range)+Math.sign(e.deltaY)+ranges.length)%ranges.length])}

 const charge={}
 let delta=.0001,seconds=0,tripped=false
 function solve(){
  const opts={burnt,...options(),dc:supply,shape:$('shape').value,observe:on&&valid()&&mode>=2&&mode<=5?probes.map(n=>n?.id):[]}
  for(const key of controls){
   const el=$(key)
   opts[key]=Math.max(+el.min,Math.min(+el.max,+el.value))
  }
  opts.pot/=100
  if(amps()&&!tripped&&opts.observe.length===2&&opts.observe.every(Boolean))opts.meter=opts.observe
  const hash=JSON.stringify([connections,opts])
  if(hash===last)return
  last=hash;delta=.0001;seconds=0
  const id=++job
  solution={busy:true}
  clearTimeout(timer)
  $('setpoint').textContent=supply.toFixed(2)+' V'
  $('fault').textContent=''
  timer=setTimeout(()=>run(id,opts),35)
 }
 let currentOpts
 function run(id,opts){
  if(id!==job)return
  currentOpts=opts
  worker.postMessage({id,parts,wires:connections,settings:{...opts,liveRC:true,delta,charge}})
 }
 worker.onmessage=({data})=>{
  if(data.id!==job)return
  if(currentOpts.meter&&data.metrics?.rms>(jack==='20A'?20:.2)){
   tripped=true;notice('فصلت حماية التيار • افحص التوصيل وأعد الحماية من الإعدادات')
   display();return
  }
  Object.assign(charge,data.charge)
  if(data.live)seconds+=delta
  const list=Object.entries(data.charge||{})
  $('cap9').hidden=!list.length
  if(list.length){
   $('cap9').textContent=(seconds<1?(seconds*1000).toFixed(1)+' ms':seconds.toFixed(2)+' s')+'  ·  '+list.map(([id,v])=>id+'  '+v.toFixed(3)+' V').join('   ')
  }
  if(data.evolving){
   const id=job,opts=currentOpts
   delta=Math.min(.08,delta*1.45)
   timer=setTimeout(()=>run(id,opts),65)
  }
  burnt=effects(data,options().power,board)
  solution=data
  updateSupply(data.actual??supply,data.amps,data.cc,options().power);received(data)
  $('fault').textContent=data.failed?data.error:data.warnings?.join(' • ')||''
  display();overlay();render();api.onsolve?.()
 }
 worker.onerror=()=>{solution={error:'تعذّر تشغيل المحرّك',failed:true};display()}
 for(const id of [...controls,'shape','volts'])$(id).oninput=()=>{
  supply=+$('volts').value;display();overlay()
 }
 for(const id of controls)$(id).onchange=e=>{const el=e.target;el.value=Math.max(+el.min,Math.min(+el.max,+el.value));display()}
 function display(){
 solve()
 const a=probes[0]?.id,b=probes[1]?.id
 const part=parts.find(p=>a!==b&&p.pins.includes(a)&&p.pins.includes(b))
 const isolated=p=>p&&!connections.some(w=>p.pins.includes(w.a)||p.pins.includes(w.b))
 let r,unit=range.unit,msg='',buzz=false
 if(!on)msg='اضغط POWER للتشغيل'
 else if(amps()&&tripped)msg='الحماية مفصولة • أعدها من الإعدادات'
 else if(!valid())msg='انقل الأحمر إلى '+required()
 else if(mode===7){
 const q=parts.find(p=>p.value==='BC107')
 if(!isolated(q))msg='افصل BC107 أولاً'
 else if(!transistor)msg='اضغط صف NPN لتركيب BC107'
 else if(transistor===1)msg='BC107 من نوع NPN'
 else {r=100;msg='BC107 • كسب نموذجي'}
 }else if(!a||!b)msg=amps()?'اربط المجسّين على التوالي':'حدّد طرفَي القياس'
 else if(mode===6){
 if(part?.type==='C'&&Math.abs(charge[part.id]||0)>.05)msg='المتسعة مشحونة • فرّغها بمقاومة داخل المختبر'
 else if(part?.type==='C'&&isolated(part))r=parseFloat(part.value)*1e-6
 else msg='اختر طرفَي متسعة مفصولة'
 }else if(mode===1&&part?.type==='D'&&isolated(part)){
 r=part.pins[0]===a?(part.value==='Ge'?.3:.7):Infinity;unit='V';msg='هبوط أمامي تقريبي'
 }else if(mode<2){
 r=resistance(parts.filter(p=>!burnt.includes(p.id)),connections,a,b);buzz=mode===1&&r!=null&&r<30
 msg=r===null?'افصل المصدر والقطع الأخرى':r===Infinity?'مسار مفتوح':buzz?'اتصال أقل من 30 Ω':''
 }else{
 const ac=mode===3||mode===5
 r=solution.metrics?.[ac?'ac':'avg']
 msg=solution.error||(solution.busy?'جارٍ الحساب':ac?'RMS للمركبة المتناوبة':amps()?'متوسط التيار':'متوسط فرق الجهد')
 }
 const v=r/range.scale,over=r!=null&&Math.abs(v)>=range.limit
 const str=!on?'':over?'OL':r==null?'– – –':(Math.abs(v)<.5*10**-range.dp?0:v).toFixed(range.dp)+' '+unit
 if(over&&Number.isFinite(r))msg='اختر مدى أعلى'
 if(buzz&&!lastBeep&&board&&held)document.dispatchEvent(new CustomEvent('bench-audio',{detail:'beep'}))
 lastBeep=buzz
 $('reading').textContent=str;$('status').textContent=msg||range.label
 for(let i=0;i<2;i++){
 const el=$('probe'+i);el.classList.toggle('current',i===selected)
 el.textContent=(i?'COM':jack)+' '+(probes[i]?.id||'…')
 }
 paint(str);tex.needsUpdate=true
 invalidate()
 }
 function position(){
 glove.visible=held
 if(held){heldScene.add(body);body.rotation.set(-.08,-.23,-.09);body.scale.setScalar(1)}
 else{scene.add(body);body.position.set(1.51,1.024,.39);body.rotation.set(-.81,-.1,0);body.scale.setScalar(1)}
 body.visible=!board||!held
 $('dmm').hidden=!(board&&held);$('meter').classList.toggle('on',held)
 $('meter').textContent=held?'إرجاع M':'ملتي ميتر M'
 $('handNote').hidden=!held||board
 display()
 }
 function toggle(){held=!held;elapsed=0;if(!held){probes=[null,null];selected=0}position()}
 function overlay(){
 const svg=$('tips');if(svg.firstChild)svg.replaceChildren()
 if(!held||!board||!probes.some(Boolean))return
 const rect=$('face').getBoundingClientRect()
 for(let i=0;i<2;i++)if(probes[i]){
 const [x,y]=probes[i].screen,c=i?'#1d2939':'#da2826',X=rect.x+rect.width*(i?414:ports[jack])/710,Y=rect.y+rect.height*.802
 const dx=x<X?26:-26,dy=-43
 const s=document.createElementNS('http://www.w3.org/2000/svg','g')
 s.innerHTML='<path d="M '+X+' '+Y+' Q '+X+' '+(Y+80)+' '+(x+dx)+' '+(y+dy)+'" stroke="'+c+'" stroke-width="3.8" fill="none"/><g transform="translate('+x+' '+y+') rotate('+(dx>0?31:-31)+')"><path d="M0 0 V-22" stroke="#72808a" stroke-width="3"/><rect x="-3" y="-60" width="6" height="15" rx="2" fill="'+c+'"/><rect x="-5" y="-51" width="10" height="36" rx="4" fill="'+c+'"/><rect x="-9" y="-21" width="18" height="6" rx="2" fill="'+c+'"/></g>'
 for(let k=0;k<4;k++)s.lastElementChild.insertAdjacentHTML('beforeend','<rect x="-5" y="'+(-47+5*k)+'" width="10" height="2" fill="#fff4"/>')
 svg.append(s)
 }
 }
 function select(i){selected=i;display()}
 $('probe0').onclick=()=>select(0);$('probe1').onclick=()=>select(1)
 $('clearProbes').onclick=()=>{probes=[null,null];select(0);overlay()}
 $('range').onchange=e=>{change(ranges[+e.target.value]);e.target.blur()}
 $('dmm').onscroll=overlay
 $('swap').onclick=()=>{$('dmm').classList.toggle('other');overlay()}
 position()
 const api={item,repair(){tripped=false;burnt=[];last="";display()},get result(){return solution},refresh(){supply=+$('volts').value;display();overlay()},get held(){return held},toggle,overlay,
 panel(on){board=on;position();overlay()},
 update(w){connections=w;solve();display();overlay()},
 drop(from,to){const i=probes.indexOf(from);if(from!==to&&i>=0)selected=i;api.touch(to,false)},
 touch(node,right){wake();if(right){const i=probes.indexOf(node);if(i>=0){probes[i]=null;selected=i}}else{probes[selected]=node;selected=1-selected}display();overlay()},
 draw(renderer,moving,t){
 if(!held||board)return
 const ar=innerWidth/innerHeight;eye.aspect=ar;eye.updateProjectionMatrix()
 const d=.96*Math.max(1,1.12/ar)
 const lift=T.MathUtils.smootherstep(elapsed,0,.39),bob=Math.sin(stride)*swing
 body.rotation.set(-.08-.24*(1-lift)+.021*bob,-.23+.035*swing*Math.cos(stride),-.09+.16*(1-lift)+.018*bob)
 body.position.set(d*.445*ar-.198+.009*bob,-d*.445+.266-(1-lift)*.56+.006*swing*Math.cos(stride*2),-d-.012*swing*Math.sin(stride*2))
 renderer.autoClear=false;renderer.clearDepth();renderer.render(heldScene,eye);renderer.autoClear=true
 },
 tick(dt,speed){
  if(!held||board)return false
  const moving=Math.min(1,speed/1.72)
  if(!moving&&swing===0&&elapsed>=.39)return false
  elapsed+=dt;stride+=dt*(4+moving*2)
  swing=T.MathUtils.damp(swing,moving,11,dt)
  if(!moving&&swing<.005)swing=0
  return true
 }
 }
 return api
}
