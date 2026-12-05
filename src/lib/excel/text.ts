/** Normaliza texto para comparar etiquetas: minúsculas, sin acentos, sin "_" ni espacios dobles. */
export function normalizeLabel(s: unknown): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ /g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
