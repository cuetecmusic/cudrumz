export const PORTRAIT_ROTATION_MEDIA_QUERY =
  '(orientation: portrait) and (max-width: 1023px), (orientation: portrait) and (pointer: coarse) and (max-width: 1180px)';

export function isStagePortraitRotated(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(PORTRAIT_ROTATION_MEDIA_QUERY).matches;
}
