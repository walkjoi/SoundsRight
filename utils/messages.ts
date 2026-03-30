export type TTSRequest = {
  type: "TTS_REQUEST";
  text: string;
  rate: string;
};

export type TTSResponse = {
  type: "TTS_AUDIO";
  audioData: number[];
};

export type TTSError = {
  type: "TTS_ERROR";
  error: string;
};

export type PlaySelectionCommand = {
  type: "PLAY_SELECTION";
};

export type DictRequest = {
  type: "DICT_REQUEST";
  word: string;
};

export type DictionaryMeaning = {
  partOfSpeech: string;
  definitions: Array<{
    definition: string;
    example?: string;
  }>;
};

export type DictionaryResult = {
  word: string;
  phonetic: string;
  audioUrl: string | null;
  meanings: DictionaryMeaning[];
};

export type DictResult = {
  type: "DICT_RESULT";
  data: DictionaryResult;
};

export type DictError = {
  type: "DICT_ERROR";
  error: string;
};

export type Message =
  | TTSRequest
  | TTSResponse
  | TTSError
  | PlaySelectionCommand
  | DictRequest
  | DictResult
  | DictError;
