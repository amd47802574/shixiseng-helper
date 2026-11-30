import type { AiResult } from '@/utils/aiProvider'
export interface CachedAiMatch extends AiResult { updatedAt: number }
export const AI_MATCH_CACHE_KEY = 'aiMatchCache'
export const AI_MATCH_CACHE_LIMIT = 500
export type CacheRead = () => Promise<Record<string, CachedAiMatch> | undefined>
export type CacheWrite = (value: Record<string, CachedAiMatch>) => Promise<void>
export async function matchCacheKey(parts: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(parts)))
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
}
export function createMatchCache(get: CacheRead, set: CacheWrite, limit = AI_MATCH_CACHE_LIMIT) {
  type Reply = { result: AiResult; cached: boolean }
  const pending = new Map<string, Promise<Reply>>()
  let writes = Promise.resolve()
  return async (key: string, compute: () => Promise<AiResult>, force = false): Promise<Reply> => {
    const existing = pending.get(key)
    if (existing) return existing
    const task = (async (): Promise<Reply> => {
      const saved = !force ? (await get().catch(() => undefined))?.[key] : undefined
      if (saved) return { result: { score: saved.score, reason: saved.reason, gaps: saved.gaps }, cached: true }
      const result = await compute()
      writes = writes.then(async () => {
        const values = await get() ?? {}
        const entries = Object.entries(values).filter(([k]) => k !== key)
        entries.push([key, { ...result, updatedAt: Date.now() }])
        await set(Object.fromEntries(entries.slice(-limit)))
      }).catch(() => {})
      await writes
      return { result, cached: false }
    })()
    pending.set(key, task)
    try { return await task } finally { pending.delete(key) }
  }
}
