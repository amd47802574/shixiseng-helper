export function matchingJobText(job: { title: string; tags: string[]; detail?: { info?: string; job_requirements?: string } }): string {
  return [job.title, job.tags.join('、'), job.detail?.info?.trim(), job.detail?.job_requirements?.trim()].filter(Boolean).join('\n').slice(0, 10000)
}

export interface StoredAiMatch { score: number; reason: string; gaps: string[]; resume: string; jobText: string }
export function resolveMatchScore(localScore: number, aiResult: StoredAiMatch | undefined, resume: string, jobText: string): number {
  return aiResult && aiResult.resume === resume && aiResult.jobText === jobText ? aiResult.score : localScore
}
