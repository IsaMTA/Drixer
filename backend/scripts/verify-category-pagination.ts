import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {prisma} from '../src/config/prisma.js';
import app from '../src/app.js';

async function main(){
  const server=createServer(app);const users:string[]=[];let checks=0;
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {port}=server.address() as {port:number};const base=`http://127.0.0.1:${port}/api`;
  async function request(path:string,cookie:string,method='GET',status=200){
    const res=await fetch(base+path,{method,headers:{Cookie:cookie,'X-Drixer-Client':'web'}});
    assert.equal(res.status,status);checks++;const text=await res.text();return text?JSON.parse(text):null;
  }
  const check=(condition:unknown)=>{assert.ok(condition);checks++;};
  try{
    const tag=randomUUID().replaceAll('-','').slice(0,12);const accounts=[];
    for(const suffix of ['a','b']){
      const username=`catpage_${tag}_${suffix}`;
      const res=await fetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Drixer-Client':'web'},body:JSON.stringify({email:`${username}@example.test`,username,password:'Synthetic category pagination 2026!',firstName:'Categories',birthday:'1998-06-15',phone:'+52 5512345678'})});
      assert.equal(res.status,201);const user=await res.json() as {id:string};users.push(user.id);accounts.push({user,cookie:res.headers.get('set-cookie')!.split(';')[0],username});
    }
    const [a,b]=accounts;
    const initial=await prisma.category.count({where:{userId:a.user.id}});
    await prisma.category.createMany({data:Array.from({length:25},(_,i)=>({userId:a.user.id,name:`Categoría ${String(i).padStart(2,'0')}`,type:'TOP' as const}))});
    const owned=await prisma.category.findFirstOrThrow({where:{userId:a.user.id,name:'Categoría 00'}});
    await prisma.clothingItem.createMany({data:[1,2].map(()=>({userId:a.user.id,categoryId:owned.id,name:'Prenda',color:'Azul',seasons:[],styles:[]}))});
    await request('/categories?page=1','', 'GET',401);
    const first=await request('/categories?page=1&pageSize=12',a.cookie);check(first.total===initial+25 && first.items.length===12);
    const ids=new Set();
    for(let page=1;page<=first.totalPages;page++){
      const result=await request(`/categories?page=${page}&pageSize=12`,a.cookie);
      for(const category of result.items){check(!ids.has(category.id));ids.add(category.id);check(category.userId===a.user.id);if(category.id===owned.id)check(category.count===2);}
    }
    check(ids.size===initial+25);
    check(JSON.stringify((await request('/categories?page=1&pageSize=12',a.cookie)).items.map((c:any)=>c.id))===JSON.stringify(first.items.map((c:any)=>c.id)));
    const foreign=await request('/categories?page=1',b.cookie);check(foreign.total===initial && !foreign.items.some((c:any)=>ids.has(c.id)));
    const last=await request('/categories?page=999&pageSize=12',a.cookie);check(last.page===last.totalPages);
    await request(`/categories/${owned.id}`,a.cookie,'DELETE',409);
    const emptyCategory=await prisma.category.findFirstOrThrow({where:{userId:a.user.id,name:'Categoría 24'}});
    await request(`/categories/${emptyCategory.id}`,a.cookie,'DELETE',204);
    const after=await request('/categories?page=999&pageSize=12',a.cookie);check(after.total===initial+24 && after.page===after.totalPages);
    check(Array.isArray(await request('/categories',a.cookie)));
    for(const query of ['page=0','page=-1','page=1.5','pageSize=49','pageSize=0','page=1&page=2','page=1&userId=spoof'])await request(`/categories?${query}`,a.cookie,'GET',400);
    console.log(`OK: ${checks} category pagination, counts and ownership checks passed.`);
    if(process.argv.includes('--preview')){
      console.log(`Preview username: ${a.username}`);console.log('Preview password: Synthetic category pagination 2026!');console.log('Press Enter to remove temporary records.');
      process.stdin.resume();await new Promise<void>(resolve=>process.stdin.once('data',()=>resolve()));process.stdin.pause();
    }
  }finally{
    for(const userId of users){await prisma.clothingItem.deleteMany({where:{userId}});await prisma.category.deleteMany({where:{userId}});await prisma.user.delete({where:{id:userId}});}
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));console.log('Temporary category pagination accounts removed.');
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
