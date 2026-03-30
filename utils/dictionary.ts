import type { DictionaryResult } from "./messages";

const DICT_API_BASE = "https://api.dictionaryapi.dev/api/v2/entries/en";

interface DictApiPhonetic {
  text?: string;
  audio?: string;
}

interface DictApiDefinition {
  definition: string;
  example?: string;
}

interface DictApiMeaning {
  partOfSpeech: string;
  definitions: DictApiDefinition[];
}

interface DictApiEntry {
  word: string;
  phonetic?: string;
  phonetics?: DictApiPhonetic[];
  meanings?: DictApiMeaning[];
}

export async function fetchDictionary(word: string): Promise<DictionaryResult | null> {
  const url = `${DICT_API_BASE}/${encodeURIComponent(word.toLowerCase())}`;

  const response = await fetch(url);
  if (!response.ok) return null;

  const entries: DictApiEntry[] = await response.json();
  const entry = entries[0];
  if (!entry) return null;

  // Find best phonetic text and audio URL
  let phonetic = entry.phonetic || "";
  let audioUrl: string | null = null;

  if (entry.phonetics) {
    for (const p of entry.phonetics) {
      if (p.text && !phonetic) phonetic = p.text;
      if (p.audio && !audioUrl) audioUrl = p.audio;
    }
  }

  // Extract meanings (max 2)
  const meanings = (entry.meanings || []).slice(0, 2).map((m) => ({
    partOfSpeech: m.partOfSpeech,
    definitions: m.definitions.slice(0, 1).map((d) => ({
      definition: d.definition,
      example: d.example,
    })),
  }));

  if (meanings.length === 0) return null;

  return { word: entry.word, phonetic, audioUrl, meanings };
}
