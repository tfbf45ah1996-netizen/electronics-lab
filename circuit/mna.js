// Modified nodal analysis. SI units, independent source currents positive into +.
class Sets {
 p=new Map()
 root(x){let y=this.p.get(x);if(y===undefined)return x
 const r=this.root(y);this.p.set(x,r);return r}
 join(a,b){a=this.root(a);b=this.root(b);if(a!==b)this.p.set(a,b)}
}
function eliminate(A){
 const n=A.length
 for(let k=0;k<n;k++){
  let p=k
  for(let i=k+1;i<n;i++)if(Math.abs(A[i][k])>Math.abs(A[p][k]))p=i
  ;[A[k],A[p]]=[A[p],A[k]]
  const d=A[k][k]
  if(Math.abs(d)<1e-19)throw Error('تعارض مصادر أو حلقة قصر')
  for(let i=k+1;i<n;i++){
   if(!A[i][k])continue
   const f=A[i][k]/d
   for(let j=k+1;j<=n;j++)A[i][j]-=f*A[k][j]
  }
 }
 const x=new Float64Array(n)
 for(let i=n-1;i>=0;i--){
  let v=A[i][n]
  for(let j=i+1;j<n;j++)v-=A[i][j]*x[j]
  x[i]=v/A[i][i]
  if(!Number.isFinite(x[i]))throw Error('قيمة خارج نطاق الحل')
 }
 return x
}
export function wave(t,s){
 if(s.on===false)return 0
 let cycles=t*s.freq
 if(s.effect==='SWEEP'){
  const span=s.sweepTime||1,n=Math.floor(t/span),z=t-n*span,end=s.stop||s.freq
  cycles=n*span*(s.freq+end)/2+z*s.freq+(end-s.freq)*z*z/(2*span)
 }
 if(s.effect==='VCO')cycles=t*Math.max(1,s.freq+(s.cv||0)*(s.gain||1))
 const u=cycles+s.phase/360,p=u-Math.floor(u)
 const k=s.shape==='square'?(p<s.duty/100?1:-1):s.shape==='triangle'?1-4*Math.abs(p-.5):Math.sin(2*Math.PI*p)
 const env=s.effect==='MOD'?1+s.depth/100*Math.sin(2*Math.PI*s.rate*t):1
 return s.offset+s.peak*k*env
}
export function stats(arr){
 const n=arr.length
 let lo=Infinity,hi=-Infinity,avg=0,sq=0
 for(const v of arr){avg+=v;lo=Math.min(v,lo);hi=Math.max(v,hi);sq+=v*v}
 avg/=n
 return {avg,lo,hi,pp:hi-lo,rms:Math.sqrt(sq/n),ac:Math.sqrt(Math.max(0,sq/n-avg*avg))}
}
// Shockley junction with 1 ohm series resistance. The junction's implicit
// equation is monotone. Evaluate the derivative after the local Newton solve.
function junction(v,vf,vt=.047,scale=.005){
 const Is=scale/Math.expm1(vf/vt)
 let u=Math.min(v,vf+vt*Math.log1p(Math.max(0,v-vf)/scale))
 for(let i=0;i<16;i++){
  const e=Is*Math.exp(u/vt),step=(u+e-Is-v)/(1+e/vt)
  u-=step
  if(Math.abs(step)<1e-11)break
 }
 const e=Is*Math.exp(u/vt)
 return [e-Is+1e-9*v,e/(vt+e)+1e-9]
}
export function simulate(parts,wires,options={}){
 const cfg={dc:5,freq:50,peak:5,offset:0,shape:'sine',phase:0,duty:50,ratio:1,pot:.5,points:256,cycles:8,...options}
 const net=new Sets(),island=new Sets(),used=new Set(),ids=new Set(),edges=[],warnings=new Set()
 for(const {a,b} of wires){net.join(a,b);used.add(a);used.add(b)}
 const root=x=>net.root(x)
 const link=(a,b)=>{ids.add(a);ids.add(b);island.join(root(a),root(b))}
 function add(type,a,b,value,id){
  link(a,b);edges.push({type,a,b,value,id,v:0,i:0})
 }
 const fail=message=>{throw Error(message)}
 const short=root('PS.2')===root('PS.0')
 if(short&&cfg.power!==false&&!cfg.limit)fail('قصر بين طرفي مجهّز DC')
 if(short&&cfg.power!==false)warnings.add('قصر • تحديد التيار')
 if(cfg.power!==false&&!short)add(cfg.cc?'I':'V','PS.2','PS.0',cfg.cc?-cfg.limit:cfg.dc,'DC')
 for(const n of [1,2]){
  const a='GEN'+n+'.IN',b='GEN'+n+'.GND'
  const settings=cfg.generators?.[n-1]||cfg
  if(settings.on===false)continue
  if(root(a)===root(b))fail('قصر في مخرج المولّد')
  add('V',a,b,t=>wave(t,settings),'GEN'+n)
 }
 const hasMeter=cfg.meter?.every(Boolean)&&cfg.meter.length===2
 if(hasMeter){
  const [a,b]=cfg.meter
  if(root(a)===root(b))fail('افتح مسار التيار وضع المقياس على التوالي')
  for(const e of edges)if([e.a,e.b].every(p=>[root(a),root(b)].includes(root(p))))fail('قصر بالمقياس • اربطه على التوالي')
  used.add(a);used.add(b);add('V',a,b,0,'METER')
 }
 let transient=!!cfg.transient
 const val=s=>parseFloat(s)*(s.includes('MΩ')?1e6:s.includes('k')?1e3:1)
 for(const p of parts){
  const [a,b,c,d,e,f,g,h]=p.pins,n=p.pins.filter(pin=>used.has(pin)).length
  if(cfg.burnt?.includes(p.id))continue
  if(n<2&&!(p.type==='C'&&cfg.liveRC&&cfg.charge?.[p.id]&&p.pins.every(k=>cfg.observe?.some(j=>j&&root(j)===root(k)))))continue
  const v=p.value
  if(p.type==='R')add('R',a,b,val(v),p.id)
  else if(p.type==='C')add('C',a,b,parseFloat(v)*1e-6,p.id)
  else if(p.type==='L')add('L',a,b,parseFloat(v)*1e-3,p.id)
  else if(p.type==='RV'){
   const k=Math.max(.001,Math.min(.999,cfg.pot))
   add('R',a,c,val(v)*k);add('R',c,b,val(v)*(1-k))
  }else if(p.type==='D')add('D',a,b,v,p.id)
  else if(p.type==='LED'&&cfg.burnt?.includes(p.id))continue
  else if(p.type==='LED')add('D',a,b,({'#d53431':1.85,'#f6ae25':2.05,'#188766':2.25,'#237cb7':3.1})[v]||2,p.id)
  else if(p.type==='BR'){
   for(const x of [a,b]){add('D',x,c,'Si');add('D',d,x,'Si')}
  }else if(p.type==='T'){
   // Pin order P1,P2,S1,S2,CT. Each ideal half winding reflects current.
   link(a,b)
   for(const [x,y] of [[c,e],[e,d]]){
    add('T',x,y,cfg.ratio/2,p.id);Object.assign(edges.at(-1),{primary:[a,b]})
   }
  }else if(p.type==='Q'&&v==='BC107'){
   add('NPN',a,c,100,p.id);link(b,c);edges.at(-1).collector=b
  }else if(p.type==='U'&&v==='LM741'){
   if(![b,c,d,f,g].every(pin=>used.has(pin)))fail('أكمل تغذية ومداخل LM741')
   add('AMP',f,d,1e4,p.id);edges.at(-1).pins=[b,c,g];for(const q of [b,c,g])link(q,d)
  }else if(p.type==='U'&&v==='IC555'){
   if(![a,b,f,h].every(pin=>used.has(pin)))fail('أكمل أطراف IC555')
   add('555',c,a,0,p.id);Object.assign(edges.at(-1),{pins:[b,used.has(d)?d:h,f,g,h],on:true})
   for(const q of [b,d,f,g,h])link(q,a)
   transient=true
  }else if(p.type==='SW'){if(cfg.pressed)add('R',a,b,.01)}
  else fail('النموذج غير متاح لهذه القطعة: '+p.id)
 }
 const group=x=>island.root(root(x))
 const caps=edges.filter(e=>e.type==='C')
 const live=cfg.liveRC&&caps.length>0&&!transient&&!edges.some(e=>e.type==='L')&&![1,2].some(i=>['.IN','.GND'].some(k=>used.has('GEN'+i+k)||cfg.observe?.includes('GEN'+i+k)))
 if(live)for(const e of caps)e.v=cfg.charge?.[e.id]||0
 const driven=new Set(edges.filter(e=>['DC','GEN1','GEN2'].includes(e.id)).map(e=>group(e.a)))
 if(live)for(const e of caps)if(e.v)driven.add(group(e.a))
 for(const e of edges)if(e.type==='T'&&driven.has(group(e.primary[0])))driven.add(group(e.a))
 // Separate local reference for each galvanically isolated winding or supply.
 const refs=new Map()
 for(const pin of ['PS.0','GEN1.GND','GEN2.GND',...ids])if(!refs.has(group(pin)))refs.set(group(pin),root(pin))
 const vars=new Map()
 for(const pin of ids)if(root(pin)!==refs.get(group(pin)))vars.set(root(pin),0)
 let size=0
 for(const k of vars.keys())vars.set(k,size++)
 const idx=pin=>vars.get(root(pin))??-1
 let limiting=false
 const count=size
 for(const e of edges){
  e.x=idx(e.a);e.y=idx(e.b)
  if(['V','T','AMP'].includes(e.type))e.k=size++
  if(e.primary)e.p=e.primary.map(idx)
  if(e.pins)e.ps=e.pins.map(idx)
 }
 if(size>125)fail('هذه الدائرة أكبر من حد المحاكاة التفاعلية')
 const A=Array.from({length:size},()=>new Float64Array(size+1))
 let state=new Float64Array(size)
 const voltage=(s,i)=>i<0?0:s[i]
 function step(t,dt){
  let guess=state
  for(let it=0;it<80;it++){
   for(const row of A)row.fill(0)
   for(let i=0;i<count;i++)A[i][i]=1e-13
   function put(i,j,x){if(i>=0&&j>=0)A[i][j]+=x}
   function branch(i,j,G,I=0){
    put(i,i,G);put(j,j,G);put(i,j,-G);put(j,i,-G);put(i,size,-I);put(j,size,I)
   }
   function v(i){return voltage(guess,i)}
   function dependent(i,j,u,w,g,offset){
    put(i,u,g);put(i,w,-g);put(j,u,-g);put(j,w,g);put(i,size,-offset);put(j,size,offset)
   }
   for(const e of edges){
    const {x,y,k,value:r,type}=e,dv=v(x)-v(y)
    if(type==='I')branch(x,y,0,r)
    if(type==='R')branch(x,y,1/r)
    if(type==='C'&&dt)branch(x,y,r/dt,-r/dt*e.v)
    if(type==='L')branch(x,y,dt?dt/r:1e5,dt?e.i:0)
    if(type==='D'){
     let [I,G]=junction(dv,typeof r==='number'?r:r==='Ge'?.30:.70,r==='Ge'?.034:.047)
     if(r==='Zener'){const [iz,gz]=junction(-dv,5.1,.035);I-=iz;G+=gz}
     branch(x,y,G,I-G*dv)
    }
    if(type==='NPN'){
     const z=idx(e.collector)
     // Simplified Ebers-Moll forward and reverse junctions.
     for(const [em,col,beta] of [[y,z,r],[z,y,2]]){
      const u=v(x)-v(em),[I,G]=junction(u,.68,.032,.005/beta)
      branch(x,em,G,I-G*u);dependent(col,em,x,em,beta*G,beta*(I-G*u))
     }
    }
    if(type==='555'){
     const [trig,reset,thr,dis,power]=e.ps
     branch(x,e.on?power:y,.1);branch(dis,y,e.on?1e-10:.1)
    }
    if(k===undefined)continue
    put(x,k,1);put(y,k,-1)
    if(limiting&&e.id==='DC'){put(k,k,1);put(k,size,-cfg.limit);continue}
    put(k,x,1);put(k,y,-1)
    if(type==='V')put(k,size,typeof r==='function'?r(t):r)
    if(type==='T'){
     const [a,b]=e.p
     put(k,a,-r);put(k,b,r);put(a,k,-r);put(b,k,r)
    }
    if(type==='AMP'){
     const [inv,plus,hi]=e.ps
     const diff=v(plus)-v(inv),rail=Math.max(0,v(hi)-v(y))
     if(diff*r>rail&&rail>0){put(k,hi,-1);put(k,y,1)}
     else if(diff*r>=0||!rail){put(k,plus,-r);put(k,inv,r)}
    }
   }
   const next=eliminate(A)
   let delta=0
   for(let i=0;i<size;i++)delta=Math.max(delta,Math.abs(next[i]-guess[i]))
   if(delta<2e-6)return next
   const factor=Math.min(1,(it<5?3:.4)/delta)
   if(factor<1)for(let i=0;i<size;i++)next[i]=guess[i]+factor*(next[i]-guess[i])
   guess=next
  }
  return null
 }
 const reactive=edges.filter(e=>['L','C','555'].includes(e.type))
 const ac=transient||['GEN1','GEN2'].some(k=>used.has(k+'.IN')||used.has(k+'.GND')||cfg.observe?.includes(k+'.IN'))
 const enabled=(cfg.generators||[]).filter((s,i)=>s.on&&(used.has('GEN'+(i+1)+'.IN')||cfg.observe?.includes('GEN'+(i+1)+'.IN')))
 const freqs=enabled.map(s=>s.effect==='VCO'?Math.max(1,s.freq+s.cv*s.gain):s.freq)
 const slow=freqs.length?Math.min(...freqs):cfg.freq
 const fast=Math.max(slow,...freqs,...enabled.filter(s=>s.effect==='SWEEP').map(s=>s.stop))
 const base=Math.max(slow,fast/12)
 if(base>slow)warnings.add('فرق التردد كبير • نافذة قياس قصيرة')
 const samples=ac?Math.min(2048,Math.ceil(cfg.points*fast/base)):1,period=1/base,cycles=ac?cfg.cycles:1
 const traces=[1,2].map(n=>{
  const key='CH'+n,hi=key+'.IN',lo=key+'.GND'
  const reason=!used.has(hi)?'OPEN':!used.has(lo)?'NO GND':group(hi)!==group(lo)||!driven.has(group(hi))?'FLOAT':null
  return {reason,a:idx(hi),b:idx(lo),data:reason?null:new Float64Array(samples*Math.min(cycles,6))}
 })
 const dt=ac?period/samples:0
 const records=Array.from({length:size},()=>new Float64Array(samples))
 let steps=0
 function advance(t,h,depth=0){
  if(++steps>60000)fail('تجاوز حد الخطوات الزمنية')
  limiting=false
  let next=step(t,h)
  if(live&&cfg.limit&&next&&cfg.power!==false&&!short&&-next[edges.find(e=>e.id==='DC').k]>cfg.limit+1e-9){
   limiting=true;next=step(t,h)
  }
  let jump=0
  if(next)for(const e of reactive){
   const u=voltage(next,e.x)-voltage(next,e.y)
   if(e.type==='C')jump=Math.max(jump,Math.abs(u-e.v))
   if(e.type==='L')jump=Math.max(jump,Math.abs(u*h/e.value)*20)
  }
  if(h&&depth<6&&(!next||jump>.25&&depth<3)){
   advance(t-h/2,h/2,depth+1);advance(t,h/2,depth+1);return
  }
  if(!next)fail('تعذّر تقارب الدائرة')
  state=next
  const v=i=>voltage(state,i)
  for(const e of reactive){
   const u=v(e.x)-v(e.y)
   if(e.type==='L')e.i+=u*h/e.value
   if(e.type==='C'&&u<-.05)warnings.add('قطبية معكوسة '+e.id)
   e.v=u
   if(e.type==='555'){
    const [trig,reset,thr,dis,power]=e.ps,rail=v(power)-v(e.y)
    if(v(reset)-v(e.y)<.7)e.on=false
    else if(v(trig)-v(e.y)<rail/3)e.on=true
    else if(v(thr)-v(e.y)>rail*2/3)e.on=false
   }
  }
 }
 let drift=0
 for(let j=0;j<cycles;j++){
  drift=0
  for(let i=0;i<samples;i++){
   const h=live?(cfg.delta||.0001):ac?period/samples:0
   if(live){for(let sub=1;sub<=16;sub++)advance(sub*h/16,h/16)}else advance((j*samples+i+1)*h,h)
   if(j>=cycles-6)for(const ch of traces)if(ch.data)
    ch.data[(j-Math.max(0,cycles-6))*samples+i]=voltage(state,ch.a)-voltage(state,ch.b)
   for(let k=0;k<size;k++){drift=Math.max(drift,Math.abs(records[k][i]-state[k]));records[k][i]=state[k]}
  }
 }
 if(ac&&drift>.01)warnings.add('آخر دورة • قد يستمر العابر')
 const channel=id=>records[edges.find(e=>e.id===id).k]
 const amps=cfg.power===false?0:short||cfg.cc?cfg.limit:-stats(channel('DC')).avg
 if(!live&&cfg.limit&&!cfg.cc&&!short&&amps>cfg.limit+1e-9)return simulate(parts,wires,{...cfg,cc:true})
 const actual=cfg.power===false||short?0:cfg.cc||limiting?stats(records[idx('PS.2')]).avg:cfg.dc
 if((cfg.cc||limiting)&&(actual<-.0001||actual>cfg.dc+.0001))fail('خارج نطاق تنظيم التيار')
 if(Math.abs(amps)>5.0001)fail('تجاوز حد المجهّز 5 A')
 const [a,b]=cfg.observe||[]
 let values=null,error=''
 if(hasMeter){
  if(!driven.has(group(a)))error='لا يوجد مصدر في المسار'
  else values=channel('METER')
 }else if(a&&b){
  if(root(a)===root(b))values=new Float64Array(samples)
  else if(!driven.has(group(a))||group(a)!==group(b))error='نقطتان بلا مرجع مشترك'
  else values=Float64Array.from({length:samples},(_,i)=>(records[idx(a)]?.[i]||0)-(records[idx(b)]?.[i]||0))
 }
 const leds={}
 for(const e of edges)if(e.id?.startsWith('LED')){
  let sum=0
  for(let i=0;i<samples;i++){
   const v=(records[e.x]?.[i]||0)-(records[e.y]?.[i]||0)
   sum+=Math.max(0,junction(v,e.value)[0])
  }
  leds[e.id]=sum/samples
 }
 const charge={},overloads=[]
 let evolving=false
 if(live)for(const e of caps){
  charge[e.id]=e.v
  if(Math.abs(e.v-(cfg.charge?.[e.id]||0))>1e-7)evolving=true
 }
 for(const e of edges)if(e.type==='R'&&/^R[0-9]+$/.test(e.id)){
  let sum=0
  for(let i=0;i<samples;i++)sum+=((records[e.x]?.[i]||0)-(records[e.y]?.[i]||0))**2
  const watts=sum/samples/e.value
  if(watts>.25)overloads.push({id:e.id,watts})
 }
 return {charge,overloads,evolving,live:!!live,leds,actual,cc:cfg.power!==false&&(short||limiting||!!cfg.cc),traces,dt,values,metrics:values&&stats(values),amps,steps,error,warnings:[...warnings],period}
}



