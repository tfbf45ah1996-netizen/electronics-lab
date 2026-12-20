import assert from 'node:assert/strict'
import {Connections,setup} from './board/wires.js'
import {nodes,parts} from './board/layout.js'
// No browser needed to validate the physical node registry.
globalThis.document={createElement:()=>({getContext:()=>new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})})}
setup()
assert.equal(new Set(nodes.map(n=>n.id)).size,nodes.length)
for(const p of parts)assert(p.pins.length>=2)
const s=new Connections()
assert(!s.add('D1.A','D1.A','red'))
assert(s.add('D1.A','R1.1','red'))
assert(!s.add('R1.1','D1.A','black'))
assert(s.add('D1.K','R1.1','black',s.all[0]))
assert.equal(s.all.length,1)
s.undo();assert.equal(s.all[0].a,'D1.A')
s.redo();assert.equal(s.all[0].a,'D1.K')
s.undo();s.commit([]);s.redo();assert.equal(s.all.length,0)
console.log(parts.length,nodes.length,'OK')
assert.deepEqual(parts.filter(p=>p.type==='R'&&p.value==='1kΩ').map(p=>p.id),['R25','R37'])
assert.deepEqual(parts.find(p=>p.id==='R37').pins,['R37.1','R37.2'])
import {resistance,format} from './devices/ohms.js'
const wire=(a,b)=>({a,b})
const measure=(w,a='R37.1',b='R37.2')=>resistance(parts,w,a,b)
assert.equal(format(measure([])),'1.000 kΩ')
assert.equal(measure([wire('R37.1','R25.1'),wire('R37.2','R25.2')]),500)
assert.equal(measure([wire('R37.2','R25.1')],'R37.1','R25.2'),2000)
assert.equal(measure([wire('R37.2','R37.1')]),0)
assert.equal(measure([],'R37.1','R25.2'),Infinity)
assert.equal(measure([wire('R37.1','PS.2')]),null)
console.log('DMM tests passed')
import {dc} from './circuit/dc.js'
const div=[wire('PS.2','R37.1'),wire('R37.2','R25.1'),wire('R25.2','PS.0')]
const m=dc(parts,div,5)
assert.equal(m.measure('PS.2','PS.0'),5)
assert.equal(m.measure('PS.0','PS.2'),-5)
assert.equal(m.measure('PS.2','PS.1'),null)
assert.equal(m.measure('R37.2','PS.0'),2.5)
assert.equal(m.measure('R37.1','R37.2'),2.5)
assert.equal(m.amps,.0025)
assert(dc(parts,[wire('PS.2','PS.0')],5).error)
const si=dc(parts,[div[0],wire('R37.2','D1.A'),wire('D1.K','PS.0')],5)
const vf=si.measure('D1.A','D1.K')
assert(vf>.66&&vf<.71)
console.log('DC PASS',vf)
import {simulate,stats} from './circuit/mna.js'
const src='GEN1.IN',ret='GEN1.GND',out='R37.1',low='R37.2'
const connect=(...rows)=>rows.flatMap(row=>row.slice(1).map(b=>wire(row[0],b)))
function sim(w,a=out,b=low,opt={}){return simulate(parts,w,{observe:[a,b],...opt})}
function near(name,v,expect,tol){console.log(name,v);assert(Math.abs(v-expect)<tol,name)}
near('MNA divider',sim(div,'R37.2','PS.0').metrics.avg,2.5,1e-6)
near('ammeter',sim([div[0],div[2]],'R37.2','R25.1',{meter:['R37.2','R25.1']}).metrics.avg,.0025,1e-8)
assert.throws(()=>sim([],'PS.2','PS.0',{meter:['PS.2','PS.0']}))
near('AC',sim([],src,ret).metrics.ac,5/Math.sqrt(2),1e-6)
near('AC + offset',sim([],src,ret,{offset:2}).metrics.avg,2,1e-6)
near('square',sim([],src,ret,{shape:'square'}).metrics.ac,5,1e-6)
near('triangle',sim([],src,ret,{shape:'triangle'}).metrics.ac,5/Math.sqrt(3),.001)
const rc=connect([src,out],[low,'C11.＋'],[ret,'C11.−'])
const t=sim(rc,low,ret,{freq:1/(2*Math.PI*.001)})
near('RC cutoff',t.metrics.ac,2.5,.03)
const rl=connect([src,out],[low,'L8.1'],[ret,'L8.2'])
near('RL cutoff',sim(rl,out,low,{freq:1000/(2*Math.PI*.01)}).metrics.ac,2.5,.03)
const half=connect([src,'D1.A'],['D1.K',out],[ret,low])
const hw=sim(half)
near('Half peak',hw.metrics.hi,4.3,.04)
near('Half average incl. forward drop',hw.metrics.avg,5/Math.PI-.35,.05)
const bridge=connect([src,'BR1.AC1'],[ret,'BR1.AC2'],['BR1.+',out],['BR1.−',low])
const fw=sim(bridge)
near('Bridge peak',fw.metrics.hi,5-1.4,.05)
near('Bridge double frequency',fw.values[63],fw.values[191],.00001)
for(const c of [1,19,23]){
 const filter=sim([...bridge,...connect([out,'C'+c+'.＋'],[low,'C'+c+'.−'])])
 console.log('filter',c,filter.metrics.pp,filter.steps)
 assert(filter.metrics.pp<fw.metrics.pp)
 if(c===23)assert(filter.metrics.pp<.5)
}
const ct=connect([src,'T1.P1'],[ret,'T1.P2'],['T1.S1','D1.A'],['T1.S2','D4.A'],[out,'D1.K','D4.K'],[low,'T1.CT'])
near('Center tap',sim(ct,out,low,{ratio:2}).metrics.hi,4.3,.05)
const zn=connect(['PS.2',out],[low,'D3.K'],['PS.0','D3.A'])
near('zener',sim(zn,low,'PS.0',{dc:10}).metrics.avg,5.1,.04)
near('Si',sim([div[0],wire('R37.2','D1.A'),wire('D1.K','PS.0')],'D1.A','D1.K').metrics.avg,.69,.02)
console.log('PASS')

const pin=(id,k)=>parts.find(p=>p.id===id).pins[k-1]
const timer=Array.from({length:8},(_,i)=>pin('U3',i+1))
const astable=connect(['PS.2',timer[7],timer[3],out],['PS.0',timer[0],'C11.−'],[low,'R25.1',timer[6]],['R25.2','C11.＋',timer[1],timer[5]])
const timing=sim(astable,timer[2],'PS.0',{freq:50,points:1024})
console.log('555',timing.metrics)
assert(timing.metrics.pp>4.9)
const op=Array.from({length:8},(_,i)=>pin('U1',i+1))
const follower=connect(['PS.2',op[6],out],['PS.0',op[3],'R25.2'],[low,op[2],'R25.1'],[op[5],op[1]])
near('LM741',sim(follower,op[5],'PS.0').metrics.avg,2.5,.003)
const npn=connect(['PS.2',out,'R25.1'],[low,'Q1.C'],['R25.2','Q1.B'],['PS.0','Q1.E'])
const vce=sim(npn,'Q1.C','Q1.E').metrics.avg
console.log('NPN',vce);assert(vce>=0&&vce<.4)
const acA=sim(connect([src,out]),low,ret,{meter:[low,ret]})
near('AC ammeter',acA.metrics.ac,.005/Math.sqrt(2),1e-7)
const stepRC=sim(connect(['PS.2',out],[low,'C11.＋'],['PS.0','C11.−']),low,'PS.0',{transient:true,freq:1000,cycles:1})
near('RC t=tau',stepRC.metrics.hi,5*(1-Math.exp(-1)),.006)
const ge=sim([div[0],wire('R37.2','D2.A'),wire('D2.K','PS.0')],'D2.A','D2.K')
near('Ge',ge.metrics.avg,.3,.02)
const red=sim([div[0],wire('R37.2','LED1.A'),wire('LED1.K','PS.0')],'LED1.A','LED1.K')
near('Red LED',red.metrics.avg,1.85,.05)
const filtered=(c,base)=>sim([...base,...connect([out,c+'.＋'],[low,c+'.−'])]).metrics.pp
assert(filtered('C23',bridge)<filtered('C19',bridge))
assert(filtered('C23',bridge)<filtered('C23',half))
near('Reverse polarity',sim(div,'PS.0','PS.2').metrics.avg,-5,1e-8)
assert(sim([],'PS.0','PS.1').error)
assert.throws(()=>sim([wire('PS.2','PS.0')]))
console.log('ALL PASS')
import {metrics,processSignal,newScope} from './devices/scope.js'
const gen=freq=>({freq,shape:'sine',peak:5,offset:0,duty:50,phase:0,on:true,effect:'WAVE'})
const scopeWires=connect([src,'CH1.IN'],[ret,'CH1.GND'],['GEN2.IN','CH2.IN'],['GEN2.GND','CH2.GND'])
const bench=sim(scopeWires,'PS.2','PS.0',{generators:[gen(50),gen(100)]})
near('Independent meter',bench.metrics.avg,5,1e-6)
for(const [i,t] of bench.traces.entries()){
 const m=metrics(t.data,bench.dt)
 near('Scope freq '+i,m.freq,50*(i+1),.001)
 near('Scope Vpp',m.pp,10,.001)
 near('Scope RMS',m.rms,5/Math.sqrt(2),.001)
}
const channel=newScope().channels[0]
near('Probe X10',processSignal(bench.traces[0],{...channel,gain:10},bench.dt).m.pp,100,.001)
near('AC coupling',processSignal({data:[1,2,1,2]},{...channel,coupling:'AC'},.1).m.avg,0,.001)
assert.equal(sim([wire(src,'CH1.IN')],src,ret).traces[0].reason,'NO GND')
const cc=sim(connect(['PS.2',out],['PS.0',low]),out,low,{limit:.002})
assert(cc.cc);near('CC voltage',cc.actual,2,1e-6)
near('CC current',cc.amps,.002,.000001)
const trip=sim([wire('PS.2','PS.0')],'PS.2','PS.0',{limit:.01})
assert(trip.cc&&trip.actual===0)
console.log('INSTRUMENTS PASS')
const captured=sim([...bridge,wire('CH2.IN',out),wire('CH2.GND',low)],out,low)
near('Full wave trace frequency',metrics(captured.traces[1].data,captured.dt).freq,100,.1)
const halted=sim(scopeWires,'GEN1.IN','GEN1.GND',{generators:[{...gen(50),on:false},gen(100)]})
assert.equal(halted.traces[0].reason,'FLOAT')
assert.equal(halted.traces[1].reason,null)
near('GND coupling',processSignal(bench.traces[0],{...channel,coupling:'GND'},bench.dt).m.pp,0,1e-9)
near('Inverted DC',processSignal({data:[5,5]},{...channel,invert:true},0).m.avg,-5,1e-8)
assert.equal(sim([],'PS.2','PS.0',{power:false}).values,null)
console.log('CHANNEL TESTS PASS')
import {titles,lesson,verify,loads,caps} from './experiments/lessons.js'
for(const [key,val] of Object.entries({...loads,...caps})){
 const v=parts.find(p=>p.id===key).value
 assert.equal(parseFloat(v)*(v.includes('k')?1000:1),val)
}
for(let i=0;i<titles.length;i++){
 const l=lesson(i)
 for(const e of l.edges)for(const p of [e.a,e.b])assert(nodes.some(n=>n.id===p),p)
 assert(verify(l,l.edges).ok)
 assert(!verify(l,l.edges.slice(1)).ok)
 assert(!verify(l,[...l.edges,wire(l.out,l.ground)]).ok)
 const r=sim(l.edges,l.out,l.ground,l.config)
 console.log(i,r.metrics.hi,r.metrics.lo,r.metrics.avg,r.amps)
 assert(!r.error&&r.traces.every(t=>t.data))
}
import {reference} from './experiments/reference.js'
for(let i=0;i<titles.length;i++){
 const ref=reference(parts,lesson(i))
 assert(ref.table.every(row=>Number.isFinite(row[2])),titles[i])
}
console.log('9 reference tables passed')
const ledW=connect(['PS.2',out],[low,'LED1.A'],['LED1.K','PS.0'])
const lit=sim(ledW,'LED1.A','LED1.K')
near('LED mA',lit.leds.LED1*1000,3.17,.02)
assert(sim(ledW,'LED1.A','LED1.K',{burnt:['LED1']}).amps<1e-6)
assert(sim(connect(['PS.2','LED1.A'],['PS.0','LED1.K']),'LED1.A','LED1.K').leds.LED1>.03)
// Stage 9: 1 kΩ and 100 µF, tau = 100 ms.
{
 const c9=parts.find(p=>p.type==='C'&&parseFloat(p.value)===100)
 const [hi,lo]=c9.pins
 const w9=(a,b)=>({a,b})
 const rc=[w9('PS.2','R37.1'),w9('R37.2',hi),w9(lo,'PS.0')]
 const o={liveRC:true,delta:.001,limit:1,observe:[hi,lo]}
 for(let j=0;j<100;j++)o.charge=simulate(parts,rc,o).charge
 assert(Math.abs(o.charge[c9.id]-5*(1-Math.exp(-1)))<.011)
 const initial=o.charge[c9.id]
 const off=[w9('R37.1',lo),w9('R37.2',hi)]
 for(let j=0;j<100;j++)o.charge=simulate(parts,off,o).charge
 assert(Math.abs(o.charge[c9.id]-initial/Math.E)<.01)
 const direct=[w9('PS.2',hi),w9('PS.0',lo)]
 const cc9=simulate(parts,direct,{...o,charge:{},limit:.01})
 assert(cc9.cc&&Math.abs(cc9.actual-.1)<.001)
 const load9=[w9('R1.1','PS.2'),w9('R1.2','PS.0')]
 assert.equal(simulate(parts,load9,{dc:10}).overloads[0].id,'R1')
 assert(Math.abs(simulate(parts,load9,{dc:10,burnt:['R1']}).amps)<1e-8)
 const limited9=simulate(parts,load9,{dc:10,limit:.02})
 assert(limited9.cc&&Math.abs(limited9.actual-2)<1e-6)
 console.log('RC, CC, resistor overload and open circuit passed')
}
