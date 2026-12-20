// Each row groups terminals that must share an electrical node.
// Edge choices inside a node are interchangeable.
export const titles=['الانحياز الأمامي','الانحياز العكسي والزينر','تقويم نصف موجة','نصف موجة مع مرشّح','موجة كاملة بنقطة وسطية','قنطرة التقويم','قنطرة مع مرشّح','تقطيع الإشارة','تثبيت الإشارة']
export const loads={R37:1000,R10:330,R8:6800,R28:1500}
export const caps={C15:4.7,C17:10,C19:22,C23:100}
export function lesson(i,{R='R37',C='C19',D=i===1?'D3':'D1'}={}){
 const x=R+'.1',y=R+'.2',p=C+'.＋',q=C+'.−',a=D+'.A',k=D+'.K'
 const ac=i>=2,filtered=i===3||i===6,bridge=i===5||i===6,ct=i===4,clip=i===7,clamp=i===8
 const input=ac?'GEN1.IN':'PS.2',ret=ac?'GEN1.GND':'PS.0'
 const groups=!ac?[[input,x],[y,i?k:a],[ret,i?a:k]]:
 ct?[[input,'T1.P1'],[ret,'T1.P2'],['T1.S1',a],['T1.S2','D4.A'],[x,k,'D4.K'],[y,'T1.CT']]:
 bridge?[[input,'BR1.AC1'],[ret,'BR1.AC2'],[x,'BR1.+'],[y,'BR1.−']]:
 clip?[[input,x],[y,a],[ret,k]]:
 clamp?[[input,q],[x,p,k],[ret,y,a]]:[[input,a],[x,k],[ret,y]]
 const out=!ac||clip?y:x,ground=bridge||ct?y:ret
 const scope=[[input,'CH1.IN'],[ret,'CH1.GND'],[out,'CH2.IN'],[ground,'CH2.GND']]
 if(filtered)groups.push([x,p],[y,q])
 const edges=[...groups,...scope].flatMap(([a,...rest])=>rest.map(b=>({a,b,color:[ret,ground].includes(a)||b.endsWith('GND')?'#131d2d':'#dc2826'})))
 const vf=D==='D2'?.3:.7
 const instructions=[
 'ضع المقاومة قبل الأنود A، ووصل الكاثود K بالسالب. غيّر جهد المصدر وراقب منحنى التيار.',
 'صل K باتجاه الموجب عبر المقاومة. قارن تيار السيليكون العكسي بانهيار زينر عند نحو 5.1 V.',
 'مرّر الموجة عبر الأنود A وخذ الخرج من K على الحمل. قارن نصفي الدورة.',
 'أضف المتسعة على التوازي مع الحمل. غيّر السعة ثم قارن تموّج الخرج.',
 'اربط الملف الابتدائي بالمولّد. أوصل طرفي الثانوي بأنودَي الدايودين، واجمع الكاثودين. مرجع الخرج CT.',
 'المصدر فوق وتحت، والحمل بين الموجب يميناً والسالب يساراً. لاحظ تبدّل مسار التيار.',
 'صل المتسعة بين + و− للقنطرة. قارن التموج مع نصف الموجة لنفس الحمل والسعة.',
 'ضع المقاومة على التوالي والدايود على التوازي مع الخرج لقص القمم الموجبة.',
 'اربط المتسعة على التوالي، والأنود بالأرضي والكاثود بالخرج. راقب انتقال مستوى الموجة.'
 ][i]
 const formula=['I = (Vs − Vf) / R','IR = (Vs − VR) / R','Vdc ≈ Vm / π   •   fₒ = f','ΔVpp ≈ I / (f C)','Vdc ≈ 2 Vm / π   •   fₒ = 2f','Vp ≈ Vm − 2 Vf   •   fₒ = 2f','ΔVpp ≈ I / (2 f C)','Vmax ≈ Vf','Vmin ≈ −Vf'][i]
 const config={dc:i===1?9:5,freq:50,shape:'sine',peak:5,offset:0,duty:50,phase:0,ratio:2,limit:1,power:true}
 return {i,R,C,D,ac,ct,bridge,clip,clamp,filtered,groups,edges,out,ground,formula,instructions,config,vf,title:titles[i]}
}
export function verify(l,wires){
 const map=new Map()
 const root=x=>map.has(x)?root(map.get(x)):x
 for(const {a,b} of wires)if(root(a)!==root(b))map.set(root(a),root(b))
 const required=new Map()
 const group=x=>required.has(x)?group(required.get(x)):x
 for(const {a,b} of l.edges)if(group(a)!==group(b))required.set(group(a),group(b))
 const pins=new Set(l.edges.flatMap(e=>[e.a,e.b]))
 const wrong=wires.find(e=>!pins.has(e.a)||!pins.has(e.b)||group(e.a)!==group(e.b))
 const missing=l.edges.filter(e=>root(e.a)!==root(e.b))
 return {wrong,missing,ok:!wrong&&!missing.length}
}


