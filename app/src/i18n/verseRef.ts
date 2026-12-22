import type { Locale } from './index'

/** The books the shared tables cite (`verse: 'Isa 61:11'`), as each language abbreviates them. */
const BOOKS: Record<string, [de: string, hu: string]> = {
  Gen: ['1. Mose', '1Móz'], Ex: ['2. Mose', '2Móz'], Deut: ['5. Mose', '5Móz'], Josh: ['Jos', 'Józs'], Ruth: ['Rut', 'Ruth'],
  '1 Sam': ['1. Sam', '1Sám'], '2 Sam': ['2. Sam', '2Sám'], '1 Kgs': ['1. Kön', '1Kir'], '2 Kgs': ['2. Kön', '2Kir'],
  Ezra: ['Esr', 'Ezsd'], Neh: ['Neh', 'Neh'], Ps: ['Ps', 'Zsolt'], Prov: ['Spr', 'Péld'], Song: ['Hld', 'Énekek'],
  Isa: ['Jes', 'Ézs'], Joel: ['Joel', 'Jóel'], Mic: ['Mi', 'Mik'], Matt: ['Mt', 'Mt'], Luke: ['Lk', 'Lk'], John: ['Joh', 'Jn'], Rom: ['Röm', 'Róm'],
}
/** Verses numbered differently in Schlachter / Károli (checked against question-pipeline/data). */
const MOVED: Record<string, { de?: string; hu?: string }> = {
  'Joel 3:18': { de: '4,18' },
  'Ps 52:8': { de: '52,10', hu: '52,10' },
  'Ps 92:12': { de: '92,13', hu: '92,13' },
  'Isa 4:6': { hu: '4,5' },
}

/** "Isa 61:11" as the reader's own Bible prints it: "Jes 61,11", "Ézs 61,11". */
export function verseRef(ref: string, locale: Locale): string {
  const cut = ref.lastIndexOf(' ')
  const book = BOOKS[ref.slice(0, cut)]
  if (locale === 'en' || !book) return ref
  return `${book[locale === 'de' ? 0 : 1]} ${MOVED[ref]?.[locale] ?? ref.slice(cut + 1).replace(':', ',')}`
}
