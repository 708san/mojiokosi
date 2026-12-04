export const SAMPLE_RATE = 16000;
export const CHUNK_SECONDS = 25;
export const MAX_DECODE_SECONDS = 45 * 60;
export function stamp(sec) {
  const x = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(x / 3600)).padStart(2,'0')}:${String(Math.floor(x / 60) % 60).padStart(2,'0')}:${String(x % 60).padStart(2,'0')}`;
}
export function segments(length, rate = SAMPLE_RATE, seconds = CHUNK_SECONDS) {
  if (!Number.isSafeInteger(length) || length < 0 || !(rate > 0) || !(seconds > 0)) throw new Error('Invalid audio duration');
  const size = Math.floor(rate * seconds);
  if (!size) throw new Error('Invalid chunk size');
  const out = [];
  for (let start = 0; start < length; start += size) out.push({start,end:Math.min(start + size,length),at:start / rate});
  return out;
}
export function linesAsText(records) {
  return records.map(r => `[${stamp(r.at)}] ${r.text.trim()}`).join('\n');
}
export function safeName(name) {
  return name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,150);
}
