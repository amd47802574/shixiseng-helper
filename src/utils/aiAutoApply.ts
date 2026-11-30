export interface AiAutoWaitOptions {
  pending: () => boolean
  active: () => boolean
  pump: () => void
  pause?: (milliseconds: number) => Promise<void>
}

export async function waitForAiBeforeAutoApply(options: AiAutoWaitOptions): Promise<void> {
  const pause = options.pause ?? (milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)))
  while (options.active() && options.pending()) {
    options.pump()
    if (options.active() && options.pending()) await pause(100)
  }
}
