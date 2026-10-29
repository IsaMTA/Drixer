# Estilista personal

Disponible en **Generar outfit → Estilista personal**. La combinación rápida conserva el generador anterior.

El usuario describe la ocasión, puede indicar fecha y hasta cinco prendas obligatorias. El agente consulta prendas disponibles, prepara hasta tres alternativas, explica sus elecciones y admite ajustes de texto. «Cambiar prenda» excluye esa prenda de las siguientes propuestas; puede volver a incluirse. Las prendas obligatorias deben quitarse de esa selección antes de reemplazarlas. «Nueva ocasión» elimina el contexto local.

El usuario elige y guarda una propuesta mediante el diálogo existente. Se comprueban otra vez propiedad, disponibilidad y estructura en la transacción de guardado. La fecha es contexto y se sugiere en el nombre del outfit; esta versión no crea eventos ni persiste una fecha de planificación independiente. El chat y sus exclusiones viven en el componente y se descartan al salir de la vista, cambiar a combinación rápida o cerrar sesión. No se aprende un perfil permanente.

## Backend

`POST /api/stylist` requiere sesión y las protecciones CSRF existentes. Entrada: `{message,date?,requiredIds?,excludedIds?,history?}`; no acepta `userId`. Historial máximo de 12 mensajes, petición de 1200 caracteres, hasta 30 exclusiones. La interfaz conserva la ocasión original al recortar conversaciones largas.

Gemini ejecuta un ciclo real de herramientas REST: `search_wardrobe` consulta 60 registros por página y tipo dentro de la cuenta autenticada; `finish_styling` valida y presenta resultados o una pregunta aclaratoria. Una propuesta inválida se devuelve al modelo para que la corrija. Los identificadores deben haberse consultado durante el turno y se vuelven a leer antes de devolver la propuesta. No hay herramienta de escritura. Se conservan las firmas de pensamiento del contenido de Gemini entre llamadas.

Límites por proceso: seis rondas de modelo, hasta cuatro herramientas por ronda, 60 segundos, una solicitud simultánea por cuenta, dos globales y diez turnos por cuenta cada quince minutos. Cancelar en la interfaz descarta la respuesta; el servidor puede terminar el trabajo en curso dentro de su límite. Los HTTP 503 se reintentan hasta dos veces con espera breve, dentro de ese mismo límite. No se reintentan errores de cuota, autenticación ni fallos de red. Para múltiples procesos se necesitaría un limitador compartido.

Reutiliza `GEMINI_API_KEY`. El modelo predeterminado del estilista es `gemini-3.1-flash-lite`, verificado con un ciclo real de herramientas; `GEMINI_STYLIST_MODEL` permite configurar otro modelo que admita function calling. La configuración `GEMINI_MODEL` del análisis visual es independiente. La clave permanece en el backend. Se envían al proveedor la petición, fecha, historial y metadatos de las prendas consultadas (ID, nombre, categoría, color, estilos y temporadas), nunca fotografías ni datos del perfil. El modelo puede interpretar mal preferencias subjetivas; las restricciones explícitas de disponibilidad, propiedad, estructura, prendas obligatorias y exclusiones se verifican en código.

Referencia: [function calling de Gemini](https://ai.google.dev/gemini-api/docs/function-calling).

## Verificación

- Backend: `npm run typecheck` y `npx tsx scripts/verify-stylist.ts`. El script usa respuestas simuladas de Gemini y la API/base de datos reales con cuentas temporales que elimina al finalizar.
- Opcional `--live`: comprueba un ciclo real de herramientas con Gemini y consume cuota. `--preview` conserva temporalmente la cuenta hasta pulsar Enter.
- Frontend: `npm run build` y `npm test -- --watch=false --include=src/app/features/outfits/**/*.spec.ts`.
