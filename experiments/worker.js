import {reference} from './reference.js'
self.onmessage=({data:{id,l,parts}})=>{
 try{self.postMessage({id,...reference(parts,l)})}
 catch(e){self.postMessage({id,error:e.message})}
}
