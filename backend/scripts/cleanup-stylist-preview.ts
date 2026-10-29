import 'dotenv/config';
import assert from 'node:assert/strict';
import { prisma } from '../src/config/prisma.js';

async function main() {
  const username = process.argv[2];
  assert.ok(username && /^stylist_[a-f0-9]{10}_a$/.test(username), 'Specify the exact synthetic preview username.');
  const anchor = await prisma.user.findUniqueOrThrow({where:{username}});
  assert.equal(anchor.firstName,'Stylist'); assert.equal(anchor.email,`${username}@example.test`);
  const candidates = await prisma.user.findMany({where:{
    firstName:'Stylist', username:{startsWith:'stylist_',endsWith:'_b'},
    createdAt:{gte:anchor.createdAt,lte:new Date(anchor.createdAt.getTime()+3000)},
  }});
  const companions = candidates.filter(user => /^stylist_[a-f0-9]{10}_b$/.test(user.username) && user.email === `${user.username}@example.test`);
  assert.equal(companions.length,1,'Ambiguous synthetic companion; no records were deleted.');
  const userIds = [anchor.id,companions[0].id];
  await prisma.$transaction(async tx => {
    await tx.outfit.deleteMany({where:{userId:{in:userIds}}});
    await tx.clothingItem.deleteMany({where:{userId:{in:userIds}}});
    await tx.category.deleteMany({where:{userId:{in:userIds}}});
    await tx.user.deleteMany({where:{id:{in:userIds}}});
  });
  assert.equal(await prisma.user.count({where:{id:{in:userIds}}}),0);
  console.log('Both synthetic stylist preview accounts and their records removed.');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
