import {simulate} from './mna.js'
self.onmessage=({data:{parts,wires,settings,id}})=>{
 try{self.postMessage({id,...simulate(parts,wires,settings)})}
 catch(e){self.postMessage({id,error:e.message,failed:true})}
}
