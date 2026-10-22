
export function getStorageErrorMessage(error: unknown): string {
  if (
    error instanceof DOMException &&
    error.name === 'QuotaExceededError'
  ) {
    return 'El almacenamiento está lleno. Elimina algunas prendas o imágenes.';
  }

  if (
    error instanceof DOMException &&
    error.name === 'SecurityError'
  ) {
    return 'El navegador no permite guardar datos en este momento.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Ocurrió un error inesperado. Intenta nuevamente.';
}
