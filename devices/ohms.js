 // Resistance between two probes using a 1 A test current in a passive resistor network.
export function resistance(parts,wires,a,b){
 if(!a||!b)return undefined
 const net=new Map()
 function root(x){if(!net.has(x))return x;const p=root(net.get(x));net.set(x,p);return p}
 for(const w of wires){let x=root(w.a),y=root(w.b);if(x!==y)net.set(x,y)}
 a=root(a);b=root(b)
 if(a===b)return 0
 const edges=parts.filter(p=>p.type==='R').map(p=>[...p.pins.map(root),parseFloat(p.value)*(p.value.includes('M')?1e6:p.value.includes('k')?1e3:1)])
 const reachable=new Set([a])
 for(const n of reachable)for(const [x,y] of edges){if(n===x)reachable.add(y);if(n===y)reachable.add(x)}
 const touches=x=>reachable.has(root(x))||root(x)===b
 if(wires.some(w=>[w.a,w.b].some(x=>/^(PS|GEN|CH)/.test(x)&&touches(x))))return null
 if(parts.some(p=>p.type!=='R'&&p.pins.filter(touches).length>=2))return null
 if(!reachable.has(b))return Infinity
 reachable.delete(b)
 const ids=[...reachable],n=ids.length,A=ids.map(()=>new Float64Array(n+1))
 A[0][n]=1
 for(const [x,y,r] of edges){
  const i=ids.indexOf(x),j=ids.indexOf(y)
  if(i>=0)A[i][i]+=1/r
  if(j>=0)A[j][j]+=1/r
  if(i>=0&&j>=0){A[i][j]-=1/r;A[j][i]-=1/r}
 }
 for(let i=0;i<n;i++){
  const d=A[i][i];if(d<1e-14)return Infinity
  for(let k=i;k<=n;k++)A[i][k]/=d
  for(let j=0;j<n;j++)if(i!==j){
   const f=A[j][i];for(let k=i;k<=n;k++)A[j][k]-=f*A[i][k]
  }
 }
 return A[0][n]
}
export function format(r,beep){
 if(r===undefined)return '– – –'
 if(r===null)return 'N/A'
 if(!Number.isFinite(r))return 'OL'
 if(r<.001)return '0.0 Ω'
 return r>=999999.99?(r/1e6).toFixed(3)+' MΩ':r>=999.9999?(r/1000).toFixed(3)+' kΩ':r.toFixed(1)+' Ω'
}
