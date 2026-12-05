/** Antepone el basePath (GitHub Pages publica bajo /<repo>) a archivos de /public. */
export const asset = (path: string): string => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
