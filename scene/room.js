import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export const scene=new T.Scene(), targets=[], obstacles=[]
// Seeded grain remains stable across sessions and needs no network assets.
function worktop(){
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d'),pixels=g.createImageData(1024,512)
 let seed=708
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
 for(let y=0;y<512;y++){
  let grain=0
  for(let x=0;x<1024;x++){
   const row=y+2*Math.sin(.009*x+y*.05)+.9*Math.sin(.027*x+.16*y)
   grain=.96*grain+noise()*2
   const light=grain+4*Math.sin(row*.72)+2*Math.sin(row*2)+noise()*6+4*Math.sin(row*.12)
   const i=4*(y*1024+x)
   pixels.data[i]=205+light;pixels.data[i+1]=175+light;pixels.data[i+2]=132+light;pixels.data[i+3]=255
  }
 }
 g.putImageData(pixels,0,0)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshStandardMaterial({map:tex,roughness:.53})
}
const mats=new Map(),batches=new Map()
function mesh(geo,x,y,z,col,rx=0){
 let m=col
 if(typeof col==='string'){
  if(!mats.has(col))mats.set(col,new T.MeshStandardMaterial({color:col,roughness:['#687c84','#727e82','#a0a7a6'].includes(col)?.31:.62,metalness:['#687c84','#727e82','#a0a7a6'].includes(col)?.36:0}))
  m=mats.get(col)
 }
 if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
 geo.rotateX(rx);geo.translate(x,y,z)
 if(!batches.has(m))batches.set(m,[])
 batches.get(m).push(geo)
}
export function finish(){
 for(const [m,list] of batches){
  const geo=mergeGeometries(list)
  let surface=m
  // Small sockets have fixed lighting. Bake the key, fill and sky at their vertices.
  if(list.length>90&&m.isMeshStandardMaterial){
   const normals=geo.attributes.normal,colors=new Float32Array(3*normals.count)
   const key=new T.Vector3(-5,6,2).normalize(),fill=new T.Vector3(3,2,-2).normalize(),n=new T.Vector3()
   for(let i=0;i<normals.count;i++){
    n.fromBufferAttribute(normals,i)
    const v=.35+.09*n.y+.51*Math.max(0,n.dot(key))+.22*Math.max(0,n.dot(fill))
    colors.fill(v,i*3,i*3+3)
   }
   geo.setAttribute('color',new T.BufferAttribute(colors,3))
   surface=new T.MeshBasicMaterial({vertexColors:true,color:m.color})
  }
  const o=new T.Mesh(geo,surface)
  o.receiveShadow=!m.isMeshBasicMaterial; o.castShadow=o.receiveShadow && !m.userData.ceiling
  o.updateMatrix();o.matrixAutoUpdate=false
  scene.add(o)
 }
 batches.clear()
}
export function box(x,y,z,w,h,d,c,r=0){mesh(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),x,y,z,c)}
export function cyl(x,y,z,r,h,c,front=false){mesh(new T.CylinderGeometry(r,r,h,r<.02?10:24),x,y,z,c,front?Math.PI/2:0)}
export function art(x,y,z,w,h,draw,flat=false,res=1024){
 let a=document.createElement('canvas');a.width=res;a.height=Math.round(res*h/w)
 const g=a.getContext('2d');draw(g,a.width,a.height)
 let map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 mesh(new T.PlaneGeometry(w,h),x,y,z,new T.MeshBasicMaterial({map}),flat?-Math.PI/2:0)
 return map
}
export function label(x,y,z,w,h,bg,fg,str){
 art(x,y,z,w,h,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='bold '+H*.67+'px Arial';g.fillText(str,W/2,H*.53,W*.94)},false,512)
}
export function target(name,x,y,z,w,h,d,eye){
 targets.push({name,center:new T.Vector3(x,y,z),bounds:new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d)),eye:new T.Vector3(...eye)})
}
export function block(x,z,w,d){obstacles.push([x-w/2-.21,x+w/2+.21,z-d/2-.21,z+d/2+.21])}
export function room(){
 scene.background=new T.Color('#cce3ea')
 scene.add(new T.HemisphereLight(0xf3faff,0xc9bcac,1.48))
 const sun=new T.DirectionalLight(0xfff2d9,1.42);sun.position.set(-5,6,2);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:17})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.002;sun.shadow.bias=-.0002;scene.add(sun)
 const fill=new T.DirectionalLight(0xd2eaff,.64);fill.position.set(3,2,-2);scene.add(fill)
 const dark='#203642',teal='#126669',white='#dee5df',steel='#687c84'
 box(0,-.06,0,9,.12,8,'#bcc3bf')
 for(let i=-5;i<=5;i++){box(i*.8,.0001,0,.005,.001,8,'#849395');box(0,.0001,i*.8,9,.001,.005,'#849395')}
 for(let i of [-1,1]){
  box(0,1.9,4*i,9,3.8,.1,white);box(4.5*i,1.9,0,.1,3.8,8,white)
  box(0,.5,3.94*i,9,1,.04,teal);box(4.44*i,.5,0,.04,1,8,teal)
  box(0,.075,3.90*i,9,.15,.06,dark);box(4.4*i,.075,0,.06,.15,8,dark)
 }
 const ceiling=new T.MeshStandardMaterial({color:'#ebeeef'});ceiling.userData.ceiling=true;box(0,3.8,0,9,.1,8,ceiling)
 const light=new T.MeshBasicMaterial({color:0xf9ffff})
 for(let x of [-2,0,2])for(let z of [-2,1.5]){box(x,3.69,z,1.45,.09,.38,steel);box(x,3.63,z,1.4,.03,.33,light)}
 for(let z of [-2.6,-.85,.9,2.65]){
  box(-4.39,2.25,z,.07,2.2,1.72,dark);box(-4.34,2.25,z,.04,2.09,1.63,light)
  for(let i=0;i<6;i++)box(-4.29,3.24-i*.1,z,.12,.035,1.7,'#bed3d9')
  box(-4.26,1.16,z,.25,.08,1.74,white)
 }
 for(let x of [-3.55,-2.35,2.35,3.55]){
  block(x,-3.49,1.18,.76)
  box(x,.47,-3.49,1.18,.94,.76,steel)
  box(x,.96,-3.49,1.2,.06,.82,'#cab99c')
  for(let j=0;j<4;j++){box(x,.18+j*.21,-3.09,1.13,.195,.04,white);box(x,.23+j*.21,-3.05,.29,.025,.05,dark)}
  box(x,2.31,-3.65,1.18,1.16,.58,dark)
  for(let i of [-1,1]){box(x+i*.29,2.31,-3.345,.56,1.11,.04,'#b8cdd0');box(x+i*.07,2.17,-3.29,.027,.24,.055,steel)}
  for(let i=0;i<4;i++){box(x-.39+i*.26,1.09,-3.48,.23,.19,.4,i%2?teal:'#bf7635');box(x-.39+i*.26,1.09,-3.27,.15,.05,.01,white)}
 }
 box(0,2.03,-3.86,3.23,1.68,.09,steel)
 art(0,2.03,-3.805,3.17,1.62,(g,w,h)=>{
  g.fillStyle='#123743';g.fillRect(0,0,w,h);g.fillStyle='#78e4d2';g.font='bold 32px monospace';g.fillText('ELECTRONICS   /   LAB 01',55,75)
  g.fillStyle='white';g.font='bold 58px Arial';g.fillText('مختبر الإلكترونيات',525,163)
  g.strokeStyle='#39616b';g.lineWidth=1
  for(let i=0;i<25;i++){g.beginPath();g.moveTo(55+i*38,195);g.lineTo(55+i*38,450);g.stroke()}
  
  for(let k of [0,1]){g.beginPath();g.strokeStyle=k?'#ffbd67':'#74ebdb';g.lineWidth=5;for(let i=0;i<914;i++)g.lineTo(55+i,325-(k?52:108)*Math.sin(i*.021+k));g.stroke()}
 })
 for(let z of [-2,0,2]){box(4.34,1.26,z,.17,2.52,1.8,steel);box(4.23,1.26,z,.06,2.42,1.7,'#4b7580');box(4.17,1.28,z+.6,.09,.4,.04,dark)}
 for(let x of [-2.15,2.15]){
  box(x,.83,3.42,2.9,.08,.9,'#b3a58f');block(x,3.42,2.9,.9)
  for(let i of [-1,1]){box(x+i*1.3,.41,3.42,.1,.82,.81,steel);box(x+i*.64,1.18,3.56,.84,.49,.08,dark);box(x+i*.64,1,3.59,.12,.28,.11,dark)}
  cyl(x,.52,2.51,.3,.1,teal);cyl(x,.25,2.51,.05,.5,steel);cyl(x,.04,2.51,.28,.08,dark);block(x,2.51,.54,.54)
 }
 block(0,0,3.52,1.84)
 box(0,.82,0,3.52,.08,1.84,worktop(),.018);box(0,.759,0,3.46,.05,1.79,dark)
 for(let x of [-1.58,1.58])for(let z of [-.73,.73])box(x,.38,z,.095,.76,.095,steel)
 box(0,.889,.244,2.64,.055,1.17,'#b7ab8d',.015)
 for(const x of [-1.303,1.303])for(const z of [-.323,.81]){
  cyl(x,.918,z,.011,.004,steel);box(x,.9202,z,.014,.001,.002,dark)
 }
 box(0,.92,.244,2.58,.008,1.12,'#f5f5ec')

 target('لوحة التدريب',0,.92,.244,2.64,.06,1.17,[0,2.66,.51])
}



