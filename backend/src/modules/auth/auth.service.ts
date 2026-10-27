import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { hashPassword, verifyPassword } from './password.js';
import type { RegisterInput, UpdateProfileInput, ChangePasswordInput } from './auth.schema.js';

export class AuthError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly field?: string) {
    super(message); this.name = 'AuthError';
  }
}
export const publicUser = {id: true, email: true, username: true, firstName: true, lastName: true,
  birthday: true, phone: true, avatarUrl: true, createdAt: true} as const;
export const sessionDuration = 7 * 24 * 60 * 60 * 1000;
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
const defaults = [
  ['Playeras', 'TOP'], ['Camisas', 'TOP'], ['Blusas', 'TOP'], ['Pantalones', 'BOTTOM'],
  ['Jeans', 'BOTTOM'], ['Shorts', 'BOTTOM'], ['Faldas', 'BOTTOM'], ['Vestidos', 'ONE_PIECE'],
  ['Suéteres', 'OUTERWEAR'], ['Chamarras', 'OUTERWEAR'], ['Calzado', 'FOOTWEAR'], ['Accesorios', 'ACCESSORY'],
] as const;
let activeHashes = 0;
async function passwordWork<T>(work: () => Promise<T>): Promise<T> {
  if (activeHashes >= 4) throw new AuthError('Hay varios accesos en curso. Intenta nuevamente en unos segundos.', 429);
  activeHashes++;
  try { return await work(); } finally { activeHashes--; }
}

export class AuthService {
  static async availability(field: 'email' | 'username', value: string, excludeUserId?: string) {
    const user = await prisma.user.findFirst({where: {
      ...(field === 'email' ? {email: value} : {username: value}),
      ...(excludeUserId ? {id: {not: excludeUserId}} : {}),
    }, select: {id: true}});
    return {available: !user};
  }
  static async updateProfile(userId: string, data: UpdateProfileInput) {
    for (const field of ['email', 'username'] as const) {
      const value = data[field];
      if (value !== undefined && !(await this.availability(field, value, userId)).available) {
        throw new AuthError(field === 'email' ? 'Este correo ya está registrado.' : 'Este usuario ya está en uso.', 409, field);
      }
    }
    const {birthday, lastName, ...values} = data;
    try {
      return await prisma.user.update({where: {id: userId}, data: {
        ...values,
        ...(birthday !== undefined ? {birthday: new Date(birthday + 'T00:00:00Z')} : {}),
        ...(lastName !== undefined ? {lastName: lastName || null} : {}),
      }, select: publicUser});
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const field = String(error.meta?.target ?? '').includes('email') ? 'email' : 'username';
        throw new AuthError(field === 'email' ? 'Este correo ya está registrado.' : 'Este usuario ya está en uso.', 409, field);
      }
      throw error;
    }
  }
  static async register(data: RegisterInput, previousToken?: string) {
    // Repeat checks at submit; database constraints also close concurrent-registration races.
    for (const field of ['email', 'username'] as const) {
      if (!(await this.availability(field, data[field])).available) {
        throw new AuthError(field === 'email' ? 'Este correo ya está registrado.' : 'Este usuario ya está en uso.', 409, field);
      }
    }
    const passwordHash = await passwordWork(() => hashPassword(data.password));
    const token = randomBytes(32).toString('hex');
    try {
      const user = await prisma.$transaction(async tx => {
        const user = await tx.user.create({data: {
          email: data.email, username: data.username, passwordHash,
          firstName: data.firstName, lastName: data.lastName || null,
          birthday: new Date(data.birthday + 'T00:00:00Z'), phone: data.phone, avatarUrl: data.avatarUrl,
          categories: {create: defaults.map(([name, type]) => ({name, type}))},
        }, select: publicUser});
        if (previousToken) await tx.session.deleteMany({where: {tokenHash: tokenHash(previousToken)}});
        await tx.session.create({data: {tokenHash: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + sessionDuration)}});
        return user;
      });
      return {user, token};
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = String(error.meta?.target ?? '');
        const field = target.includes('email') ? 'email' : 'username';
        throw new AuthError(field === 'email' ? 'Este correo ya está registrado.' : 'Este usuario ya está en uso.', 409, field);
      }
      throw error;
    }
  }
  static async login(identifier: string, password: string, previousToken?: string) {
    const user = await prisma.user.findFirst({where: {OR: [{email: identifier}, {username: identifier}]}});
    if (!(await passwordWork(() => verifyPassword(password, user?.passwordHash))) || !user) {
      throw new AuthError('El correo o usuario y la contraseña no coinciden.', 401);
    }
    const token = randomBytes(32).toString('hex');
    await prisma.$transaction(async tx => {
      // Serialize login with password changes so an old password cannot open a new session after revocation.
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${user.id} FOR UPDATE`;
      const current = await tx.user.findUnique({where: {id: user.id}, select: {passwordHash: true}});
      if (current?.passwordHash !== user.passwordHash) {
        throw new AuthError('El correo o usuario y la contraseña no coinciden.', 401);
      }
      if (previousToken) await tx.session.deleteMany({where: {tokenHash: tokenHash(previousToken)}});
      await tx.session.deleteMany({where: {userId: user.id, expiresAt: {lte: new Date()}}});
      await tx.session.create({data: {tokenHash: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + sessionDuration)}});
    });
    return {user: await prisma.user.findUniqueOrThrow({where: {id: user.id}, select: publicUser}), token};
  }
  static async logout(token?: string) {
    if (token) await prisma.session.deleteMany({where: {tokenHash: tokenHash(token)}});
  }
  static async changePassword(userId: string, data: ChangePasswordInput, currentToken: string) {
    const user = await prisma.user.findUniqueOrThrow({where: {id: userId}, select: {passwordHash: true}});
    const passwordHash = await passwordWork(async () => {
      if (!(await verifyPassword(data.currentPassword, user.passwordHash))) {
        throw new AuthError('La contraseña actual no es correcta.', 400, 'currentPassword');
      }
      return hashPassword(data.newPassword);
    });
    const token = randomBytes(32).toString('hex');
    await prisma.$transaction(async tx => {
      const session = await tx.session.findUnique({where: {tokenHash: tokenHash(currentToken)}});
      if (!session || session.userId !== userId || session.expiresAt <= new Date()) {
        throw new AuthError('Tu sesión terminó. Inicia sesión nuevamente.', 401);
      }
      const changed = await tx.user.updateMany({where: {id: userId, passwordHash: user.passwordHash}, data: {passwordHash}});
      if (changed.count !== 1) {
        throw new AuthError('Tu contraseña cambió en otra sesión. Comprueba la contraseña actual.', 409, 'currentPassword');
      }
      await tx.session.deleteMany({where: {userId}});
      await tx.session.create({data: {userId, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + sessionDuration)}});
    });
    return token;
  }
}
