import 'dotenv/config';
import {readFileSync} from 'node:fs';
async function main() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('Missing configuration');
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(45000),
    body:JSON.stringify({model:'gemini-3.8-flash',store:false,input:[
      {type:'text',text:'Describe brevemente el tipo y color de esta prenda.'},
      {type:'image',mime_type:'image/png',data:readFileSync('scripts/vision-test.png').toString('base64')},
    ]}),
  });
  const data = await res.json() as any;
  console.log(JSON.stringify({status:res.status,result:res.ok
    ? {status:data.status,output_text:data.output_text,outputs:data.outputs,steps:data.steps}
    : String(data.error?.message??data.message??'').replaceAll(key,'[REDACTED]').replace(/AIza[A-Za-z0-9_-]+/g,'[REDACTED]').slice(0,700)}));
}
main().catch(()=>{console.log('Interactions request failed: timeout or connection error.');process.exitCode=1;});
