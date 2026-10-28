import 'dotenv/config';
import {readFileSync} from 'node:fs';

async function main() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('Missing configuration');
  const image = readFileSync('scripts/vision-test.png').toString('base64');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error('Invalid model');
  const cases = [
    {name:'text-only', body:{contents:[{parts:[{text:'Responde solamente OK.'}]}]}},
    {name:'image-without-schema', body:{contents:[{parts:[{text:'Describe brevemente el color y el tipo de prenda.'},{inlineData:{mimeType:'image/png',data:image}}]}]}},
  ];
  for (const test of cases) {
    const start = Date.now();
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify(test.body),signal:AbortSignal.timeout(25000),
    });
    const data = await res.json() as any;
    console.log(JSON.stringify({test:test.name,model,status:res.status,elapsedMs:Date.now()-start,
      result:res.ok ? data.candidates?.[0]?.content?.parts?.filter((p:any)=>!p.thought).map((p:any)=>p.text??'').join('').slice(0,600)
        : String(data.error?.message??'').replaceAll(key,'[REDACTED]').replace(/AIza[A-Za-z0-9_-]+/g,'[REDACTED]').slice(0,600)}));
  }
}
main().catch(()=>{console.log('Diagnostic failed: timeout or connection error.');process.exitCode=1;});
