import {led} from './led.js'
import {box,cyl,label,art,target} from '../scene/room.js'
const shell='#deded6',rim='#a0a7a6',ink='#1d2b34',blue='#1177aa',red='#d23028',green='#24be7a'
export const screens=[]
export let panel
export function updateSupply(volts,amps,cc=false,on=true){
 if(!panel)return
 const a=panel.image,g=a.getContext('2d')
 g.fillStyle='#210f18';g.fillRect(0,0,a.width,a.height)
 g.fillStyle='#ff4444';g.textAlign='center';g.textBaseline='middle';g.font='bold 164px monospace'
 if(amps==null)g.fillText('ERR',510,160)
 else{
 const current=amps.toFixed(3).replace(/^-0.000$/,'0.000'),voltage=volts.toFixed(2)
 led(g,current,230-current.replace('.','').length*41,110)
 led(g,voltage,735-voltage.replace('.','').length*41,110)
 }
 g.font='bold 44px monospace';g.fillStyle=cc?'#ffab32':'#75ffb1'
 g.fillText(on?(cc?'C.C':'C.V'):'OFF',510,45)
 g.font='bold 38px monospace';g.fillStyle='#eee1d8';g.fillText('CURRENT   A',233,283);g.fillText('VOLTAGE   V',732,283)
 if(!on){g.fillStyle='#1e1316';g.fillRect(0,0,a.width,a.height)}
 panel.needsUpdate=true
}
export function instruments(){
 for(const [i,x,w,h,name] of [[0,-.99,.94,.55,'راسم الإشارة  •  UTD2102CEX'],[1,0,.86,.39,'مولّد الإشارة  •  FY6900'],[2,.91,.50,.65,'مجهّز القدرة  •  RXN-605D']]){
 const z=-.375,b=.89
 const X=v=>x+v-w/2,Y=v=>b+v
 box(x,b+h/2,z-.226,w,h,.45,shell,.022)
 box(x,b+h/2,z-.012,w-.018,h-.018,.028,rim,.012)
 box(x,b+h/2,z+.002,w-.035,h-.037,.022,shell,.01)
 for(let j of [-1,1])box(x+j*w*.34,.878,z-.21,.067,.036,.32,ink)
 for(let j=0;j<14;j++)box(X(.08+j*(w-.16)/14),b+h+.001,z-.28,.009,.002,.13,rim)
 for(const a of [.029,w-.029])for(const v of [.029,h-.029]){
  cyl(X(a),Y(v),z+.015,.007,.004,'#687c84',true)
  box(X(a),Y(v),z+.0175,.009,.0016,.001,ink)
 }
 for(let j=0;j<9;j++)for(const t of [-1,1])box(x+t*(w/2+.0004),b+h*.64,z-.12-.028*j,.0015,h*.34,.012,'#485960')
 // Each front panel is laid out in local metres, measured from its lower left.
 function text(a,v,l,H,str,bg='#dcded9',fg=ink){label(X(a),Y(v),z+.015,l,H,bg,fg,str)}
 function dial(a,v,r,c=shell){
 for(let k=-5;k<=5;k++){
  const t=k*.45,R=r*1.28
  cyl(X(a+R*Math.sin(t)),Y(v+R*Math.cos(t)),z+.014,k%5?.00125:.002,.002,ink,true)
 }
 cyl(X(a),Y(v),z+.029,r*1.16,.03,rim,true)
 cyl(X(a),Y(v),z+.06,r,.058,c,true)
 cyl(X(a),Y(v),z+.089,r*.83,.002,'#c5c9c3',true)
 box(X(a),Y(v+r*.68),z+.091,r*.13,r*.52,.002,ink)
 }
 function port(a,v,c){
 cyl(X(a),Y(v),z+.018,.039,.01,ink,true);
 cyl(X(a),Y(v),z+.03,.036,.033,rim,true);cyl(X(a),Y(v),z+.049,.029,.036,c,true);cyl(X(a),Y(v),z+.067,.019,.003,'#687c84',true);cyl(X(a),Y(v),z+.069,.014,.002,'#0a1319',true)
 }
 function button(a,v,str,c='#c2cacb',l=.061){
 box(X(a),Y(v),z+.026,l,.036,.025,c,.005);label(X(a),Y(v),z+.039,l*.93,.026,c,ink,str)
 }
 function screen(a,v,l,H,scope){
 box(X(a),Y(v),z+.021,l+.024,H+.026,.017,ink,.007)
 screens[i]=art(X(a),Y(v),z+.031,l,H,(g,W,H)=>{g.fillStyle='#07142d';g.fillRect(0,0,W,H)})

 }
 if(!i){
 text(.095,.497,.116,.044,'UNI-T','#b52632','white');text(.333,.497,.344,.034,'UTD2102CEX     100MHz   1GS/s')
 screen(.273,.266,.454,.33,true)
 for(let n=0;n<5;n++)button(.555,.405-.071*n,'F'+(n+1),'#8795a3',.045)
 ;['MEAS','ACQ','AUTO','CURSOR','DISP','RUN'].forEach((s,k)=>button(.65+.095*(k%3),.475-.05*Math.floor(k/3),s,k===2?green:'#c0c5bf',.077))
 for(let k=0;k<3;k++){let a=.647+.099*k;text(a,.377,.09,.019,['VERTICAL','HORIZ','TRIG'][k]);dial(a,.319,.027);if(k<2)dial(a,.21,.037);else button(a,.21,'EDGE');port(a,.077,k===0?ink:rim);text(a,.129,.069,.019,['CH1','CH2','EXT'][k])}
 }else if(i===1){
 text(.18,.335,.273,.036,'FeelElec   FY6900');text(.36,.335,.084,.033,'2 CH','#e7c133');text(.225,.044,.276,.023,'DDS    WAVEFORM GENERATOR')
 screen(.235,.184,.323,.21,false)
 ;['WAVE','MOD','SWEEP','COUNT','VCO','SYSTEM','CH1','OK','CH2'].forEach((s,k)=>button(.462+(k%3)*.082,.309-Math.floor(k/3)*.062,s,k===6||k===8?'#87d78c':'#c0cacc',.073))
 text(.465,.138,.078,.018,'CH1');text(.6,.138,.078,.018,'GND');text(.75,.138,.078,.018,'CH2');dial(.752,.256,.066);port(.47,.083,red);port(.6,.083,ink);port(.75,.083,rim)
 }else{
 text(.25,.591,.421,.045,'ZHAOXIN    DC POWER    RXN-605D',blue,'white')
 panel=art(X(.25),Y(.474),z+.015,.426,.137,()=>{});updateSupply(5,0)
 text(.25,.38,.427,.035,'CURRENT   A                   VOLTAGE   V',ink,'white')
 for(let k=0;k<4;k++){dial(.085+.11*k,.265,.037);text(.085+.11*k,.203,.081,.024,k%2?'COARSE':'FINE')}
 text(.25,.164,.443,.027,'C.C             CURRENT      /      VOLTAGE           C.V',blue,'white')
 button(.106,.085,'POWER','#b1bab9',.126);[ink,green,red].forEach((c,k)=>port(.223+.091*k,.088,c))
 text(.316,.036,.24,.021,'−           GND           +')
 }
 target(name,x,b+h/2,z-.015,w,h,.135,[x,b+h*.66,z+Math.max(w*.83+.08,h*1.48)])
 }
}

