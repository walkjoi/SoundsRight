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

export type Message = TTSRequest | TTSResponse | TTSError | PlaySelectionCommand;
