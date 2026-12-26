// One question as one sound file: the question, time to answer, the answer, a short rest. In one
// file it keeps playing when the phone is locked, where timers between two files would stop. Pure.

type Sound = { rate: number; data: Uint8Array };

export type Track = {
  file: Blob;
  /** Seconds from the start. */
  questionEnds: number;
  answerStarts: number;
};

/** Seconds of silence after the answer. */
const REST = 1.5;
const HEAD = 44;

/** Our own recordings: a 44-byte head, then 16-bit sound with one channel. Null for anything else. */
export function readSound(file: ArrayBuffer): Sound | null {
  if (file.byteLength <= HEAD) return null;
  const view = new DataView(file);
  const word = (at: number) => String.fromCharCode(...new Uint8Array(file, at, 4));
  if (word(0) !== "RIFF" || word(8) !== "WAVE" || word(36) !== "data") return null;
  if (view.getUint16(20, true) !== 1 || view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16) return null;
  const size = Math.min(view.getUint32(40, true), file.byteLength - HEAD);
  return { rate: view.getUint32(24, true), data: new Uint8Array(file, HEAD, size - (size % 2)) };
}

function head(rate: number, size: number): ArrayBuffer {
  const file = new ArrayBuffer(HEAD);
  const view = new DataView(file);
  const word = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  view.setUint32(4, 36 + size, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, "data");
  view.setUint32(40, size, true);
  return file;
}

/** `pause` is the time to answer, in seconds. Null when the two recordings don't fit together. */
export function makeTrack(question: ArrayBuffer, answer: ArrayBuffer, pause: number): Track | null {
  const q = readSound(question);
  const a = readSound(answer);
  if (!q || !a || q.rate !== a.rate) return null;
  const silence = (seconds: number) => new Uint8Array(Math.round(seconds * q.rate) * 2);
  const parts = [q.data, silence(pause), a.data, silence(REST)];
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const questionEnds = q.data.length / (q.rate * 2);
  return {
    file: new Blob([head(q.rate, size), ...(parts as Uint8Array<ArrayBuffer>[])], { type: "audio/wav" }),
    questionEnds,
    answerStarts: questionEnds + pause,
  };
}
