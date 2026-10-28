import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {prisma} from '../src/config/prisma.js';
import app from '../src/app.js';

async function main() {
  const server = createServer(app); const users: string[] = []; let checks = 0;
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {port} = server.address() as {port:number}; const base = `http://127.0.0.1:${port}/api`;
  async function get(query: string, cookie: string, expected=200) {
    const response = await fetch(`${base}/clothing-items${query}`,{headers:{Cookie:cookie}});
    assert.equal(response.status,expected); checks++; return response.json();
  }
  const check = (condition: unknown) => {assert.ok(condition);checks++;};
  try {
    const tag = randomUUID().replaceAll('-','').slice(0,12);
    const accounts = [];
    for (const suffix of ['a','b']) {
      const response = await fetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Drixer-Client':'web'},body:JSON.stringify({email:`page_${tag}_${suffix}@example.test`,username:`page_${tag}_${suffix}`,password:'Synthetic pagination test 2026!',firstName:'Pagination',birthday:'1998-06-15',phone:'+52 5512345678'})});
      assert.equal(response.status,201);const user = await response.json() as {id:string};users.push(user.id);
      const category = await prisma.category.findFirstOrThrow({where:{userId:user.id}});
      accounts.push({user,category,cookie:response.headers.get('set-cookie')!.split(';')[0]});
    }
    const [a,b] = accounts;
    const createdAt = new Date('2026-01-01');
    await prisma.clothingItem.createMany({data:Array.from({length:37},(_,i)=>({id:randomUUID(),userId:a.user.id,categoryId:a.category.id,name:`Page ${i}`,color:i%2?'Azul':'Negro',status:'CLEAN' as const,seasons:['SUMMER' as const],styles:['CASUAL' as const],createdAt}))});
    await prisma.clothingItem.createMany({data:Array.from({length:7},()=>({userId:b.user.id,categoryId:b.category.id,name:'Foreign',color:'Azul',status:'CLEAN' as const,seasons:[],styles:[]}))});
    await get('?page=1','',401);
    const first = await get('?page=1&pageSize=12',a.cookie);
    check(first.total===37 && first.items.length===12 && first.totalPages===4 && first.page===1);
    const ids = new Set<string>();
    for (let page=1;page<=4;page++) {
      const result = await get(`?page=${page}&pageSize=12`,a.cookie);
      for (const item of result.items) {check(!ids.has(item.id));ids.add(item.id);check(item.category.id===a.category.id);}
    }
    check(ids.size===37);
    check(JSON.stringify((await get('?page=1&pageSize=12',a.cookie)).items.map((i:any)=>i.id))===JSON.stringify(first.items.map((i:any)=>i.id)));
    const filtered = await get('?page=1&pageSize=12&colors=Azul&status=CLEAN&seasons=SUMMER&styles=CASUAL',a.cookie);
    check(filtered.total===18 && filtered.items.every((i:any)=>i.color==='Azul'));
    check((await get(`?page=1&categoryIds=${b.category.id}`,a.cookie)).total===0);
    const empty = await get('?page=999&colors=Rojo',a.cookie);check(empty.page===1 && empty.total===0 && empty.items.length===0);
    const clamped = await get('?page=999&pageSize=12',a.cookie);check(clamped.page===4 && clamped.items.length===1);
    await prisma.clothingItem.delete({where:{id:clamped.items[0].id,userId:a.user.id}});
    const afterDelete = await get('?page=4&pageSize=12',a.cookie);check(afterDelete.page===3 && afterDelete.total===36 && afterDelete.items.length===12);
    const legacy = await get('',a.cookie);check(Array.isArray(legacy) && legacy.length===36);
    for (const invalid of ['?page=0','?page=-1','?page=1.5','?page=999999999999','?pageSize=0','?pageSize=49','?page=1&page=2','?page=1&userId=spoof']) await get(invalid,a.cookie,400);
    console.log(`OK: ${checks} pagination, filters, ordering and account-isolation checks passed.`);
    if (process.argv.includes('--preview')) {
      console.log(`Preview username: page_${tag}_a`);
      console.log('Preview password: Synthetic pagination test 2026!');
      console.log('Press Enter to remove the temporary accounts and records.');
      process.stdin.resume();
      await new Promise<void>(resolve=>process.stdin.once('data',()=>resolve()));
      process.stdin.pause();
    }
  } finally {
    for (const userId of users) {await prisma.clothingItem.deleteMany({where:{userId}});await prisma.category.deleteMany({where:{userId}});await prisma.user.delete({where:{id:userId}});}
    console.log('Temporary pagination accounts and records removed.');
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
