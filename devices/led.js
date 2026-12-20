export function led(g,value,x,y){
 const masks=[63,6,91,79,102,109,125,7,127,111]
 g.save();g.translate(x,y);g.transform(1,0,-.08,1,0,0)
 g.shadowColor='#ff3025'
 for(const ch of value){
 if(ch==='.'){g.fillStyle='#ff5648';g.beginPath();g.arc(6,108,7,0,7);g.fill();g.translate(22,0);continue}
 const mask=ch==='-'?64:masks[+ch]||0
 ;[[4,0],[60,5,1],[60,61,1],[4,112],[0,61,1],[0,5,1],[4,56]].forEach(([x,y,v],i)=>{
 g.save();g.translate(x,y);if(v)g.rotate(Math.PI/2)
 const lit=mask&(1<<i)
 g.shadowBlur=lit?13:0;g.fillStyle=lit?'#ff5044':'#36171c'
 g.beginPath();for(const [u,w] of [[0,0],[6,-6],[45,-6],[51,0],[45,6],[6,6]])g.lineTo(u,w)
 g.fill();g.restore()
 })
 g.translate(83,0)
 }
 g.restore()
}
