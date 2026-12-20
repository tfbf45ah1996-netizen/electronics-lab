import {loads,caps} from './lessons.js'
// Vector symbols are linked to physical components by stable board IDs.
export function schematic(l){
 const {i,R,C,D,ac,ct,bridge,clip,clamp,filtered}=l
 const pieces=[]
 const line=d=>pieces.push('<path d="'+d+'"/>')
 const txt=(x,y,t)=>pieces.push('<text x="'+x+'" y="'+y+'">'+t+'</text>')
 function part(id,draw){
  pieces.push('<g tabindex="0" role="button" data-part="'+id+'">');draw();pieces.push('</g>')
 }
 function diode(x,y,id,reverse=false){
  part(id,()=>{pieces.push('<g transform="translate('+x+' '+y+') scale('+(reverse?-1:1)+' 1)"><path d="M-25 0H-9M10 0H25M-9 -10V10L9 0Z M10 -11V11"/></g>');txt(x,y-16,id)})
 }
 function load(x,y,vertical=true){
  part(R,()=>{pieces.push('<g transform="translate('+x+' '+y+') rotate('+(vertical?90:0)+')"><path d="M-27 0h8l4 -7 6 14 6 -14 6 14 6 -14 6 14 4 -7h8"/></g>');txt(x+(vertical?21:0),y+(vertical?0:-16),R)})
 }
 function cap(x,y,vertical=true){
  part(C,()=>{pieces.push('<g transform="translate('+x+' '+y+') rotate('+(vertical?90:0)+')"><path d="M-23 0H-4M4 0H23M-4 -12V12M4 -12V12"/></g>');txt(x+(vertical?17:0),y-13,'+');txt(x+(vertical?21:0),y+(vertical?9:-16),C)})
 }
 const src=ac?'GEN1':'PS'
 part(src,()=>{line('M25 34V65M25 99V130');pieces.push('<circle cx="25" cy="82" r="17"/>');txt(25,87,ac?'∿':'±');txt(25,22,ac?'AC':'DC')})
 if(!ac||clip){
  line('M25 34H69M123 34H174M224 34H276V130H25')
  load(96,34,false);diode(199,34,D,i===1)
  // Measure across the diode, from the node after R to the return.
  txt(147,22,'Vout')
 }else{
  if(ct){
   line('M25 34H65V49M65 115V130H25M108 34H144M194 34H233V93H194M144 93H108M108 63H128V130H277')
   part('T1',()=>{line('M65 49q20 11 0 22q20 11 0 22q20 11 0 22M108 34q-18 7 0 15q-18 7 0 14q-18 7 0 15q-18 7 0 15M84 34V115M88 34V115');txt(90,22,'T1');txt(142,66,'CT')})
   diode(169,34,D);diode(169,93,'D4');line('M233 34H277')
  }else if(bridge){
   line('M25 34H129V54M25 130H83Q89 116 95 130H129V108M152 81H198V34H277M106 81H89V143H198V130H277')
   part('BR1',()=>{txt(129,24,'BR1');txt(143,52,'~');txt(143,116,'~');txt(163,73,'+');txt(98,73,'−')
    line('M106 81L129 54L152 81L129 108Z')
    pieces.push('<path class="flow up" d="M106 81L129 108M129 54L152 81"/><path class="flow down" d="M106 81L129 54M129 108L152 81"/>')
   })
  }else if(clamp){
   line('M25 34H76M122 34H277M25 130H277M182 34V57M182 107V130')
   cap(99,34,false)
   pieces.push('<g transform="translate(182 82) rotate(-90)">');diode(0,0,D);pieces.push('</g>')
  }else{
   line('M25 34H77M127 34H277M25 130H277')
   diode(102,34,D)
  }
  load(277,82);line('M277 34V55M277 109V130')
  if(filtered){line('M220 34V59M220 105V130');cap(220,82)}
  txt(270,21,'Vout')
 }
 txt(154,152,loads[R]+' Ω'+(filtered||clamp?'   •   '+caps[C]+' µF':''))
 return '<svg viewBox="0 0 322 162" class="schem" dir="ltr">'+pieces.join('')+'</svg>'
}
