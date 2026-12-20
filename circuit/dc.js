// Ideal isolated laboratory supply. PS.1 (chassis) floats until wired.
// Fixed source potentials eliminate the two source rows from the nodal system.
function linear(A){
 const n=A.length
 for(let k=0;k<n;k++){
  let p=k
  for(let j=k+1;j<n;j++)if(Math.abs(A[j][k])>Math.abs(A[p][k]))p=j
  ;[A[p],A[k]]=[A[k],A[p]]
  const d=A[k][k]
  if(Math.abs(d)<1e-19)throw Error('singular')
  for(let j=k;j<=n;j++)A[k][j]/=d
  for(let i=0;i<n;i++)if(i!==k){
   const f=A[i][k]
   for(let j=k;j<=n;j++)A[i][j]-=f*A[k][j]
  }
 }
 return A.map(row=>row[n])
}
export function dc(parts,wires,supply){
 const parent=new Map()
 const find=x=>{if(!parent.has(x))return x;const r=find(parent.get(x));parent.set(x,r);return r}
 for(const {a,b} of wires){const x=find(a),y=find(b);if(x!==y)parent.set(x,y)}
 const pos=find('PS.2'),neg=find('PS.0')
 const fail=error=>({error,measure:()=>null})
 if(pos===neg&&supply>0)return fail('قصر بين طرفي المجهّز')
 const edges=[],other=[]
 for(const p of parts){
  const [a,b]=p.pins.map(find)
  if(p.type==='R'){
   const R=parseFloat(p.value)*(p.value.includes('M')?1e6:p.value.includes('k')?1000:1)
   edges.push({a,b,conduct:v=>[v/R,1/R]})
  }else if(p.type==='D'&&['Ge','Si'].includes(p.value)){
   // Shockley approximation calibrated at 5 mA, with a small parallel conductance.
   const ge=p.value==='Ge',vt=ge?.034:.047,Is=.005/Math.expm1((ge?.3:.7)/vt)
   edges.push({a,b,conduct:v=>{
    const e=Math.exp(Math.min(40,v/vt))
    return [Is*(e-1)+1e-12*v,Is*e/vt+1e-12]
   }})
  }else other.push(p.pins.map(find))
 }
 const live=new Set([pos,neg])
 for(const n of live)for(const {a,b} of edges){
  if(a===n)live.add(b)
  if(b===n)live.add(a)
 }
 if(other.some(list=>list.filter(n=>live.has(n)).length>1)||wires.some(w=>[w.a,w.b].some(x=>/^(GEN|CH)/.test(x)&&live.has(find(x)))))return fail('قطعة غير مدعومة في دائرة DC')
 const vars=[...live].filter(x=>x!==pos&&x!==neg),N=vars.length
 const V=new Map([...live].map(x=>[x,0]))
 V.set(pos,supply)
 const active=edges.filter(e=>live.has(e.a)&&e.a!==e.b)
 let done=!N
 for(let iter=0;iter<350&&!done;iter++){
  const A=vars.map(()=>new Float64Array(N+1))
  for(const {a,b,conduct} of active){
   const [I,g]=conduct(V.get(a)-V.get(b)),i=vars.indexOf(a),j=vars.indexOf(b)
   if(i>=0){A[i][i]+=g;A[i][N]-=I;if(j>=0)A[i][j]-=g}
   if(j>=0){A[j][j]+=g;A[j][N]+=I;if(i>=0)A[j][i]-=g}
  }
  let delta
  try{delta=linear(A)}catch{return fail('تعذّر حل الدائرة')}
  const max=Math.max(...delta.map(Math.abs)),step=Math.min(1,.12/Math.max(1e-12,max))
  vars.forEach((x,i)=>V.set(x,V.get(x)+delta[i]*step))
  done=max<1e-8
 }
 if(!done)return fail('لم يتقارب الحل')
 let amps=0
 for(const {a,b,conduct} of active){
  const [I]=conduct(V.get(a)-V.get(b))
  if(a===pos)amps+=I
  if(b===pos)amps-=I
 }
 if(amps>5.00001)return fail('تجاوز نطاق النموذج 5 A')
 return {amps,measure(a,b){
  if(!a||!b)return undefined
  const x=find(a),y=find(b)
  if(x===y)return 0
  if(!V.has(x)||!V.has(y))return null
  return V.get(x)-V.get(y)
 }}
}
