import {stats,wave} from '../circuit/mna.js'
export const volts=[.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100]
export const times=Array.from({length:9},(_,i)=>[1,2,5].map(k=>k*10**(i-7))).flat()
const colors=['#66f9ee','#ffce53']
export const fmt=(v,n=3)=>Number.isFinite(v)?(Math.abs(v)<1e-12?'0':Number(v.toPrecision(n)).toString()):'—'
export const time=v=>Math.abs(v)<1e-6?fmt(v*1e9)+' ns':Math.abs(v)<.001?fmt(v*1e6)+' µs':Math.abs(v)<1?fmt(v*1e3)+' ms':fmt(v)+' s'
export function newScope(){
 return {ch:0,run:true,channels:[0,1].map(()=>({on:true,coupling:'DC',bw:false,scale:10,gain:1,invert:false,pos:0})),horizontal:14,x:0,level:0,edge:1,source:0,xy:false,acq:'Sample',measure:true,cursor:false,a:25,b:75,grid:true}
}
export function metrics(values,dt){
 const s=stats(values),mid=(s.hi+s.lo)/2
 let first,last,count=0
 if(dt&&s.pp>1e-7)for(let i=1;i<values.length;i++){
  if(values[i-1]<mid&&values[i]>=mid){
   last=i-1+(mid-values[i-1])/(values[i]-values[i-1]);first??=last;count++
  }
 }
 const period=count>1?dt*(last-first)/(count-1):null
 return {...s,period,freq:period?1/period:null}
}
export function processSignal(t,c,dt,acq){
 if(!t?.data)return null
 const d=t.data,v=new Float64Array(d.length),dc=c.coupling==='AC'?stats(d).avg:0
 const k=dt&&c.bw?1-Math.exp(-2*Math.PI*20000000*dt):1
 let filtered=d[0]
 for(let i=0;i<d.length;i++){
  const raw=acq==='Average'&&i>=3?(d[i]+d[i-1]+d[i-2]+d[i-3])/4:d[i]
  filtered+=k*(raw-filtered)
  v[i]=c.coupling==='GND'?0:(filtered-dc)*c.gain*(c.invert?-1:1)
 }
 return {v,m:metrics(v,dt)}
}
export function autoScale(s,data){
 let period
 s.channels.forEach((c,i)=>{
  const r=processSignal(data?.traces?.[i],c,data?.dt,s.acq)
  if(!r)return
  const m=r.m;c.on=true;c.pos=0;c.scale=volts.findIndex(x=>x*3.4>=Math.max(.003,Math.abs(m.hi),Math.abs(m.lo)))
  if(c.scale<0)c.scale=volts.length-1
  if(!period&&m.period){period=m.period;s.source=i;s.level=(m.hi+m.lo)/2}
 })
 s.x=0;s.xy=false
 if(period)s.horizontal=times.reduce((j,t,i)=>Math.abs(t-period/4)<Math.abs(times[j]-period/4)?i:j,0)
}
export function renderScope(canvas,s,data){
 const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height
 g.save();g.scale(W/1024,H/740)
 const text=(str,x,y,col='#e6f2ff',size=22)=>{g.fillStyle=col;g.font='bold '+size+'px monospace';g.fillText(str,x,y)}
 g.fillStyle='#104699';g.fillRect(0,0,1024,740)
 const left=22,top=58,w=790,h=536
 g.fillStyle='#07162c';g.fillRect(left,top,w,h)
 const traces=data?.traces||[],dt=data?.dt||0,raw=s.channels.map((c,i)=>processSignal(traces[i],c,dt,s.acq))
 const T=times[s.horizontal],trig=raw[s.source],n=raw.find(Boolean)?.v.length||1
 const span=dt?10*T/dt:0
 let origin=(n-1)/2,locked=false
 if(trig&&dt){
  const a=trig.v
  let best=Infinity
  for(let i=1;i<n;i++)if((a[i-1]-s.level)*s.edge<0&&(a[i]-s.level)*s.edge>=0){
   const q=i-1+(s.level-a[i-1])/(a[i]-a[i-1])
   if(Math.abs(q-n/2)<best){best=Math.abs(q-n/2);origin=q;locked=true}
  }
 }
 origin+=span*s.x/10
 text(s.run?(locked?'TRIG':'AUTO'):'STOP',22,37,s.run?'#94ffbf':'#ff8877',26)
 text(s.xy?'X-Y':time(T)+'/div',145,37)
 text('CH'+(s.source+1)+' '+(s.edge>0?'↑':'↓')+' '+fmt(s.level)+'V',395,37)
 text(s.acq,690,37)
 const selected=s.channels[s.ch]
 ;[['Coupling',selected.coupling],['BW LIMIT',selected.bw?'20 MHz':'OFF'],['VOLTS/DIV',volts[selected.scale]+' V'],['PROBE','×'+selected.gain],['INVERT',selected.invert?'ON':'OFF']].forEach(([label,value],i)=>{
  const y=top+33+i*108;text('F'+(i+1)+' '+label,828,y,'#c9e6ff',20);g.fillStyle='#d6ebfc';g.fillRect(826,y+13,184,45);text(value,840,y+44,'#153259',24)
 })
 g.save();g.beginPath();g.rect(left,top,w,h);g.clip()
 if(s.grid)for(let j=0;j<2;j++)for(let i=0;i<=(j?8:10);i++){
  g.strokeStyle=i===(j?4:5)?'#7496b7':'#38516f';g.setLineDash(i===(j?4:5)?[]:[3,6]);g.lineWidth=1.6
  g.beginPath();g.moveTo(left+(j?0:w*i/10),top+(j?h*i/8:0));g.lineTo(left+(j?w:w*i/10),top+(j?h*i/8:h));g.stroke()
 }
 g.setLineDash([])
 function sample(i,u){
  const a=raw[i]?.v
  if(!a)return NaN
  if(!dt)return a[0]
  if(u<0||u>n-1)return NaN
  const j=Math.floor(u);return a[j]+(a[Math.min(n-1,j+1)]-a[j])*(u-j)
 }
 const unit=(i,v)=>v/volts[s.channels[i].scale]+s.channels[i].pos
 for(let i=0;i<2;i++){
  const c=s.channels[i]
  if(!c.on||!raw[i]||s.xy&&(!raw[1]||!raw[0]||i===0||!s.channels[0].on))continue
  g.strokeStyle=colors[i];g.shadowColor=colors[i];g.shadowBlur=5;g.lineWidth=2.8;g.beginPath()
  const steps=Math.min(8000,Math.max(900,Math.ceil(span)))
  for(let j=0;j<=steps;j++){
   const t=origin+(j/steps-.5)*span,v=sample(i,t)
   if(!Number.isFinite(v))continue
   const X=s.xy?left+w*(.5+unit(0,sample(0,t))/10):left+w*j/steps
   g.lineTo(X,top+h*(.5-unit(i,v)/8))
  }
  g.stroke();g.shadowBlur=0
 }
 if(s.cursor&&!s.xy){
  for(const pos of [s.a,s.b]){g.fillStyle='#f9a7ef';g.fillRect(left+pos*w/100,top,2,h)}
  const dV=sample(s.ch,origin+(s.b/100-.5)*span)-sample(s.ch,origin+(s.a/100-.5)*span)
  text('Δt '+time((s.b-s.a)*T/10)+'    ΔV '+fmt(dV)+' V',40,95,'#ffc9f7')
 }
 if(!raw.some(Boolean))text(data?.failed?'CHECK CIRCUIT':'CONNECT SIGNAL + GND',210,338,'#94adca',29)
 else if(span>n)text('CAPTURE LIMIT',45,570,'#ffb990',18)
 g.restore()
 s.channels.forEach((c,i)=>text('CH'+(i+1)+' '+(!c.on?'OFF':raw[i]?volts[c.scale]+'V/div':traces[i]?.reason||'—'),25+295*i,632,colors[i],24))
 text('MEAS  CH'+(s.ch+1),788,632,colors[s.ch])
 const m=raw[s.ch]?.m
 if(m&&s.measure){
  text('f '+(m.freq?fmt(m.freq,5)+' Hz':'—')+'    T '+(m.period?time(m.period):'—')+'    Vpp '+fmt(m.pp,4)+'    RMS '+fmt(m.rms,4),25,677)
  text('Max '+fmt(m.hi,4)+' V    Min '+fmt(m.lo,4)+' V    Avg '+fmt(m.avg,4)+' V',25,716)
 }else if(!m)text('CH'+(s.ch+1)+'   '+(traces[s.ch]?.reason||'—'),28,690)
 g.restore();return raw
}
export function renderGenerator(canvas,list,index){
 const g=canvas.getContext('2d'),s=list[index]
 g.save();g.scale(canvas.width/1024,canvas.height/660)
 g.fillStyle='#081c29';g.fillRect(0,0,1024,660)
 g.font='bold 39px monospace'
 g.fillStyle=colors[index];g.fillText('CH'+(index+1)+'  '+s.shape.toUpperCase()+'    '+(s.on?'OUTPUT ON':'OFF')+'   '+s.effect,41,74)
 g.font='bold 32px monospace'
 ;['FREQ  '+s.freq+' Hz','AMPL  '+fmt(s.peak*2,5)+' Vpp','OFFS  '+s.offset+' V','DUTY  '+s.duty+' %','PHAS  '+s.phase+'°'].forEach((v,i)=>g.fillText(v,41,160+78*i,385))
 g.strokeStyle='#395360';g.lineWidth=2
 for(let i=0;i<=8;i++){g.beginPath();g.moveTo(446+i*67,121);g.lineTo(446+i*67,504);g.stroke()}
 for(let j=0;j<=6;j++){g.beginPath();g.moveTo(446,121+j*64);g.lineTo(982,121+j*64);g.stroke()}
 g.strokeStyle=colors[index];g.lineWidth=5;g.beginPath()
 for(let i=0;i<=532;i++)g.lineTo(446+i,310-wave(2*i/532/s.freq,s)*163/(Math.abs(s.offset)+s.peak*(s.effect==='MOD'?2:1)))
 g.stroke();g.fillStyle='#254156';g.fillRect(35,535,950,2);g.fillStyle=colors[1-index]
 const b=list[1-index];g.fillText('CH'+(2-index)+'   '+b.shape.toUpperCase()+'   '+b.freq+' Hz   '+(b.on?'ON':'OFF'),42,603)
 g.restore()
}

