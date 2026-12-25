// Puts WAV recordings together. Pure.

type Format = { channels: number; rate: number; bits: number };

/** The sound in a WAV file. Null when it isn't plain PCM. */
function read(file: Buffer): { format: Format; data: Buffer } | null {
  if (file.length < 12 || file.toString("latin1", 0, 4) !== "RIFF" || file.toString("latin1", 8, 12) !== "WAVE") return null;
  let format: Format | null = null;
  for (let at = 12; at + 8 <= file.length; ) {
    const name = file.toString("latin1", at, at + 4);
    const size = file.readUInt32LE(at + 4);
    const start = at + 8;
    if (name === "fmt " && start + 16 <= file.length) {
      const kind = file.readUInt16LE(start);
      // 0xfffe: "see further down", which is PCM for everything we get.
      if (kind !== 1 && kind !== 0xfffe) return null;
      format = {
        channels: file.readUInt16LE(start + 2),
        rate: file.readUInt32LE(start + 4),
        bits: file.readUInt16LE(start + 14),
      };
    }
    // A recording sent while it is made can't know its size and says something huge instead.
    if (name === "data") return format && { format, data: file.subarray(start, Math.min(file.length, start + size)) };
    at = start + size + (size % 2);
  }
  return null;
}

/** One file with all the recordings after each other, and with the right sizes: Safari insists on those. */
export function joinWav(files: readonly Buffer[]): Buffer | null {
  const parts = files.map(read);
  const first = parts[0]?.format;
  if (!first || !first.channels || !first.rate || !first.bits) return null;
  const same = parts.every(
    (p) => p && p.format.rate === first.rate && p.format.channels === first.channels && p.format.bits === first.bits,
  );
  if (!same) return null;
  const frame = (first.channels * first.bits) / 8;
  const data = Buffer.concat(parts.map((p) => p!.data.subarray(0, p!.data.length - (p!.data.length % frame))));
  if (data.length === 0) return null;

  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8, "latin1");
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(first.channels, 22);
  head.writeUInt32LE(first.rate, 24);
  head.writeUInt32LE(first.rate * frame, 28);
  head.writeUInt16LE(frame, 32);
  head.writeUInt16LE(first.bits, 34);
  head.write("data", 36, "latin1");
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** Cuts a text into pieces of at most `max` characters, where a speaker would stop. */
export function speechPieces(text: string, max: number): string[] {
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const part = rest.slice(0, max);
    const cut = [/^[\s\S]*[.?!](?=\s)/, /^[\s\S]*[,;:](?=\s)/, /^[\s\S]*(?=\s)/]
      .map((r) => r.exec(part)?.[0].length ?? 0)
      // Not a tiny first piece.
      .find((n) => n > max / 4);
    pieces.push(rest.slice(0, cut || max).trim());
    rest = rest.slice(cut || max).trim();
  }
  return rest ? [...pieces, rest] : pieces;
}
