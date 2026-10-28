# Registro asistido por fotografía

Al agregar una prenda, el navegador reduce la fotografía a 800 px y la envía al backend autenticado. El backend consulta Gemini con JSON Schema, valida la interpretación con Zod y resuelve categorías únicamente dentro de la cuenta actual. El modelo no tiene herramientas ni escribe en la base de datos.

El formulario propone nombre, tipo, categoría, color principal de la paleta, temporadas y estilos. Las sugerencias son editables; una casilla exige revisar la interpretación antes de guardar. Una imagen sin una prenda clara solicita una mejor foto. Las dudas del modelo se presentan junto al formulario. Siempre existe entrada manual. La edición de prendas existentes conserva su flujo manual.

## Configuración

En `backend/.env`:

```env
GEMINI_API_KEY=tu_clave_privada
GEMINI_MODEL=gemini-3.5-flash-lite
```

La clave permanece en el backend y no se devuelve al navegador. Reiniciar la API después de modificar variables de entorno. No agregar `.env` a Git. El modelo predeterminado es Gemini 3.5 Flash-Lite, validado mediante análisis real con el proyecto de nivel gratuito. Para Gemini 3 se utiliza pensamiento de nivel `low`, sin el presupuesto cero de Gemini 2.5. El modelo 2.5 Flash puede aparecer en el catálogo aunque rechace solicitudes de cuentas nuevas con HTTP 404; la validación debe incluir una generación real, no solo listar modelos.

`POST /api/garment-analysis` recibe `{image: "data:image/...;base64,..."}`. Requiere sesión y las protecciones CSRF existentes. Acepta JPG, PNG y WebP con firmas y tamaño de hasta 2 MB procesados. Timeout de 45 segundos, una petición simultánea por cuenta, dos globales y hasta diez intentos por cuenta cada quince minutos; los límites son por proceso. Hay hasta dos reintentos automáticos exclusivamente ante HTTP 503; no se almacenan imágenes de análisis. La foto y los nombres/tipos de hasta 200 categorías de la cuenta se envían al proveedor; nunca contraseñas, correo, teléfono ni perfil. Aplican las condiciones de datos y facturación del proveedor.

La nueva categoría se envía mediante `newCategory: {name,type}` en el POST de prendas, como alternativa exclusiva a `categoryId`. Se crea dentro de la misma transacción que la prenda. Se reutiliza una categoría de igual nombre sin distinguir mayúsculas si su tipo coincide; un conflicto de tipo devuelve 409. PATCH mantiene su contrato previo. No requiere migración.

## Comprobaciones

Desde `backend`: `npx tsx scripts/verify-vision.ts`. Usa respuestas simuladas del proveedor, API real y una cuenta temporal que elimina al terminar. Comprueba validación, errores, resolución de categorías, revisión y rollback. La opción `--live` realiza una consulta real con la silueta sintética `scripts/vision-test.png` y consume la cuota del proveedor. `check-vision-config.ts` consulta disponibilidad de modelos sin generar contenido.

Fuentes: [Gemini generateContent REST](https://ai.google.dev/api/generate-content), [análisis de imágenes](https://ai.google.dev/gemini-api/docs/image-understanding), [salidas estructuradas](https://ai.google.dev/gemini-api/docs/structured-output).

## Validación real del 28 de octubre de 2026

Se obtuvo una respuesta real válida mediante Gemini 3.5 Flash-Lite con la cuenta gratuita, seguida por otra petición con 503. Se configuró 3.5 Flash-Lite como modelo predeterminado y en el `.env` local. Ante HTTP 503 se permiten hasta dos reintentos con espera creciente y variación aleatoria, compartiendo el límite original de 45 segundos. No se reintentan errores de cuota, permisos, validación ni respuestas semánticamente inválidas. La disponibilidad del proveedor continúa siendo variable.

Gemini 2.5 Flash devuelve 404 para cuentas nuevas. Las consultas con 3.8 Flash y 3.1 Flash-Lite devolvieron HTTP 503. No se seleccionan modelos alternativos automáticamente. Las pruebas reales utilizan únicamente la silueta sintética y no guardan prendas.

La comprobación final con el modelo configurado y reintentos limitados pasó: reconoció Playera azul, tipo TOP, categoría Playeras, color Azul, temporadas SPRING/SUMMER y estilos CASUAL/SPORT. También pasaron 48 comprobaciones de regresión y el typecheck del backend.
