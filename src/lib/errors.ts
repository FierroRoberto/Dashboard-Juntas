/**
 * Errores de la app: un código estable, un mensaje claro en español para la persona
 * y el detalle técnico, que solo va a la consola.
 */
export type ErrorCode =
  | 'EMPTY_FILE'
  | 'BAD_EXTENSION'
  | 'FILE_TOO_LARGE'
  | 'NOT_EXCEL'
  | 'ENCRYPTED'
  | 'CORRUPT'
  | 'MISSING_SHEET'
  | 'MISSING_TABLE'
  | 'PARSE_FAILED';

export interface AppError {
  code: ErrorCode;
  message: string;
  detail?: string;
}

export const MAX_FILE_MB = 25;

export const messages = {
  emptyFile: () => 'El archivo está vacío.',
  badExtension: () => 'El archivo no es válido: el formato no es .xlsb ni .xlsx.',
  tooLarge: (mb: number) => `El archivo es demasiado grande (${mb.toFixed(1)} MB). El máximo es ${MAX_FILE_MB} MB.`,
  notExcel: () => 'El archivo no es válido: su contenido no corresponde a un Excel .xlsb ni .xlsx.',
  encrypted: () => 'El archivo está protegido con contraseña. Quita la protección en Excel y vuelve a cargarlo.',
  corrupt: () => 'No se pudo leer el archivo: parece estar dañado. Ábrelo en Excel, guárdalo de nuevo e inténtalo otra vez.',
  missingTablero: () => "El archivo no es válido: falta la hoja 'Tablero General'.",
  missingSheet: (name: string) => `El archivo no es válido: no se encontró la hoja '${name}'.`,
  missingTable: (name: string) => `El archivo no es válido: la hoja '${name}' no contiene la tabla principal.`,
  tableroNotFirst: (actual: string) =>
    `El archivo no es válido: la primera hoja ('${actual}') debe ser el 'Tablero General' y no contiene su tabla.`,
  missingTdImages: (name: string) => `El archivo no es válido: la hoja '${name}' no contiene las imágenes de despacho.`,
  parseFailed: () => 'Ocurrió un error al procesar el archivo. Verifica que sea el reporte de Indicadores Regionales e inténtalo de nuevo.',
};

export function appError(code: ErrorCode, message: string, detail?: unknown): AppError {
  const err: AppError = { code, message };
  if (detail !== undefined) err.detail = detail instanceof Error ? `${detail.name}: ${detail.message}` : String(detail);
  return err;
}

export function isAppError(x: unknown): x is AppError {
  return typeof x === 'object' && x !== null && 'code' in x && 'message' in x;
}
