import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
const result=await build({build:{lib:{entry:'game/main.js',name:'Bench',formats:['iife']},write:false}})
const code=result[0].output[0].code
writeFileSync('Bench-DC.html',readFileSync('index.html','utf8').replace(/\.\/fonts\/([\w-]+\.ttf)/g,(_,f)=>'data:font/ttf;base64,'+readFileSync('fonts/'+f).toString('base64')).replace('<script type="module" src="/game/main.js"></script>',()=>'<script>'+code+'</script>'))
writeFileSync('Bench-DC.html',readFileSync('Bench-DC.html','utf8')+'<!--'+readFileSync('THREE-LICENSE.txt','utf8')+'\n'+readFileSync('fonts/OFL.txt','utf8')+'-->')

