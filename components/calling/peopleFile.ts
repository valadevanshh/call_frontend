/** Reads a list of people from an Excel or CSV file, the way people really make them. */
export type FileRow = { name: string; phone: string; details: Record<string, string> };

export const FILE_TYPES = '.xlsx,.xls,.csv';
const MAX_MB = 5;
export const MAX_PEOPLE = 2000; // agenda-backend: calling_rules.MAX_PEOPLE

const NAME = /^(full ?)?name$|(doctor|dr|contact|sponsor|participant|person).*name|^(doctor|participant|person)$/i;
const PHONE = /phone|mobile|contact (no|number)|^(number|contact|cell|tel)\b|whatsapp/i;
const ROW_NUMBER = /^(#|s\.? ?(r|l|no)\.?( ?no\.?)?|serial.*)$/i;
const NOT_THEIR_PHONE = /emergency|office|assistant|fax|secretary|landline/i;

/** Excel in India often saves CSV without saying which alphabet; Hindi names must survive. */
function csvText(bytes: ArrayBuffer): string {
  const [a, b] = new Uint8Array(bytes);
  if ((a === 0xff && b === 0xfe) || (a === 0xfe && b === 0xff)) return new TextDecoder(a === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function readPeopleFile(file: File): Promise<FileRow[]> {
  const kind = file.name.toLowerCase().split('.').pop() ?? '';
  if (!FILE_TYPES.split(',').includes(`.${kind}`)) throw new Error('Choose an Excel or CSV file');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`This file is too big. At most ${MAX_MB} MB`);
  const XLSX = await import('xlsx');
  const bytes = await file.arrayBuffer();
  const [first, second] = new Uint8Array(bytes);
  const damaged = 'This file cannot be opened. It may be damaged or have a password';
  // A real .xlsx is a zip file (PK); one with a password is not.
  if (kind === 'xlsx' && !(first === 0x50 && second === 0x4b)) throw new Error(file.size ? damaged : 'There is nobody in this file');
  let book;
  try {
    // raw keeps "+91 98…" and "098…" as typed instead of turning them into numbers.
    book = kind === 'csv' ? XLSX.read(csvText(bytes), { type: 'string', raw: true }) : XLSX.read(bytes, { type: 'array' });
  } catch {
    throw new Error(damaged);
  }
  // The first sheet with something in it; some files start with an empty one.
  const table = (n: string) => XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[n]!, { header: 1, defval: '', raw: false, blankrows: true });
  const used = book.SheetNames.find((n) => table(n).some((r) => r.some((v) => String(v ?? '').trim())));
  if (!used) throw new Error('There is nobody in this file');
  const sheet = book.Sheets[used]!;
  const shown = table(used);
  const exact = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: true, blankrows: true });
  const words = (row: unknown[] | undefined) => (row ?? []).map((v) => String(v ?? '').trim());
  const nameIn = (heads: string[]) => { const best = heads.findIndex((h) => NAME.test(h)); return best >= 0 ? best : heads.findIndex((h) => /name/i.test(h)); };
  const phonesIn = (heads: string[]) => heads.flatMap((h, i) => (PHONE.test(h) && !NOT_THEIR_PHONE.test(h) ? [i] : []));
  // A title or an empty line may stand above the column names.
  const top = shown.slice(0, 15).findIndex((r) => nameIn(words(r)) >= 0 && phonesIn(words(r)).length > 0);
  if (top < 0) {
    const all = shown.slice(0, 15).map(words);
    const missing = [!all.some((h) => nameIn(h) >= 0) && 'Name', !all.some((h) => phonesIn(h).length) && 'Phone'].filter(Boolean);
    throw new Error(`The file needs a column called ${missing.join(' and one called ') || 'Name and one called Phone, in the same row'}`);
  }
  const heads = words(shown[top]);
  const name = nameIn(heads);
  const phones = phonesIn(heads);
  const phoneText = (v: unknown) => (typeof v === 'number' ? v.toFixed(0) : String(v ?? '').trim()); // never 9.19E+11
  const rows = shown.slice(top + 1).map((r, i) => {
    const line = words(r);
    return {
      name: line[name] ?? '',
      phone: [...new Set(phones.map((p) => phoneText(exact[top + 1 + i]?.[p])).filter(Boolean))].join(', '),
      details: Object.fromEntries(heads.flatMap((h, c) => (h && !ROW_NUMBER.test(h) && c !== name && !phones.includes(c) && line[c] ? [[h, line[c]]] : []))),
    };
  }).filter((r) => r.name || r.phone);
  if (!rows.length) throw new Error('There is nobody in this file');
  if (rows.length > MAX_PEOPLE) throw new Error(`This file has ${rows.length.toLocaleString('en-IN')} people. At most ${MAX_PEOPLE.toLocaleString('en-IN')} in one campaign`);
  return rows;
}

export async function downloadSample() {
  const XLSX = await import('xlsx');
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Name', 'Phone', 'City', 'Role'], ['Dr. Example Person', '98XXXXXXXX', 'Pune', 'Speaker']]), 'People');
  XLSX.writeFile(book, 'calling-list-sample.xlsx');
}
