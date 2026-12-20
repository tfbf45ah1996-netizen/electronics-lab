import {simulate} from '../circuit/mna.js'
import {lesson} from './lessons.js'
import {metrics} from '../devices/scope.js'
export function reference(parts,l){
 const calc=(ex,dc=ex.config.dc)=>simulate(parts,ex.edges,{...ex.config,dc,observe:[ex.out,ex.ground]})
 const result=calc(l),m=result.metrics
 const table=l.ac?[['Vpeak','V',m.hi],['Vdc','V',m.avg],['Vrms','V',m.rms],['f','Hz',metrics(result.traces[1].data,result.dt).freq]]:[[l.i?'VR':'Vf','V',m.avg],['I','mA',result.amps*1000]]
 if(l.filtered)table.push(['Vr(pp)','V',m.pp],['r','%',100*m.ac/Math.abs(m.avg)])
 if(l.clip||l.clamp)table.push(['Vmin','V',m.lo])
 const curve=[]
 if(!l.ac)for(let n=0;n<=80;n++){
  const r=calc(l,12*(n/80)**2)
  curve.push([r.metrics.avg,r.amps*1000])
 }
 const other=l.filtered?calc(lesson(l.i===3?6:3,l)).metrics.pp:null
 return {table,curve,other}
}
