import type { Locale } from '@sixtysix/shared'
import { VERSE_WORDS } from './sim'

/**
 * Verses to gather along the way, scroll by scroll: each is cut into
 * `VERSE_WORDS` pieces, in every language, and the pieces joined are the
 * Bible's own words (WEB, Schlachter 1951, Károli / the New Testament the
 * app uses), sometimes only the verse's first or last sentence. Checked
 * against question-pipeline/data when written.
 */
interface MemoryVerse {
  ref: Record<Locale, string>
  /** The pieces, separated by `|`. */
  text: Record<Locale, string>
}

const VERSES: readonly MemoryVerse[] = [
  { ref: { en: 'Exodus 14:14', de: '2. Mose 14,14', hu: '2Móz 14,14' }, text: { en: 'Yahweh|will fight|for you,|and you shall|be still.', de: 'Der HERR|wird für euch|streiten,|und ihr sollt|stille sein!', hu: 'Az Úr|hadakozik|ti érettetek;|ti pedig|veszteg legyetek.' } },
  { ref: { en: 'Exodus 15:18', de: '2. Mose 15,18', hu: '2Móz 15,18' }, text: { en: 'Yahweh|shall|reign|forever|and ever.', de: 'Der HERR|wird|herrschen|immer|und ewig!', hu: 'Az|Úr|uralkodik|mind|örökkön örökké.' } },
  { ref: { en: 'Psalm 23:1', de: 'Psalm 23,1', hu: 'Zsolt 23,1' }, text: { en: 'Yahweh|is my|shepherd:|I shall|lack nothing.', de: 'Der HERR|ist mein|Hirte;|mir wird|nichts mangeln.', hu: 'Az Úr|az én|pásztorom;|nem|szűkölködöm.' } },
  { ref: { en: 'Psalm 27:1', de: 'Psalm 27,1', hu: 'Zsolt 27,1' }, text: { en: 'Yahweh|is my light|and my salvation.|Whom shall|I fear?', de: 'Der HERR|ist mein Licht|und mein Heil;|vor wem sollte|ich mich fürchten?', hu: 'Az Úr|az én|világosságom|és üdvösségem:|kitől féljek?' } },
  { ref: { en: 'Psalm 119:105', de: 'Psalm 119,105', hu: 'Zsolt 119,105' }, text: { en: 'Your word|is a lamp|to my feet,|and a light|for my path.', de: 'Dein Wort|ist meines Fußes|Leuchte|und ein Licht|für meinen Pfad.', hu: 'Az én lábamnak|szövétneke|a te igéd,|és ösvényemnek|világossága.' } },
  { ref: { en: 'Psalm 118:24', de: 'Psalm 118,24', hu: 'Zsolt 118,24' }, text: { en: 'This is the day|that Yahweh|has made.|We will rejoice|and be glad in it!', de: 'Dies ist der Tag,|den der HERR|gemacht;|wir wollen froh sein|und uns freuen an ihm!', hu: 'Ez a nap az,|a melyet az Úr|rendelt;|örvendezzünk|és vígadjunk ezen!' } },
  { ref: { en: 'Psalm 121:2', de: 'Psalm 121,2', hu: 'Zsolt 121,2' }, text: { en: 'My help|comes|from Yahweh,|who made|heaven and earth.', de: 'Meine Hilfe|kommt|von dem HERRN,|der Himmel und Erde|gemacht hat!', hu: 'Az én segítségem|az Úrtól van,|a ki teremtette|az eget|és földet.' } },
  { ref: { en: 'Psalm 136:1', de: 'Psalm 136,1', hu: 'Zsolt 136,1' }, text: { en: 'Give thanks|to Yahweh,|for he is good;|for his loving kindness|endures forever.', de: 'Danket|dem HERRN;|denn er ist gütig;|denn seine Gnade|währt ewiglich!', hu: 'Magasztaljátok|az Urat,|mert jó;|mert örökkévaló|az ő kegyelme.' } },
  { ref: { en: 'Isaiah 41:10', de: 'Jesaja 41,10', hu: 'Ézs 41,10' }, text: { en: 'Don’t you|be afraid,|for I|am|with you.', de: 'fürchte dich|nicht;|denn ich|bin|mit dir;', hu: 'Ne|félj,|mert én|veled|vagyok;' } },
  { ref: { en: 'Isaiah 40:31', de: 'Jesaja 40,31', hu: 'Ézs 40,31' }, text: { en: 'They will|mount up|with wings|like|eagles.', de: 'daß sie|auffahren|mit Flügeln|wie|Adler,', hu: 'szárnyra|kelnek,|mint|a|saskeselyűk,' } },
  { ref: { en: 'Numbers 6:24', de: '4. Mose 6,24', hu: '4Móz 6,24' }, text: { en: 'Yahweh|bless|you,|and|keep you.', de: 'Der HERR|segne|dich|und|behüte dich!', hu: 'Áldjon meg|tégedet|az Úr,|és őrizzen meg|tégedet.' } },
  { ref: { en: 'John 14:6', de: 'Johannes 14,6', hu: 'Jn 14,6' }, text: { en: 'I am|the way,|the truth,|and|the life.', de: 'Ich bin|der Weg|und die Wahrheit|und|das Leben;', hu: 'Én vagyok|az út,|az igazság|és|az élet,' } },
  { ref: { en: 'John 8:12', de: 'Johannes 8,12', hu: 'Jn 8,12' }, text: { en: 'I|am|the light|of|the world.', de: 'Ich|bin|das Licht|der|Welt.', hu: 'Én|vagyok|a|világ|világossága:' } },
  { ref: { en: 'John 10:11', de: 'Johannes 10,11', hu: 'Jn 10,11' }, text: { en: 'The good|shepherd|lays down|his life|for the sheep.', de: 'der gute|Hirt|läßt|sein Leben|für die Schafe.', hu: 'a jó|pásztor|életét|adja|a juhokért.' } },
  { ref: { en: 'Romans 8:31', de: 'Römer 8,31', hu: 'Róm 8,31' }, text: { en: 'If God|is for us,|who|can be|against us?', de: 'Ist Gott|für uns,|wer|mag wider|uns sein?', hu: 'Ha|Isten|velünk,|kicsoda|ellenünk?' } },
  { ref: { en: '1 Corinthians 16:14', de: '1. Korinther 16,14', hu: '1Kor 16,14' }, text: { en: 'Let all|that you do|be|done|in love.', de: 'Möge|alles|bei euch|in Liebe|geschehen!', hu: 'Minden|dolgotok|szeretetben|menjen|végbe!' } },
  { ref: { en: 'Hebrews 13:8', de: 'Hebräer 13,8', hu: 'Zsid 13,8' }, text: { en: 'Jesus Christ|is the same|yesterday,|today,|and forever.', de: 'Jesus Christus|ist gestern|und heute|und derselbe|auch in Ewigkeit!', hu: 'Jézus Krisztus|tegnap|és ma|és mindörökké|ugyanaz.' } },
  { ref: { en: '1 John 4:19', de: '1. Johannes 4,19', hu: '1Jn 4,19' }, text: { en: 'We|love him,|because|he first|loved us.', de: 'Wir|lieben,|weil er|uns zuerst|geliebt hat.', hu: 'azért|szeretünk,|mert ő|előbb|szeretett minket.' } },
]

export interface VerseHunt {
  words: string[]
  ref: string
}

/** The verses in a run's order (seeded for the Daily Run, so everyone gathers the same ones). */
export function verseOrder(rand: () => number): number[] {
  const order = VERSES.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function verseHunt(i: number, locale: Locale): VerseHunt {
  const v = VERSES[i % VERSES.length]
  return { words: v.text[locale].split('|').slice(0, VERSE_WORDS), ref: v.ref[locale] }
}
