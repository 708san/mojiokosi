export function preferredRecordingMime(isTypeSupported = type => MediaRecorder.isTypeSupported(type)) {
  return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(isTypeSupported) || '';
}
export function recordingExtension(mime) {
  return mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
}
