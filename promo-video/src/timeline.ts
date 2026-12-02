// Scene boundaries in seconds, cut in the pauses of public/voiceover.mp3 (found with ffmpeg silencedetect).
export const VOICE_SECONDS = 92.64;
export const END_SECONDS = 95;

export const SCENES = {
  hook: { start: 0, end: 4.6 },
  rise: { start: 4.6, end: 15.2 },
  problem: { start: 15.2, end: 27.5 },
  reframe: { start: 27.5, end: 33.6 },
  reveal: { start: 33.6, end: 38.7 },
  how: { start: 38.7, end: 52.7 },
  verify: { start: 52.7, end: 62.4 },
  trust: { start: 62.4, end: 77.2 },
  lanes: { start: 77.2, end: 81.7 },
  cta: { start: 81.7, end: END_SECONDS },
} as const;

export type SceneName = keyof typeof SCENES;

/** Moments inside the narration, in absolute seconds, that visuals hit on. */
export const CUE = {
  knocking: 2.4,
  verbs: 5.4,
  trafficLine: 10.9,
  attacker: 15.8,
  captcha: 19.5,
  blocks: 20.4,
  deadEnds: 21.1,
  stuck: 22.5,
  bots: 24.6,
  notBot: 28.1,
  user: 30.4,
  yourUser: 31.9,
  brand: 34.1,
  tagline: 35.6,
  sign: 39.2,
  register: 44.9,
  oneTx: 50.2,
  checkSig: 53.2,
  checkChain: 55.6,
  checkReplay: 58.2,
  through: 59.6,
  noCaptcha: 61.0,
  accountability: 62.9,
  privacy: 66.6,
  revoke: 70.2,
  stops: 74.4,
  humansLane: 77.6,
  agentsLane: 79.4,
  liveToday: 82.2,
  url: 83.6,
  finale: 89.0,
} as const;
