import {award,challenge,resetTrial,assisted,notice} from '../game/polish.js'
import StudyWorker from './worker.js?worker&inline'
import {titles,lesson,verify,loads,caps} from './lessons.js'
import {schematic} from './schematic.js'
import {nodes,parts} from '../board/layout.js'
import {supply,generators,syncGen} from '../devices/panel.js'
import {stats} from '../circuit/mna.js'
const $=s=>document.getElementById(s)
const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(4)):'—'
const opts=(obj,key,unit='')=>Object.entries(obj).map(([k,v])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+k+' · '+v+' '+unit+'</option>').join('')
const byID=new Map()
export function guide(wire,meter){
 const worker=new StudyWorker()
 for(const n of nodes)byID.set(n.id,n)
 let l,ref,job=0,ghost=false,index=-1,check,focus=[],last=[],visible=false,configured=false
 const host=$('guide')
 host.innerHTML='<div class="studyHead"><span>مختبر الدايود</span><small>05 / LAB</small><button id="fold">إخفاء ×</button></div><select id="choose">'+titles.map((t,i)=>'<option value="'+i+'">'+String(i+1).padStart(2,'0')+'　'+t+'</option>').join('')+'</select><div id="studyBody"></div>'
 function choose(i,conf={}){
  resetTrial();l=lesson(i,conf);ref=null;ghost=false;focus=[];index=-1;configured=false
  $('choose').value=i
  $('studyBody').innerHTML=`
   <p>${l.instructions}</p>
   <div class="choices"><select id="load">${opts(loads,l.R,'Ω')}</select>
   ${l.filtered||l.clamp?'<select id="cap">'+opts(caps,l.C,'µF')+'</select>':!l.ac?'<select id="diode">'+opts(l.i?{D1:'Si',D2:'Ge',D3:'Zener'}:{D1:'Si',D2:'Ge'},l.D)+'</select>':''}</div>
   <div id="diagram">${schematic(l)}</div>
   <div class="formula" dir="ltr">${l.formula}${l.filtered?'<br>r = Vr(ac,rms) / |Vdc|':''}</div>
   <small>${l.ac?'تقريب نظري • المصدر 5 V قمة، 50 Hz'+(l.ct?'، نسبة 2:1':''):'جهد البدء '+l.config.dc+' V • غيّر الجهد لرسم I–V'}</small>
   <button id="clock7">بدء تحدّي 180 ثانية • تفريغ اللوحة</button><button id="hint7">تلميح المدرّس</button>
   <button id="preset">١　ضبط المصدر فقط</button>
   <div class="pair"><button id="ghost">إظهار الحل</button><button id="apply" title="استبدال التوصيل الحالي، يمكن التراجع بزر Z">تركيب الحل ↺</button></div>
   <div id="verdict"></div><progress id="progress" max="${l.edges.length}" value="0"></progress>
   <details id="steps"><summary>٢　خطوات الربط والمجسّات</summary><div id="rows"></div></details>
   <div id="plot5"></div>
   <details open><summary>٣　جدول القياسات</summary><small>أدخل قراءاتك ثم قارنها بالنموذج عند القيم المطلوبة.</small><div id="inputs"></div><button id="grade">تحقّق من قراءاتي</button><div id="score"></div></details>
   <button id="reset5">إعادة التجربة</button>`
  for(const id of ['load','cap','diode'])if($(id))$(id).onchange=()=>choose(i,{R:$('load').value,C:$('cap')?.value,D:$('diode')?.value})
  $('clock7').onclick=()=>{wire.replace([]);preset();meter.refresh();ghost=false;index=-1;focus=[];$('ghost').textContent='إظهار الحل';for(const field of host.querySelectorAll('input'))field.value='';challenge(i);update()}
  $('hint7').onclick=()=>{assisted();const e=check.wrong||check.missing[0];notice(e?(check.wrong?'راجع هذا الربط ':'جرّب ربط ')+e.a+' و '+e.b:'اقرأ الخرج من القناة الثانية.',true)}
  $('preset').onclick=()=>{preset();meter.refresh();update()}
  $('ghost').onclick=()=>{assisted();ghost=!ghost;focus=[];index=-1;$('ghost').textContent=ghost?'إخفاء الحل':'إظهار الحل';paint()}
  $('apply').onclick=()=>{assisted();preset();wire.replace(l.edges);ghost=false;focus=[];index=-1;$('ghost').textContent='إظهار الحل';update()}
  $('reset5').onclick=()=>{wire.replace([]);choose(i,l);preset();meter.refresh();update()}
  $('grade').onclick=grade
  for(const el of host.querySelectorAll('[data-part]')){
   function highlight(){const id=el.dataset.part;focus=nodes.filter(n=>n.id.startsWith(id+'.')).map(n=>n.id);index=-1;paint()}
   el.onclick=highlight;el.onkeydown=e=>{if(e.key==='Enter')highlight()}
  }
  worker.postMessage({id:++job,l,parts})
  update()
 }
 function preset(){
  if(meter.held)meter.toggle()
  Object.assign(generators[0],{on:true,shape:'sine',effect:'WAVE',freq:50,peak:5,offset:0,duty:50,phase:0})
  Object.assign(supply,{limit:1,power:true})
  $('volts').value=l.config.dc;$('ratio').value=l.config.ratio;syncGen()
  $('preset').textContent='✓ تم ضبط المصدر'
  configured=true
 }
 function correctSource(){
  const g=generators[0]
  return l.ac?g.on&&g.effect==='WAVE'&&g.shape==='sine'&&g.freq===50&&g.peak===5&&!g.offset&&(!l.ct||+$('ratio').value===2):supply.power&&+$('volts').value===l.config.dc&&supply.limit>=.01
 }
 function update(){
  if(!l)return
  last=wire.all
  check=verify(l,last)
  const n=l.edges.length-check.missing.length
  $('progress').value=n
  const v=$('verdict')
  v.className=check.wrong?'bad':check.ok?'ok':''
  v.textContent=check.wrong?'راجع السلك '+check.wrong.a+' ↔ '+check.wrong.b:check.ok?(correctSource()?'✓ التوصيل صحيح • اقرأ من الجهاز 1':'التوصيل صحيح • أعد ضبط المصدر للمقارنة'):'توصيلات صحيحة '+n+' / '+l.edges.length+'　·　Z للتراجع'
  $('rows').replaceChildren()
  l.edges.forEach((edge,i)=>{
   const row=document.createElement('button');row.dir='ltr';row.className=check.missing.includes(edge)?'':'ok'
   row.textContent=(row.className?'✓ ':i+1+'. ')+edge.a+'  ─  '+edge.b
   row.onclick=()=>{assisted();index=index===i?-1:i;focus=[];paint()}
   $('rows').append(row)
  })
  $('score').textContent=''
  for(const el of host.querySelectorAll('[id^=diff]'))el.textContent=''
  paint();graph()
 }
 function paint(){
  const el=$('ghosts')
  if(!visible||!l||!wire.active){if(el.firstChild)el.replaceChildren();return}
  const list=index>=0?[l.edges[index]]:ghost?check.missing:[]
  let html=''
  function point(id){
   const [x,y]=byID.get(id).screen
   html+='<circle cx="'+x+'" cy="'+y+'" r="10" fill="#26e4ae33" stroke="#044739" stroke-width="5"/><circle cx="'+x+'" cy="'+y+'" r="10" stroke="#60ffc8" stroke-width="3" fill="none"/>'
  }
  for(const {a,b} of list){
   const [x,y]=byID.get(a).screen,[X,Y]=byID.get(b).screen
   const d='M'+x+' '+y+' Q '+(x+X)/2+' '+((y+Y)/2+Math.min(88,Math.hypot(X-x,Y-y)*.35))+' '+X+' '+Y
   html+='<path d="'+d+'" stroke="#0b473a" fill="none" stroke-width="5"/><path d="'+d+'" fill="none" stroke="#54ffae" stroke-width="3" stroke-dasharray="7 4"/>'
   point(a);point(b)
  }
  focus.forEach(point);el.innerHTML=html
 }
 function graph(){
  if(!l||!visible)return
  const result=meter.result,el=$('plot5')
  if(result.busy||!check.ok||!result.traces?.every(c=>c.data)||!ref?.table){el.textContent=check.ok?(result.error||'جارٍ الحساب…'):'انقر رمز قطعة في المخطط لتحديد موقعها.';return}
  const [a,b]=result.traces.map(c=>c.data)
  let bars='',label='',legend=''
  const path=(pairs,col)=>'<polyline points="'+pairs.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2"/>'
  if(l.ac){
   const n=Math.max(1,Math.floor(b.length/3))
   const arrays=[a.slice(-n),b.slice(-n)]
   const scale=Math.max(.001,...arrays.flatMap(v=>[Math.abs(stats(v).lo),Math.abs(stats(v).hi)]))
   for(let k=0;k<2;k++)bars+=path(Array.from(arrays[k],(v,i)=>[10+i*278/Math.max(n-1,1),55-v*46/scale]),k?'#ffcd60':'#59dcd4')
   const m=stats(b)
   legend='دخل CH1　/　<span>خرج CH2</span>'
   label='Vp '+fmt(m.hi)+' V · DC '+fmt(m.avg)+' V'
   if(l.filtered)label+='<br>ΔVpp '+fmt(m.pp)+' V · r '+fmt(100*m.ac/Math.abs(m.avg))+' %'
  }else{
   const end=ref.curve.at(-1),X=x=>10+277*x/(end[0]||1),Y=y=>101-90*y/(end[1]||1)
   bars=path(ref.curve.map(([x,y])=>[X(x),Y(y)]),'#59dcd4')+'<circle cx="'+X(b[0])+'" cy="'+Y(result.amps*1000)+'" r="5" fill="#ffcd60"/>'
   legend='I–V　/　<span>نقطة التشغيل</span>'
   label=fmt(b[0])+' V · '+fmt(result.amps*1000)+' mA'
  }
  el.innerHTML='<div class="graph5">'+legend+'<svg viewBox="0 0 300 110" dir="ltr"><path d="M10 6V102H290 M10 55H290" stroke="#4a6778" fill="none"/>'+bars+'</svg><b dir="ltr">'+label+'</b></div>'+(l.filtered?'تموّج '+(l.i===3?'القنطرة':'نصف الموجة')+' بنفس القيم الأساسية '+fmt(ref.other)+' Vpp':'')
 }
 worker.onmessage=({data})=>{
  if(data.id!==job)return
  ref=data
  if(data.error){$('inputs').textContent=data.error;return}
  $('inputs').innerHTML=data.table.map(([name,unit],i)=>'<label dir="ltr">'+name+' ('+unit+')<input id="entry'+i+'" type="number" step="any" placeholder="—"/><small id="diff'+i+'"></small></label>').join('')
  graph()
 }
 function grade(){
  if(!ref?.table)return
  if(!check.ok||!correctSource()||meter.result.failed||meter.result.busy||!meter.result.traces?.every(t=>t.data)){$('score').textContent='تحقّق من الربط والقيم المطلوبة أولاً';return}
  let n=0
  ref.table.forEach(([name,u,v],i)=>{
   const el=$('entry'+i),d=$('diff'+i)
   if(!el.value.trim()){d.textContent='أدخل قيمة';return}
   const error=Math.abs(+el.value-v)/Math.max(1e-12,Math.abs(v))*100
   const good=error<=5||Math.abs(+el.value-v)<.0005
   d.className=good?'ok':'bad';d.textContent=fmt(v)+' · '+fmt(error)+'%'
   if(good)n++
  })
  award(l.i,n===ref.table.length)
  $('score').textContent='مطابق ضمن 5% أو دقة العرض: '+n+' / '+ref.table.length+' • المرجع ثم نسبة الخطأ'
 }
 function toggle(force=!visible){
  visible=force;host.hidden=!visible
  $('wires').classList.toggle('study',visible)
  if(!l)choose(0)
  wire.resize();update()
 }
 $('choose').onchange=e=>choose(+e.target.value)
 $('fold').onclick=()=>toggle(false)
 $('study').onclick=()=>toggle()
 wire.onchange=update;wire.onplace=paint;meter.onsolve=()=>{if(visible){graph();if(check.ok)update()}}
 return {toggle,get visible(){return visible}}
}
