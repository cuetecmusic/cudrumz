export function encodeStereoPcmWav(
  leftInput: Float32Array,
  rightInput: Float32Array,
  sampleRate: number,
  startFrame = 0,
  frameCount = Math.max(0, leftInput.length - startFrame)
): Blob {
  const safeFrames = Math.max(0, Math.min(frameCount, leftInput.length - startFrame));
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataByteLength = safeFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true); // Bits per sample

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  // Scan peak for safe clip protection without altering dynamics below 0.96
  let peak = 0;
  for (let i = 0; i < safeFrames; i++) {
    const idx = startFrame + i;
    const absL = Math.abs(leftInput[idx]);
    const absR = Math.abs(rightInput[idx]);
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }
  const scale = peak > 0.96 ? 0.95 / peak : 1;

  // Tiny 12-sample (~0.25ms) edge de-click so standalone playback never pops at start/EOF
  const fadeEdge = Math.min(12, Math.floor(safeFrames / 8));
  const fadeStartNeeded =
    fadeEdge > 1 &&
    (Math.abs(leftInput[startFrame]) * scale > 0.004 ||
      Math.abs(rightInput[startFrame]) * scale > 0.004);

  let offset = 44;
  for (let i = 0; i < safeFrames; i++) {
    const idx = startFrame + i;
    let env = scale;
    if (fadeStartNeeded && i < fadeEdge) {
      env *= i / fadeEdge;
    } else if (fadeEdge > 1 && i >= safeFrames - fadeEdge) {
      env *= (safeFrames - 1 - i) / fadeEdge;
    }

    const l = Math.max(-1, Math.min(1, leftInput[idx] * env));
    const r = Math.max(-1, Math.min(1, rightInput[idx] * env));

    view.setInt16(offset, l < 0 ? Math.round(l * 0x8000) : Math.round(l * 0x7fff), true);
    view.setInt16(offset + 2, r < 0 ? Math.round(r * 0x8000) : Math.round(r * 0x7fff), true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
