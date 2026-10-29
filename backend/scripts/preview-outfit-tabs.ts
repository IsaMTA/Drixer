import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { OutfitService } from '../src/modules/outfits/outfit.service.js';

async function main() {
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  let userId: string | undefined;
  try {
    const username = `outfit_tabs_${randomUUID().replaceAll('-','').slice(0,10)}`;
    const response = await fetch(`http://127.0.0.1:${(server.address() as {port:number}).port}/api/auth/register`, {
      method:'POST', headers:{'Content-Type':'application/json','X-Drixer-Client':'web'},
      body:JSON.stringify({username,email:`${username}@example.test`,password:'Synthetic outfit tabs 2026!',firstName:'Vista previa',birthday:'1998-06-15',phone:'+52 5512345678'}),
    });
    assert.equal(response.status,201); userId = ((await response.json()) as {id:string}).id;
    const fixtures = [
      {type:'TOP',name:'Camisa de lino',color:'Blanco'}, {type:'BOTTOM',name:'Pantalón recto',color:'Beige'},
      {type:'FOOTWEAR',name:'Tenis clásicos',color:'Blanco'}, {type:'OUTERWEAR',name:'Chaqueta ligera',color:'Azul'},
    ] as const;
    const items = [];
    for (const fixture of fixtures) {
      const category = await prisma.category.create({data:{userId,name:`Prueba ${fixture.type}`,type:fixture.type}});
      items.push(await prisma.clothingItem.create({data:{userId,categoryId:category.id,name:fixture.name,color:fixture.color,status:'CLEAN',seasons:['AUTUMN'],styles:['CASUAL']}}));
    }
    await OutfitService.create({name:'Oficina relajada',clothingItemIds:items.map(item=>item.id),season:'AUTUMN',style:'CASUAL'},userId);
    await OutfitService.create({name:'Un café por la tarde',clothingItemIds:items.slice(0,3).map(item=>item.id),season:'AUTUMN',style:'CASUAL'},userId);
    console.log(`Preview username: ${username}\nPreview password: Synthetic outfit tabs 2026!\nPress Enter to clean up.`);
    process.stdin.resume();
    await new Promise<void>(resolve => process.stdin.once('data',()=>resolve()));
    process.stdin.pause();
  } finally {
    if (userId) {
      await prisma.outfit.deleteMany({where:{userId}});
      await prisma.clothingItem.deleteMany({where:{userId}});
      await prisma.category.deleteMany({where:{userId}});
      await prisma.user.delete({where:{id:userId}});
      console.log('Temporary preview account and records removed.');
    }
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
