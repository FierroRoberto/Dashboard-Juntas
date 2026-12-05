/**
 * Lectura directa del paquete ZIP (.xlsx y .xlsb comparten estructura OPC).
 * Se usa para: orden y ruta de cada hoja, y las imágenes de cada hoja con su vínculo.
 * Sin DOMParser (no existe en Web Workers): el XML se lee con expresiones regulares acotadas.
 */
import JSZip from 'jszip';
import type { SheetImage, WorkbookFormat } from '../model';

export interface SheetTarget {
  name: string;
  /** Ruta dentro del ZIP, p. ej. "xl/worksheets/sheet1.xml". */
  path: string;
}

const XML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXml(s: string): string {
  return s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, e: string) => {
    if (e.startsWith('#x')) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith('#')) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return XML_ENTITIES[e] ?? m;
  });
}

const attr = (tag: string, name: string): string | undefined => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag);
  return m ? decodeXml(m[1]!) : undefined;
};

/** Resuelve "../media/image1.png" relativo a "xl/drawings/drawing1.xml". */
export function resolvePath(fromPart: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const base = fromPart.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') base.pop();
    else if (seg !== '.') base.push(seg);
  }
  return base.join('/');
}

function relsPathFor(part: string): string {
  const dir = part.split('/').slice(0, -1).join('/');
  const file = part.split('/').pop();
  return `${dir}/_rels/${file}.rels`;
}

interface Rel {
  id: string;
  type: string;
  target: string;
  external: boolean;
}

async function readRels(zip: JSZip, part: string): Promise<Rel[]> {
  const file = zip.file(relsPathFor(part));
  if (!file) return [];
  const xml = await file.async('string');
  return [...xml.matchAll(/<Relationship\b[^>]*>/g)].map((m) => ({
    id: attr(m[0], 'Id') ?? '',
    type: attr(m[0], 'Type') ?? '',
    target: attr(m[0], 'Target') ?? '',
    external: attr(m[0], 'TargetMode') === 'External',
  }));
}

/* ---------- BIFF12 (workbook.bin) ---------- */

/** Lee los registros BrtBundleSh (tipo 156) de workbook.bin: nombre de hoja + relId, en orden. */
export function readBiff12SheetList(bytes: Uint8Array): { name: string; relId: string }[] {
  const out: { name: string; relId: string }[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 0;
  const readWide = (pos: number): [string | null, number] => {
    const cch = view.getUint32(pos, true);
    if (cch === 0xffffffff) return [null, pos + 4];
    let s = '';
    for (let i = 0; i < cch; i++) s += String.fromCharCode(view.getUint16(pos + 4 + i * 2, true));
    return [s, pos + 4 + cch * 2];
  };
  while (p < bytes.length) {
    let type = bytes[p++]!;
    if (type & 0x80) type = (type & 0x7f) | ((bytes[p++]! & 0x7f) << 7);
    let size = 0;
    for (let i = 0; i < 4; i++) {
      const b = bytes[p++]!;
      size |= (b & 0x7f) << (7 * i);
      if (!(b & 0x80)) break;
    }
    if (type === 156 && size >= 16) {
      const start = p + 8; // hsState (4) + iTabID (4)
      const [relId, next] = readWide(start);
      const [name] = readWide(next);
      if (relId && name !== null) out.push({ name, relId });
    }
    p += size;
  }
  return out;
}

/** Hojas del libro en orden, con su ruta dentro del ZIP. */
export async function readSheetTargets(zip: JSZip, format: WorkbookFormat): Promise<SheetTarget[]> {
  const wbPart = format === 'xlsb' ? 'xl/workbook.bin' : 'xl/workbook.xml';
  const wbFile = zip.file(wbPart);
  if (!wbFile) throw new Error(`No se encontró ${wbPart}`);
  const rels = await readRels(zip, wbPart);
  const relById = new Map(rels.map((r) => [r.id, r]));
  let list: { name: string; relId: string }[];
  if (format === 'xlsb') {
    list = readBiff12SheetList(await wbFile.async('uint8array'));
  } else {
    const xml = await wbFile.async('string');
    list = [...xml.matchAll(/<sheet\b[^>]*\/?>/g)].map((m) => ({
      name: attr(m[0], 'name') ?? '',
      relId: attr(m[0], 'r:id') ?? '',
    }));
  }
  return list.map(({ name, relId }) => {
    const rel = relById.get(relId);
    return { name, path: rel ? resolvePath(wbPart, rel.target) : '' };
  });
}

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };
const EMU_PER_PX = 9525;

/** Imágenes ancladas en una hoja (con su celda de anclaje, tamaño y vínculo, si lo tienen). */
export async function readSheetImages(zip: JSZip, sheetPath: string): Promise<SheetImage[]> {
  if (!sheetPath) return [];
  const drawingRel = (await readRels(zip, sheetPath)).find((r) => r.type.endsWith('/drawing'));
  if (!drawingRel) return [];
  const drawingPath = resolvePath(sheetPath, drawingRel.target);
  const drawingFile = zip.file(drawingPath);
  if (!drawingFile) return [];
  const xml = await drawingFile.async('string');
  const rels = new Map((await readRels(zip, drawingPath)).map((r) => [r.id, r]));
  const images: SheetImage[] = [];
  const anchors = xml.match(/<xdr:(twoCellAnchor|oneCellAnchor|absoluteAnchor)\b[\s\S]*?<\/xdr:\1>/g) ?? [];
  for (const a of anchors) {
    const embed = /<a:blip\b[^>]*r:embed="([^"]+)"/.exec(a)?.[1];
    const rel = embed ? rels.get(embed) : undefined;
    if (!rel || rel.external) continue;
    const mediaPath = resolvePath(drawingPath, rel.target);
    const media = zip.file(mediaPath);
    if (!media) continue;
    const ext = mediaPath.split('.').pop()?.toLowerCase() ?? '';
    const from = /<xdr:from>([\s\S]*?)<\/xdr:from>/.exec(a)?.[1] ?? '';
    const col = Number(/<xdr:col>(\d+)<\/xdr:col>/.exec(from)?.[1] ?? 0);
    const row = Number(/<xdr:row>(\d+)<\/xdr:row>/.exec(from)?.[1] ?? 0);
    const extTag = /<(?:xdr|a):ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(a);
    const linkId = /<a:hlinkClick\b[^>]*r:id="([^"]+)"/.exec(a)?.[1];
    const link = linkId ? rels.get(linkId)?.target : undefined;
    images.push({
      data: await media.async('uint8array'),
      mime: MIME[ext] ?? 'application/octet-stream',
      anchor: { r: row, c: col },
      width: extTag ? Math.round(Number(extTag[1]) / EMU_PER_PX) : undefined,
      height: extTag ? Math.round(Number(extTag[2]) / EMU_PER_PX) : undefined,
      hyperlink: link,
    });
  }
  return images;
}

export async function readThemeXml(zip: JSZip): Promise<string | undefined> {
  return zip.file('xl/theme/theme1.xml')?.async('string');
}

export function openZip(buffer: ArrayBuffer): Promise<JSZip> {
  return JSZip.loadAsync(buffer);
}
