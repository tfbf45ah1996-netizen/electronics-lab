import {screens,panel} from './models.js'
import {newScope,renderScope,renderGenerator,volts,times,time,fmt,autoScale} from './scope.js'
const $=s=>document.getElementById(s)
const start=(freq)=>({freq,shape:'sine',peak:5,offset:0,phase:0,duty:50,on:true,effect:'WAVE',depth:50,rate:5,stop:500,sweepTime:1,cv:0,gain:10})
export const generators=[start(50),start(100)]
export const supply={power:true,limit:1}
const scope=newScope()
let selected=0,view=-1,latest={},capture={},refresh=()=>{},invalidate=()=>{},raw=[],host
export function render(){
 renderGenerator(screens[1].image,generators,selected)
 raw=renderScope(screens[0].image,scope,capture)
 for(const t of screens)t.needsUpdate=true
 if(view>=0){
  const scr=$('screen4'),g=scr.getContext('2d')
  if(view<2)g.drawImage(screens[view].image,0,0,scr.width,scr.height)
  else{
   g.fillStyle='#161319';g.fillRect(0,0,1024,440)
   g.drawImage(panel.image,0,0)
   g.font='bold 34px monospace';g.fillStyle='#bbcada';g.fillText('SET  '+(+$('volts').value).toFixed(2)+' V    LIMIT '+supply.limit.toFixed(3)+' A',60,395)
  }
  $('liveMeter').textContent=$('dmm').hidden&&!$('handNote').hidden||!$('dmm').hidden?'DMM   '+$('reading').textContent:''
  const v=raw[scope.ch]?.m
  $('note4').textContent=latest.failed?latest.error:view===0?(v&&capture.dt&&times[scope.horizontal]*10<8*capture.dt?'عيّنات قليلة • زِد TIME/DIV':v&&capture.dt&&times[scope.horizontal]*10>capture.dt*raw[scope.ch].v.length?'النافذة أطول من التسجيل • قلّل TIME/DIV':!v?'وصّل طرف الإشارة الأحمر ومشبك الأرضي الأسود للقناة المختارة.':scope.xy?'المحور الأفقي CH1 والعمودي CH2':'المربعات 10 × 8 • القراءات من عينات الدائرة'):view===1?'الخرج الأحمر للإشارة والأسود للأرضي. السعة هنا من القمة إلى القمة.':'الأحمر موجب والأسود سالب. الأخضر أرضي مستقل.'
  if(view===1&&$('countHz'))$('countHz').textContent=raw[scope.ch]?.m.freq?fmt(raw[scope.ch].m.freq,5)+' Hz':'—'
 }
 invalidate()
}
export function received(data){latest=data;if(scope.run)capture=data}
export function syncGen(){
 for(const key of ['shape','freq','peak','offset','duty','phase'])$(key).value=generators[0][key]
}
export function options(){
 for(const key of ['shape','freq','peak','offset','duty','phase'])generators[0][key]=key==='shape'?$(key).value:Math.max(+$(key).min,Math.min(+$(key).max,+$(key).value))
 return {generators,power:supply.power,limit:supply.limit}
}
function button(text,cb,on=false,id=''){
 const b=document.createElement('button');b.textContent=text;b.className=on?'lit':'';if(id)b.id=id
 b.onclick=()=>{cb();layout();render()};host.append(b)
}
function band(title){
 host=document.createElement('section');$('keys4').append(host)
 if(title){const label=document.createElement('strong');label.textContent=title;host.append(label)}
}
function knob(label,get,set,min,max,step,format=v=>fmt(v,6)){
 const div=document.createElement('label');div.className='dial4'
 div.innerHTML='<span></span><i></i><output></output>'
 div.firstChild.textContent=label;host.append(div)
 const i=div.children[1],update=()=>{div.lastChild.textContent=format(get());i.style.transform='rotate('+(-142+284*(get()-min)/(max-min))+'deg)'}
 div.repaint=update
 function change(v){
  set(+Math.min(max,Math.max(min,step===1?Math.round(v):v)).toFixed(6));for(const el of $('keys4').querySelectorAll('.dial4'))el.repaint();render()
 }
 let y,base
 div.onpointerdown=e=>{e.preventDefault();y=e.clientY;base=get();div.setPointerCapture(e.pointerId)}
 div.onpointermove=e=>{if(div.hasPointerCapture(e.pointerId))change(base+Math.round((y-e.clientY)/3)*step)}
 div.onwheel=e=>{e.preventDefault();change(get()-Math.sign(e.deltaY)*step)}
 div.ondblclick=()=>{const value=prompt(label+'  ['+min+' – '+max+']',get());if(value!==null&&value.trim()&&Number.isFinite(+value))change(+value)}
 update()
}
function prop(o,key,name,min,max,step,changed=()=>{},format){
 knob(name,()=>o[key],v=>{o[key]=v;changed()},min,max,step,format)
}
function layout(){
 $('keys4').replaceChildren()
 const c=scope.channels[scope.ch],s=generators[selected]
 if(view===0){
  band('CHANNEL')
  for(const i of [0,1])button('CH'+(i+1),()=>scope.ch=i,i===scope.ch)
  button(c.on?'ON':'OFF',()=>c.on=!c.on,c.on)
  button('AUTO',()=>autoScale(scope,capture),false,'autoscale')
  button(scope.run?'RUN':'STOP',()=>{scope.run=!scope.run;if(scope.run)capture=latest},scope.run,'freeze')
  band('')
  button('F1 '+c.coupling,()=>c.coupling=next(['DC','AC','GND'],c.coupling))
  button('F2 BW',()=>c.bw=!c.bw,c.bw)
  button('F3 V/div',()=>c.scale=(c.scale+1)%volts.length)
  button('F4 ×'+c.gain,()=>c.gain=11-c.gain)
  button('F5 INV',()=>c.invert=!c.invert,c.invert)
  band('')
  prop(c,'scale','V / DIV',0,volts.length-1,1,undefined,v=>volts[Math.round(v)]+' V')
  prop(c,'pos','VERT POS',-5,5,.1)
  prop(scope,'horizontal','TIME / DIV',0,times.length-1,1,undefined,v=>time(times[Math.round(v)]))
  prop(scope,'x','HORIZ POS',-5,5,.1)
  band('TRIGGER')
  button('CH'+(scope.source+1),()=>scope.source=1-scope.source)
  button(scope.edge>0?'↑ Rising':'↓ Falling',()=>scope.edge*=-1)
  prop(scope,'level','LEVEL V',-100,100,.1)
  band('')
  button('MEASURE',()=>scope.measure=!scope.measure,scope.measure)
  button('CURSOR',()=>scope.cursor=!scope.cursor,scope.cursor)
  button('ACQ',()=>scope.acq=next(['Sample','Average'],scope.acq),scope.acq!=='Sample')
  button('DISPLAY',()=>scope.grid=!scope.grid,scope.grid)
  button('XY',()=>scope.xy=!scope.xy,scope.xy)
  if(scope.cursor){band('CURSOR');for(const key of ['a','b'])prop(scope,key,key.toUpperCase()+' %',0,100,1)}
 }else if(view===1){
  const apply=()=>{syncGen();refresh()}
  band('OUTPUT')
  for(let i=0;i<2;i++)button('CH'+(i+1),()=>selected=i,i===selected)
  button(s.on?'ON':'OFF',()=>{s.on=!s.on;apply()},s.on)
  button('OK',apply)
  band('')
  for(const k of ['sine','square','triangle'])button(k.toUpperCase(),()=>{s.shape=k;apply()},s.shape===k)
  band('')
  for(const k of ['WAVE','MOD','SWEEP','VCO'])button(k,()=>{s.effect=k;apply()},s.effect===k)
  button('COUNTER',()=>alert('CH'+(scope.ch+1)+'  '+$('countHz').textContent))
  button('SYSTEM ↺',()=>{Object.assign(s,start(selected?100:50));apply()})
  band('')
  prop(s,'freq','FREQ Hz',1,50000,1,apply)
  knob('AMPL Vpp',()=>s.peak*2,v=>{s.peak=v/2;apply()},.2,24,.2)
  prop(s,'offset','OFFS V',-10,10,.1,apply)
  prop(s,'duty','DUTY %',1,99,1,apply)
  prop(s,'phase','PHASE °',-360,360,1,apply)
  if(s.effect==='MOD'){prop(s,'rate','AM Hz',1,1000,1,apply);prop(s,'depth','DEPTH %',0,100,1,apply)}
  if(s.effect==='VCO'){prop(s,'cv','CV V',0,10,.1,apply);prop(s,'gain','Hz / V',1,1000,1,apply)}
  if(s.effect==='SWEEP'){prop(s,'stop','STOP Hz',1,50000,10,apply);prop(s,'sweepTime','TIME s',.01,5,.01,apply)}
  band('COUNTER • SCOPE CH'+(scope.ch+1));const o=document.createElement('output');o.id='countHz';host.append(o)
 }else{
  band('DC OUTPUT')
  button(supply.power?'POWER ON':'POWER OFF',()=>{supply.power=!supply.power;refresh()},supply.power,'power4')
  band('VOLTAGE')
  for(const [name,step] of [['COARSE V',1],['FINE V',.01]])knob(name,()=>+$('volts').value,v=>{$('volts').value=v;refresh()},0,60,step)
  band('CURRENT')
  for(const [name,step] of [['COARSE A',.1],['FINE A',.001]])prop(supply,'limit',name,.001,5,step,refresh)
 }
}
function next(list,v){return list[(list.indexOf(v)+1)%list.length]}
export function controller(change,draw,close){
 refresh=change;invalidate=draw
 $('exit4').onclick=close
 function open(i){
  view=i;$('instrument').hidden=i<0
  if(i<0)return
  $('case4').dataset.model=i
  $('screen4').height=[740,660,440][i]
  $('badge').textContent=['UNI-T','FeelElec','ZHAOXIN'][i]
  $('spec').textContent=['UTD2102CEX     100 MHz   1 GSa/s','FY6900     DDS   •   2 CHANNEL','RXN-605D     DC POWER SUPPLY'][i]
  $('sockets').innerHTML=[['CH1','CH2','EXT TRIG'],['CH1','GND','CH2'],['−','GND','+']][i].map((t,j)=>'<span style="--ring:'+[['#efa72b','#20afd1','#697379'],['#d23726','#181e24','#2682ab'],['#171b20','#1a986e','#da3628']][i][j]+'">'+t+'</span>').join('')
  $('deviceName').textContent=['UNI-T   UTD2102CEX','FeelElec   FY6900','ZHAOXIN   RXN-605D'][i]
  for(let j=0;j<3;j++)$('tab'+j).classList.toggle('lit',i===j)
  layout();render()
 }
 for(let i=0;i<3;i++)$('tab'+i).onclick=()=>open(i)
 return {open,get showing(){return view>=0}}
}

