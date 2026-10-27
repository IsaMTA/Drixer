import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const usernameSchema = z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9][a-z0-9._-]*$/);
const birthdaySchema = z.iso.date().refine(value => {
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    && value >= '1900-01-01' && value <= new Date().toISOString().slice(0, 10);
}, 'Ingresa una fecha de nacimiento válida.');
export const avatarSchema = z.string().max(500_000).regex(/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/).nullable().optional();
export const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: z.string().min(12).max(128),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(80).optional(),
  birthday: birthdaySchema,
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/).refine(value => {
    const length = value.replace(/\D/g, '').length;
    return length >= 7 && length <= 15;
  }),
  avatarUrl: avatarSchema,
}).strict();
export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254).toLowerCase(),
  password: z.string().min(1).max(128),
}).strict();
export type RegisterInput = z.infer<typeof registerSchema>;
export const updateProfileSchema = registerSchema.omit({password: true}).partial()
  .refine(data => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar.');
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
  confirmPassword: z.string().min(1).max(128),
}).strict().superRefine((data, context) => {
  if (data.newPassword !== data.confirmPassword) {
    context.addIssue({code: 'custom', path: ['confirmPassword'], message: 'Las contraseñas deben coincidir.'});
  }
  if (data.newPassword === data.currentPassword) {
    context.addIssue({code: 'custom', path: ['newPassword'], message: 'Elige una contraseña distinta de la actual.'});
  }
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
