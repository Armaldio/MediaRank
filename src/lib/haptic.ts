/** A short buzz. Android only: iOS has no vibration API for the web. */
export const haptic = (pattern: number | number[] = 12) => void navigator.vibrate?.(pattern)
