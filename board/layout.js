import * as T from 'three'
import {art,cyl,box} from '../scene/room.js'
export const nodes=[],parts=[]
const red='#bc2b21',black='#202832',steel='#727e82'
export function buildBoard(){
 // Coordinates are metres. Each independent terminal keeps a stable netlist key.
 art(0,.925,.244,2.55,1.10,(g,W,H)=>{
 const scale=W/2.55
 g.scale(scale,scale);g.translate(1.275,.306);g.fillStyle='#f3f4ee';g.fillRect(-1.275,-.306,2.55,1.10)
 const ink='#182f42',teal='#11696d'
 function line(x,z,X,Z,c=ink,w=.002){g.lineWidth=w;g.strokeStyle=c;g.beginPath();g.moveTo(x,z);g.lineTo(X,Z);g.stroke()}
 function rect(x,z,w,h,c){g.fillStyle=c;g.fillRect(x-w/2,z-h/2,w,h)}
 function text(s,x,z,h=.019,c=ink){g.save();g.translate(x,z);g.scale(.001,.001);g.font='bold '+Math.max(16,h*1000)+'px Arial';g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(s,0,0);g.restore()}
 function part(type,name,value,x,z,w=.2,h=.078){
  const id=type+(parts.filter(p=>p.type===type).length+1)
  const obj={id,type,name,value,x,z,w,h,pins:[]};parts.push(obj);return obj
 }
 function pin(p,k,x,z,hot=false,small=false){
  const r=small?.011:.016,top=small?.936:.961
  const id=p.id+'.'+k
  p.pins.push(id)
  nodes.push({id,label:p.id+' · '+p.name+' '+p.value+'  /  '+k,pos:new T.Vector3(x,top,z),hot})
  g.save();g.translate(x+.004,z+.004);g.scale(1.12,.92)
  const shade=g.createRadialGradient(0,0,r*.62,0,0,r*1.94)
  shade.addColorStop(0,'#14242c66');shade.addColorStop(1,'#14242c00')
  g.fillStyle=shade;g.fillRect(-2*r,-2*r,4*r,4*r);g.restore()
  cyl(x,.928,z,r+.003,.005,steel)
  cyl(x,(top+.928)/2,z,r,top-.928,hot?red:black)
  cyl(x,top,z,r*.68,.0015,small?steel:(hot?'#871a16':'#424853'))
  cyl(x,top+.001,z,r*.49,.001,'#080f15')
 }
 for(const [x,w,title] of [[-.936,.66,'01   /   C     •     L'],[0,1.18,'02   /   ELECTRONIC TRAINER      +      SEMICONDUCTORS'],[.936,.66,'03   /   RESISTORS']]){
  rect(x,-.277,w,.05,x<0?'#295886':x>0?'#903e34':teal);text(title,x,-.276,.023,'white')
 }
 for(const x of [-.599,.599])line(x,-.25,x,.787,'#9ab5b3')
 function pair(type,name,v,x,z,small=false){
  const p=part(type,name,v,x,z),d=small?.066:.073
  line(x-d,z,x+d,z)
  pin(p,['D','LED'].includes(type)?'A':type==='C'?'＋':'1',x-d,z,true,small)
  pin(p,['D','LED'].includes(type)?'K':type==='C'?'−':'2',x+d,z,false,small)
  rect(x,z,.082,.028,'#f3f4ee')
  if(type==='R'){
   for(let n=0;n<8;n++)line(x-.04+n*.01,z+(n?(-1)**n*.011:0),x-.03+n*.01,z+(n<7?(-1)**(n+1)*.011:0),'#8b3631')
  }else if(type==='C'){
   for(let i of [-1,1]){line(x+i*.04,z,x+i*.007,z);line(x+i*.007,z-.015,x+i*.007,z+.015)}
   text('+',x-.024,z-.012)
  }else if(type==='L'){
   g.beginPath();for(let i=0;i<4;i++)g.arc(x-.03+i*.02,z,.01,Math.PI,2*Math.PI);g.stroke()
  }else if(type==='D'){
   line(x-.041,z,x+.041,z);g.fillStyle=ink;g.beginPath();g.moveTo(x-.017,z-.016);g.lineTo(x+.014,z);g.lineTo(x-.017,z+.016);g.fill();line(x+.015,z-.017,x+.015,z+.017,ink,.004)
   text('A',x-.04,z-.013,.012);text('K',x+.04,z-.013,.012)
  }else if(type==='LED'){
   line(x-.041,z,x+.041,z);cyl(x,.934,z,.012,.017,steel);cyl(x,.948,z,.01,.014,v)
  }else if(type==='SW'){cyl(x,.938,z,.029,.02,black);cyl(x,.954,z,.02,.016,'#168651')}
  else if(type==='M'){box(x,.95,z,.055,.045,.065,steel,.005);box(x,.95,z+.038,.008,.008,.022,black)}
  text(type==='LED'?p.id:type==='SW'?'PUSH':type==='M'?'DC MOTOR':v,x,z+.025,.016)
 }
 const C=['0.033','0.1','0.22','0.33','0.47','1','2.2','4.7','10','22','47','100'],L=['0.47','1','4.7','10']
 const R=['100','150','220','330','470','560','680','820','1k','1.5k','2.2k','3.3k','4.7k','5.6k','6.8k','8.2k','10k','15k','22k','33k','47k','56k','68k','82k','100k','120k','150k','180k','220k','270k','330k','390k','470k','560k','680k','1M']
 for(let j=0;j<12;j++){
  if(j%2)for(const side of [-1,1])rect(side*.935,-.2+j*.085,.65,.08,'#e2ecec')
  const z=-.205+j*.085
  for(let i=0;i<3;i++){
   const x=.715+i*.22
   pair('R','مقاومة',R[i*12+j]+'Ω',x,z)
   if(i===0)pair('L','محاثة',L[j%4]+' mH',-x,z)
   else pair('C','متسعة',C[j]+' µF',-x,z)
  }
 }
 // Spare fixed resistor beside the diodes. Preserve the existing R1–R36 pin IDs.
 rect(-.305,.064,.279,.071,'#af7213')
 rect(-.305,.064,.272,.063,'#fff2b9')
 pair('R','مقاومة','1kΩ',-.305,.055)
 text('R37',-.414,.061,.016)
 text('1 kΩ',-.196,.061,.018)
 for(let i=0;i<2;i++){
  const x=-.45+i*.29
  for(let j=0;j<3;j++)pair('D','دايود',['Si','Ge','Zener'][j],x,-.195+j*.094)
  pair('M','محرك','DC',x,.137);pair('SW','زر ضغط','',x,.238)
  const X=.127+i*.303,p=part('T','محوّل','CT',X,-.162,.26,.15)
  for(let k of [-1,1]){
   line(X+k*.006,-.212,X+k*.006,-.112)
   for(let j=0;j<4;j++){g.beginPath();g.arc(X+k*.029,-.203+j*.027,.0135,k>0?Math.PI/2:-Math.PI/2,k>0?Math.PI*1.5:Math.PI/2);g.stroke()}
   for(let j of [-1,1]){line(X+k*.03,-.162+j*.054,X+k*.089,-.162+j*.054);pin(p,(k<0?'P':'S')+(j<0?1:2),X+k*.089,-.162+j*.054,j<0)}
  }
  pin(p,'CT',X+.089,-.162,false,true);line(X+.03,-.162,X+.089,-.162);text('CT',X+.058,-.177,.013)
  const B=part('BR','قنطرة تقويم','Bridge',X,.011,.26,.154)
  for(let k of [-1,1])for(let j of [-1,1])line(X+k*.087,.011,X,.011+j*.055)
  for(let [k,dx,dz] of [['AC1',0,-.055],['AC2',0,.055],['+',.087,0],['−',-.087,0]]){pin(B,k,X+dx,.011+dz,k==='+');text(k.startsWith('AC')?'~':k,X+dx*.58,.011+dz*.52,.02)}
  text('BR',X,.011)
 }
 for(let i=0;i<3;i++){
  let x=.076+i*.203,z=.18,n=['BC107','MOSFET','JFET'][i],p=part('Q','ترانزستور',n,x,z,.19,.15)
  text(n,x,z,.019)
  ;[[-.063,.04],[0,-.046],[.063,.04]].forEach(([dx,dz],j)=>{pin(p,(i?'GDS':'BCE')[j],x+dx,z+dz,j===1);text((i?'GDS':'BCE')[j],x+dx*.55,z+dz*.7,.014)})
 }
 for(let i=0;i<4;i++){
  const x=-.444+i*.296,z=.392,n=i<2?'LM741':'IC555',p=part('U','دائرة متكاملة',n,x,z,.28,.21)
  const names=i<2?['NULL','IN−','IN+','V−','NULL','OUT','V+','NC']:['GND','TRIG','OUT','RESET','CTRL','THR','DIS','VCC']
  rect(x,z,.176,.204,ink);rect(x,z,.17,.198,'#fafaf4');text(n,x,z,.017)
  for(let j=0;j<8;j++){
   const k=j<4?-1:1,Z=z+((j<4?j:7-j)-1.5)*.05
   line(x+k*.084,Z,x+k*.118,Z);pin(p,(j+1)+' '+names[j],x+k*.118,Z,false,true)
   text(j+1,x+k*.068,Z,.016);text(names[j],x+k*.042,Z,.011)
  }
 }
 for(let i=0;i<5;i++)pair('LED','مصباح',['#d53431','#f6ae25','#188766','#237cb7','#d53431'][i],-.46+i*.23,.545,true)
 for(let i=0;i<8;i++){
  const x=-.44+i%4*.294,z=.636+Math.floor(i/4)*.094,v=['1k','5k','10k','50k','100k','250k','500k','1M'][i]+'Ω'
  let p=part('RV','مقاومة متغيّرة',v,x,z,.274,.087)
  line(x-.098,z,x+.098,z);pin(p,'1',x-.098,z,false,true);pin(p,'2',x+.098,z,false,true);pin(p,'W',x+.052,z-.022,true,true)
  cyl(x,.945,z,.024,.04,steel);cyl(x,.968,z,.02,.007,'#237a58');box(x,.973,z-.011,.003,.002,.015,'#ffffff');text(v,x,z+.033,.017)
 }
 },true,4096)
}

