import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { runStylist, stylistRequestSchema, StylistError, type Garment, type WardrobeReader } from '../src/modules/stylist/stylist.service.js';
import { prisma } from '../src/config/prisma.js';
import app from '../src/app.js';

const originalFetch = globalThis.fetch;
const originalKey = process.env.GEMINI_API_KEY;
const call = (name: string, args: unknown) => ({candidates: [{finishReason: 'STOP', content: {role: 'model', parts: [{functionCall: {name, args}, thoughtSignature: 'preserved-signature'}]}}]});
const ids = Array.from({length: 5}, () => randomUUID());
const items: Garment[] = ['TOP','BOTTOM','FOOTWEAR','FOOTWEAR','OUTERWEAR'].map((type, i) => ({id: ids[i], name: `Prenda ${i}`, color: 'Azul', category: {name: type, type}, seasons: [], styles: [], status: 'CLEAN', imageUrl: null}));
const reader: WardrobeReader = {search: async () => items, byIds: async ids => items.filter(i => ids.includes(i.id))};
const input = () => stylistRequestSchema.parse({message: 'Una presentación formal', date: '2026-11-02'});
const proposal = (clothingItemIds = ids.slice(0, 3)) => ({name: 'Presentación', explanation: 'Combinación sobria para tu ocasión.', clothingItemIds});
let checks = 0;
const check = (value: unknown) => {assert.ok(value); checks++;};
function provider(queue: unknown[], inspect?: (body: any, n: number) => void): typeof fetch {
  let n = 0;
  return (async (_url, init) => {inspect?.(JSON.parse(String(init?.body)), n++); const value = queue.shift(); assert.ok(value, 'Unexpected provider request'); return Response.json(value);}) as typeof fetch;
}
async function main() {
  process.env.GEMINI_API_KEY = 'synthetic-test-key';
  const result = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Listo', proposals: [proposal()]})], (body, n) => {
    if (n === 0) check(body.toolConfig.functionCallingConfig.allowedFunctionNames.length === 1);
    else check(body.contents[1].parts[0].thoughtSignature === 'preserved-signature');
    check(!JSON.stringify(body).includes('imageUrl'));
  }));
  check(result.proposals.length === 1 && result.proposals[0].items.length === 3 && result.steps.length === 2);
  const unknown = randomUUID();
  for (const invalid of [[ids[0],ids[1],unknown], [ids[0],ids[1]], [ids[0],ids[1],ids[2],ids[3]]]) {
    const corrected = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Intento', proposals: [proposal(invalid)]}), call('finish_styling', {message: 'Corregido', proposals: [proposal()]})], (body, n) => {
      if (n === 2) check(!!body.contents.at(-1).parts[0].functionResponse.response.error);
    }));
    check(corrected.message === 'Corregido');
  }
  const excluded = {...input(), excludedIds: [ids[2]]};
  const replacement = await runStylist(excluded, reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Intento', proposals: [proposal()]}), call('finish_styling', {message: 'Alternativa', proposals: [proposal([ids[0],ids[1],ids[3]])]})]));
  check(!replacement.proposals[0].clothingItemIds.includes(ids[2]));
  const mandatory = {...input(), requiredIds: [ids[4]]};
  const mandatoryResult = await runStylist(mandatory, reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Intento', proposals: [proposal()]}), call('finish_styling', {message: 'Con abrigo', proposals: [proposal([ids[0],ids[1],ids[2],ids[4]])]})]));
  check(mandatoryResult.proposals[0].clothingItemIds.includes(ids[4]));
  const dirtyReader = {...reader, byIds: async (selected: string[]) => (await reader.byIds(selected)).map(i => i.id === ids[2] ? {...i,status: 'DIRTY'} : i)};
  const fresh = await runStylist(input(), dirtyReader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Intento', proposals: [proposal()]}), call('finish_styling', {message: 'Corregido', proposals: [proposal([ids[0],ids[1],ids[3]])]})]));
  check(fresh.proposals[0].items.every(i => i.status === 'CLEAN'));
  await assert.rejects(runStylist({...input(),requiredIds:[unknown]}, reader, provider([])), (e: unknown) => e instanceof StylistError && e.statusCode === 409); checks++;
  const clarify = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: '¿La ocasión es formal?', proposals: []})]));
  check(clarify.proposals.length === 0);
  const dedup = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('finish_styling', {message: 'Intento', proposals: [proposal(),proposal()]}), call('finish_styling', {message: 'Una opción', proposals: [proposal()]})]));
  check(dedup.proposals.length === 1);
  const malformed = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('finish_styling', {unexpected: true}), call('finish_styling', {message: 'Listo', proposals: [proposal()]})]));
  check(malformed.proposals.length === 1);
  const unknownTool = await runStylist(input(), reader, provider([call('search_wardrobe', {}), call('delete_wardrobe', {}), call('finish_styling', {message: 'Listo', proposals: [proposal()]})]));
  check(unknownTool.proposals.length === 1);
  let attempts = 0;
  const afterOverload = await runStylist(input(), reader, (async () => {
    attempts++;
    return attempts === 1 ? new Response('',{status:503}) : Response.json(attempts === 2 ? call('search_wardrobe', {}) : call('finish_styling',{message:'Recuperado',proposals:[proposal()]}));
  }) as typeof fetch);
  check(afterOverload.message === 'Recuperado' && attempts === 3);
  await assert.rejects(runStylist(input(), reader, (async () => new Response('', {status:429})) as typeof fetch), (e:unknown) => e instanceof StylistError && e.statusCode === 429); checks++;
  await assert.rejects(runStylist(input(), reader, provider(Array.from({length:6}, () => call('search_wardrobe', {})))), (e:unknown) => e instanceof StylistError && e.statusCode === 422); checks++;
  check(!stylistRequestSchema.safeParse({...input(), userId: unknown}).success);
  check(!stylistRequestSchema.safeParse({...input(), requiredIds:[ids[0]],excludedIds:[ids[0]]}).success);
  check(!stylistRequestSchema.safeParse({...input(), date:'2026-02-30'}).success);

  const server = createServer(app); const users: string[] = [];
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as {port:number}).port}/api`;
  try {
    const accounts: {id:string;cookie:string;username:string}[] = [];
    for (const suffix of ['a','b']) {
      const username = `stylist_${randomUUID().replaceAll('-','').slice(0,10)}_${suffix}`;
      const response = await originalFetch(base+'/auth/register', {method:'POST',headers:{'Content-Type':'application/json','X-Drixer-Client':'web'},body:JSON.stringify({email:`${username}@example.test`,username,password:'Synthetic stylist test 2026!',firstName:'Stylist',birthday:'1998-06-15',phone:'+52 5512345678'})});
      assert.equal(response.status,201); const user = await response.json() as {id:string}; users.push(user.id);
      accounts.push({id:user.id,cookie:response.headers.get('set-cookie')!.split(';')[0],username});
    }
    const [a,b] = accounts;
    const owned = [];
    for (const type of ['TOP','BOTTOM','FOOTWEAR'] as const) {
      const category = await prisma.category.create({data:{userId:a.id,name:`Prueba ${type}`,type}});
      owned.push(await prisma.clothingItem.create({data:{userId:a.id,categoryId:category.id,name:`Prenda ${type}`,color:'Azul',status:'CLEAN',seasons:[],styles:[]}}));
    }
    const outfitIds = owned.map(i => i.id);
    let providerCalls = 0;
    globalThis.fetch = (async (url, init) => {
      if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return originalFetch(url,init);
      providerCalls++;
      const body = JSON.parse(String(init?.body));
      return Response.json(body.contents.length === 1 ? call('search_wardrobe', {}) : call('finish_styling',{message:'Propuesta de prueba',proposals:[proposal(outfitIds)]}));
    }) as typeof fetch;
    async function post(cookie: string, body: unknown, expected: number, client = true) {
      const res = await originalFetch(base+'/stylist',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,...(client?{'X-Drixer-Client':'web'}:{})},body:JSON.stringify(body)});
      assert.equal(res.status,expected);checks++;return res.json() as Promise<any>;
    }
    await post('',input(),401); await post(a.cookie,input(),403,false); await post(a.cookie,{...input(),userId:b.id},400);
    const aResult = await post(a.cookie,input(),200); check(aResult.proposals[0].items.length === 3);
    const callsBefore = providerCalls;
    await post(b.cookie,{...input(),requiredIds:outfitIds},409); check(providerCalls === callsBefore);
    // Provider guesses another account's IDs: the correction loop must never expose them.
    await post(b.cookie,input(),422);
    check(await prisma.outfit.count({where:{userId:a.id}}) === 0);
    const saved = await originalFetch(base+'/outfits',{method:'POST',headers:{'Content-Type':'application/json','X-Drixer-Client':'web',Cookie:a.cookie},body:JSON.stringify({name:'Elegido',clothingItemIds:outfitIds})});
    assert.equal(saved.status,201);checks++;
    await prisma.clothingItem.update({where:{id:outfitIds[0]},data:{status:'DIRTY'}});
    const stale = await originalFetch(base+'/outfits',{method:'POST',headers:{'Content-Type':'application/json','X-Drixer-Client':'web',Cookie:a.cookie},body:JSON.stringify({name:'Ya no disponible',clothingItemIds:outfitIds})});
    assert.equal(stale.status,409);checks++;
    if (process.argv.includes('--live')) {
      globalThis.fetch = (async (url, init) => {
        const started = Date.now();
        const response = await originalFetch(url,init);
        if (String(url).startsWith('https://generativelanguage.googleapis.com/')) {
          const payload = await response.clone().json() as any;
          console.log('Live provider:', response.status, `${Date.now()-started}ms`, payload.candidates?.[0]?.finishReason,
            payload.candidates?.[0]?.content?.parts?.filter((p:any)=>p.functionCall).map((p:any)=>p.functionCall.name));
        }
        return response;
      }) as typeof fetch; process.env.GEMINI_API_KEY = originalKey;
      await prisma.clothingItem.update({where:{id:outfitIds[0]},data:{status:'CLEAN'}});
      const live = await post(a.cookie,{...input(),message:'Propón un outfit para una salida casual usando las prendas disponibles.'},200);
      check(live.proposals.length > 0);console.log('Live Gemini tool cycle passed.');
    }
    if (process.argv.includes('--preview')) {
      console.log(`Preview username: ${a.username}\nPreview password: Synthetic stylist test 2026!`);
      console.log('Press Enter to remove preview records.');process.stdin.resume();
      await new Promise<void>(resolve=>process.stdin.once('data',()=>resolve()));process.stdin.pause();
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const userId of users) {
      await prisma.outfit.deleteMany({where:{userId}});
      await prisma.clothingItem.deleteMany({where:{userId}});
      await prisma.category.deleteMany({where:{userId}});
      await prisma.user.delete({where:{id:userId}});
    }
    await new Promise<void>((resolve,reject) => server.close(error=>error?reject(error):resolve()));
  }
  console.log(`OK: ${checks} stylist tool, correction, availability, validation, API and account isolation checks passed.`);
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{globalThis.fetch=originalFetch; if(originalKey===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=originalKey; await prisma.$disconnect();});
