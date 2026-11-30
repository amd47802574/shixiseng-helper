export type MatcherMessage = { type: 'sxs:ai-match'; resume: string; job: string; jobId?: string; force?: boolean }
export type MatcherReply = { result?: { score: number; reason: string; gaps: string[] }; cached?: boolean; error?: string }

export function requestMatch(message: MatcherMessage, send: (message: MatcherMessage) => Promise<MatcherReply>): Promise<MatcherReply> {
  if (message.type !== 'sxs:ai-match' || !message.resume.trim() || !message.job.trim()) throw new Error('缺少简历摘要或岗位信息')
  return send(message)
}

export async function hasProviderAccess(hostname: string, contains: (origins: string[]) => Promise<boolean>): Promise<boolean> {
  if (!hostname || hostname.includes('/') || hostname.includes('@')) return false
  return contains(['https://' + hostname + '/*'])
}
