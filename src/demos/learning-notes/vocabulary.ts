import { pinyin } from "pinyin-pro";
import type { NoteEntry } from "./notes";

const han = /\p{Script=Han}/u;

export const vocabularyLabels = { word: "文本", pinyin: "拼音", meaning: "义", example: "例", photo: "配图" } as const;

export function hasPinyin(entry: NoteEntry) {
  return entry.autoPinyin === true || Boolean(entry.pinyin?.trim());
}

function generatedCharacters(word: string) {
  return pinyin(word, { type: "all" }).map(({ origin, pinyin: syllable, isZh }) => ({
    character: origin,
    syllable: isZh ? syllable : "",
    isHan: han.test(origin),
  }));
}

export function vocabularyCharacters(entry: NoteEntry) {
  const word = entry.word?.trim() ?? "";
  if (entry.autoPinyin) {
    return generatedCharacters(word).map((unit, index) => ({
      ...unit,
      syllable: unit.isHan ? entry.pinyinOverrides?.[index] ?? unit.syllable : "",
    }));
  }

  const characters = Array.from(word);
  const syllables = entry.pinyin?.trim().split(/\s+/).filter(Boolean) ?? [];
  const allCharactersMatch = syllables.length === characters.length;
  let hanIndex = 0;
  return characters.map((character, index) => {
    const isHan = han.test(character);
    return {
      character,
      isHan,
      syllable: isHan ? syllables[allCharactersMatch ? index : hanIndex++] ?? "" : "",
    };
  });
}

function existingOverrides(entry: NoteEntry) {
  if (entry.autoPinyin) return entry.pinyinOverrides ?? {};
  if (!hasPinyin(entry)) return {};

  const generated = generatedCharacters(entry.word?.trim() ?? "");
  return Object.fromEntries(vocabularyCharacters(entry).flatMap(({ isHan, syllable }, index) => (
    isHan && syllable !== generated[index]?.syllable ? [[index, syllable]] : []
  )));
}

export function updateVocabularySyllable(entry: NoteEntry, index: number, value: string | undefined) {
  const generated = generatedCharacters(entry.word?.trim() ?? "")[index];
  if (!generated?.isHan || !hasPinyin(entry)) return entry;

  const overrides = { ...existingOverrides(entry) };
  if (value === undefined || (value && value === generated.syllable)) delete overrides[index];
  else overrides[index] = value;

  return { ...entry, autoPinyin: true, pinyin: undefined, pinyinOverrides: Object.keys(overrides).length ? overrides : undefined };
}

export function updateVocabularyText(entry: NoteEntry, word: string, automatically = entry.autoPinyin === true): NoteEntry {
  if (entry.word === word) return entry;
  if (!automatically) return { ...entry, word };

  const oldCharacters = Array.from(entry.word?.trim() ?? "");
  const newCharacters = Array.from(word.trim());
  const sharedLength = Math.min(oldCharacters.length, newCharacters.length);
  const shift = newCharacters.length - oldCharacters.length;
  let prefix = 0;
  let suffix = 0;
  while (prefix < sharedLength && oldCharacters[prefix] === newCharacters[prefix]) prefix++;
  while (suffix < sharedLength && oldCharacters.at(-1 - suffix) === newCharacters.at(-1 - suffix)) suffix++;

  const overrides: Record<number, string> = {};
  for (const [key, reading] of Object.entries(existingOverrides(entry))) {
    const index = Number(key);
    const fromStart = index < prefix;
    const fromEnd = index >= oldCharacters.length - suffix;
    // A repeated character can match both ends at different positions after insertion or deletion.
    if (fromStart && fromEnd && shift !== 0) continue;
    if (fromStart) overrides[index] = reading;
    else if (fromEnd) overrides[index + shift] = reading;
  }

  return { ...entry, word, autoPinyin: true, pinyin: undefined, pinyinOverrides: Object.keys(overrides).length ? overrides : undefined };
}
