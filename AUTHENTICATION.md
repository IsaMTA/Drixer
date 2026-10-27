# Cuentas y sesiones de Drixer

## Desarrollo local

El frontend usa `http://localhost:4200` y la API `http://localhost:3000/api`.
Las peticiones de Angular incluyen credenciales y el encabezado `X-Drixer-Client: web`.
`FRONTEND_ORIGIN` permite configurar el origen exacto del frontend. En producción,
`NODE_ENV=production` activa cookies Secure y el sitio debe servirse por HTTPS.

Para una instalación existente, desde `backend`:

```sh
node scripts/check-auth-migrations.cjs
npx prisma migrate deploy
npx prisma generate
```

La migración conserva las prendas, categorías y outfits anteriores sin asignarlos
a las nuevas cuentas. No son visibles para los usuarios registrados. No crea una
cuenta administrativa ni una contraseña predeterminada.

## Registro y acceso

- Correo y usuario únicos, normalizados a minúsculas; usuario de 3 a 30 caracteres.
- Nombre, cumpleaños y teléfono obligatorios; apellido y foto opcionales.
- Contraseña de 12 a 128 caracteres, almacenada como hash scrypt con sal aleatoria.
- Cada cuenta recibe 12 categorías independientes y comienza sin prendas ni outfits.
- Disponibilidad consultada con validación asíncrona de 400 ms y restricciones únicas en PostgreSQL.
- Sesiones opacas de siete días; cookies HttpOnly/SameSite=Lax y revocación al salir.
- Todas las operaciones de categorías, prendas y outfits filtran por el usuario de la sesión.
- Logout y cambios de cuenta invalidan cachés; respuestas de sesiones anteriores se descartan.
- El frontend vuelve a login al recibir un 401 en una ruta protegida.
- Perfil permite guardar nombre, apellido, correo, usuario, cumpleaños, teléfono y foto. El cierre de sesión está únicamente en esta pantalla.
- La aplicación mantiene su navegación sin un encabezado adicional con los datos del usuario.
- Al abrir, guardar o descartar Perfil, los campos que coinciden con el valor guardado no consultan disponibilidad ni muestran avisos; al restaurar el texto original también se ocultan los avisos.
- La validación de disponibilidad de Perfil excluye la propia cuenta; el registro público sigue considerando esos identificadores ocupados.
- Cambiar contraseña requiere la contraseña actual, una nueva de 12 a 128 caracteres y confirmación. Renueva la cookie de la sesión actual y revoca las demás sesiones de esa cuenta. Un error en la contraseña actual no cierra la sesión.

## API

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/auth/availability?field=email\|username&value=...` | Disponibilidad, sin datos de perfil |
| POST | `/api/auth/register` | Crear cuenta y sesión |
| POST | `/api/auth/login` | Acceder con `identifier` y `password` |
| GET | `/api/auth/me` | Perfil de la sesión actual |
| PATCH | `/api/auth/me` | Actualizar exclusivamente el perfil de la sesión; no acepta IDs ni contraseñas |
| POST | `/api/auth/me/password` | Cambiar contraseña, renovar sesión actual y revocar las anteriores |
| GET | `/api/auth/me/availability?field=email\|username&value=...` | Disponibilidad excluyendo la propia cuenta |
| POST | `/api/auth/logout` | Revocar sesión y retirar cookie |

Las escrituras requieren `X-Drixer-Client: web`; los orígenes de navegador distintos
al configurado se rechazan. Login, registro y disponibilidad tienen límites de solicitudes.

## Verificación

Con PostgreSQL ejecutándose, desde `backend`:

```sh
node --import tsx scripts/verify-auth.ts
```

El script abre su propia instancia de Express en un puerto temporal para que las
pruebas no consuman los límites de intentos del servidor local de desarrollo.
Verifica registro, disponibilidad, credenciales, cookies, cierre de sesión,
caducidad, edición de perfil, cambio de contraseña, revocación de sesiones, duplicados,
persistencia, aislamiento entre cuentas y acceso por ID. Crea cuentas aleatorias de prueba
y retira exclusivamente esas cuentas y sus registros en `finally`, cerrando también
el servidor temporal.

Los scripts anteriores `verify-outfits.ts` y las peticiones manuales sin sesión ya
no pueden consultar datos protegidos. Usa el verificador de autenticación para probar
el flujo con cuentas separadas.

Referencias de implementación: [almacenamiento de contraseñas de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
y [validación asíncrona de formularios de Angular](https://angular.dev/guide/forms/form-validation).
