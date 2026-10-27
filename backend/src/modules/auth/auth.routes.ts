import { Router } from 'express';
import { z } from 'zod';
import { AuthService, sessionDuration } from './auth.service.js';
import { cookieName, cookieOptions, rateLimit, requireAuth } from './auth.middleware.js';
import { emailSchema, loginSchema, registerSchema, usernameSchema, updateProfileSchema, changePasswordSchema } from './auth.schema.js';

const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.get('/availability', rateLimit(120, 60_000), async (req, res) => {
  const field = z.enum(['email', 'username']).parse(req.query.field);
  const value = (field === 'email' ? emailSchema : usernameSchema).parse(req.query.value);
  res.json(await AuthService.availability(field, value));
});
router.post('/register', rateLimit(20, 60 * 60_000), async (req, res) => {
  const {user, token} = await AuthService.register(registerSchema.parse(req.body), req.cookies?.[cookieName]);
  res.cookie(cookieName, token, {...cookieOptions, maxAge: sessionDuration}).status(201).json(user);
});
router.post('/login', rateLimit(30, 15 * 60_000), async (req, res) => {
  const {identifier, password} = loginSchema.parse(req.body);
  const {user, token} = await AuthService.login(identifier, password, req.cookies?.[cookieName]);
  res.cookie(cookieName, token, {...cookieOptions, maxAge: sessionDuration}).json(user);
});
router.get('/me', requireAuth, (_req, res) => { res.json(res.locals.user); });
router.get('/me/availability', requireAuth, rateLimit(120, 60_000), async (req, res) => {
  const field = z.enum(['email', 'username']).parse(req.query.field);
  const value = (field === 'email' ? emailSchema : usernameSchema).parse(req.query.value);
  res.json(await AuthService.availability(field, value, res.locals.userId));
});
router.patch('/me', requireAuth, async (req, res) => {
  res.json(await AuthService.updateProfile(res.locals.userId, updateProfileSchema.parse(req.body)));
});
router.post('/me/password', requireAuth, rateLimit(10, 15 * 60_000), async (req, res) => {
  const token = await AuthService.changePassword(res.locals.userId, changePasswordSchema.parse(req.body), req.cookies[cookieName]);
  res.cookie(cookieName, token, {...cookieOptions, maxAge: sessionDuration}).status(204).send();
});
router.post('/logout', async (req, res) => {
  await AuthService.logout(req.cookies?.[cookieName]);
  res.clearCookie(cookieName, cookieOptions).status(204).send();
});
export default router;
