// Every on-screen moment is keyed to a measured word time from the voice track
// (ElevenLabs Scribe alignment of public/v2/voice.mp3, checked against ffmpeg silencedetect).
import data from "./words.json";

/** The voice starts this many seconds into the video, so the first frame is not mid-word. */
export const VOICE_OFFSET = 0.4;
export const END_SECONDS = 60;
/** First kick of the music drop (measured), and its beat length. It lands on "AgentLane". */
export const MUSIC_DROP = 17.3;
export const BEAT = 0.6;

export interface Word {
  text: string;
  start: number;
  end: number;
}

export const WORDS: Word[] = data.words
  .filter((w) => w.type === "word" && !w.text.startsWith("["))
  .map((w) => ({ text: w.text, start: w.start + VOICE_OFFSET, end: w.end + VOICE_OFFSET }));

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "");

function find(phrase: string, nth: number): [number, number] {
  const target = phrase.split(/\s+/).map(norm);
  let seen = 0;
  for (let i = 0; i + target.length <= WORDS.length; i++) {
    if (target.every((t, j) => norm(WORDS[i + j].text) === t)) {
      seen++;
      if (seen === nth) return [i, i + target.length - 1];
    }
  }
  throw new Error(`Phrase not in narration: "${phrase}" (#${nth})`);
}

/** Absolute time (s) the phrase starts being spoken. Fails the render if the phrase is missing. */
export const cue = (phrase: string, nth = 1): number => WORDS[find(phrase, nth)[0]].start;
/** Absolute time (s) the phrase finishes. */
export const cueEnd = (phrase: string, nth = 1): number => WORDS[find(phrase, nth)[1]].end;

/** Scene boundaries, cut just before the first word of each beat. */
export const SCENE = {
  hook: [0, cue("Traffic") - 0.25],
  why: [cue("Traffic") - 0.25, cue("Meet") - 0.25],
  reveal: [cue("Meet") - 0.25, cue("Your wallet") - 0.25],
  register: [cue("Your wallet") - 0.25, cue("From then on") - 0.25],
  signed: [cue("From then on") - 0.25, cue("The site checks") - 0.25],
  verify: [cue("The site checks") - 0.25, cue("Humans") - 0.25],
  lanes: [cue("Humans") - 0.25, cue("Sites only") - 0.25],
  trust: [cue("Sites only") - 0.25, cue("It's live") - 0.25],
  cta: [cue("It's live") - 0.25, END_SECONDS],
} as const satisfies Record<string, readonly [number, number]>;

export type SceneKey = keyof typeof SCENE;
