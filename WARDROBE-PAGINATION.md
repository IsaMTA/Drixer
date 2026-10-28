# Paginación del guardarropa

El listado consulta 12 prendas por página; permite seleccionar 24 o 48. Los controles aparecen sobre las tarjetas junto al total de resultados e indican el intervalo mostrado. El diseño admite navegación con teclado y pantallas móviles. El total representa todas las coincidencias con los filtros, no solo la página actual.

`GET /api/clothing-items?page=1&pageSize=12` devuelve `{items,total,page,pageSize,totalPages}`. Los números de página empiezan en 1. Se valida que sean enteros positivos, con máximo 1 000 000 para `page` y 48 para `pageSize`; los valores omitidos se completan con 1 y 12. El máximo de páginas es al menos 1 incluso sin resultados. Una página que ya no existe se ajusta a la última disponible.

Las consultas sin `page` ni `pageSize` mantienen el contrato anterior (array completo) para los consumidores existentes del generador y administración de categorías. El listado paginado no reemplaza su caché compartida de prendas.

El backend aplica la cuenta autenticada y todos los filtros tanto al conteo como a la selección. Ambos se realizan en una transacción de lectura repetible. El orden es `createdAt DESC, id DESC` para evitar ambigüedad cuando varias prendas comparten fecha. La paginación por desplazamiento puede cambiar entre consultas si se agregan o eliminan registros concurrentemente.

Cambiar, quitar o limpiar filtros restablece la primera página. Las respuestas obsoletas se descartan si termina antes una petición posterior. Después de eliminar prendas o cambiar su estado se vuelve a consultar la página y el total.

Validación: `npx tsx scripts/verify-pagination.ts` desde backend comprueba paginación, límites, filtros, orden, eliminación en la última página y aislamiento de cuentas con datos temporales que elimina al finalizar. Las pruebas del frontend cubren el paginador, el listado y el servicio HTTP. Revisado en navegador a 1366 px y 320 px de ancho.
