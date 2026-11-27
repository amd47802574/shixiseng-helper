import type { JobItem } from '@/types'

export function cleanText(value: string | null | undefined): string {
  if (!value) return ''
  return decodeEntities(value)
    .replace(/&#x[0-9a-fA-F]+;?/g, '')
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

export function splitTokens(value: string): string[] {
  return value
    .split(/[,，、;；\s|/]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

export function parseSalary(job: Pick<JobItem, 'salary' | 'detail'>): number {
  if (job.detail) {
    const min = Number.parseFloat(String(job.detail.minsal ?? ''))
    const max = Number.parseFloat(String(job.detail.maxsal ?? ''))
    if (Number.isFinite(min) || Number.isFinite(max)) {
      const values = [min, max].filter((n) => Number.isFinite(n))
      return values.reduce((a, b) => a + b, 0) / values.length
    }
  }
  const matched = String(job.salary || '').match(/\d+(?:\.\d+)?/g)
  if (!matched) return 0
  const values = matched.map(Number).filter((n) => Number.isFinite(n))
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
}

export function parseNumber(value: unknown, fallback = 0): number {
  const n = Number.parseFloat(String(value ?? ''))
  return Number.isFinite(n) ? n : fallback
}

export function formatSalary(job: JobItem): string {
  if (job.detail?.salary_desc) return String(job.detail.salary_desc)
  const min = job.detail?.minsal
  const max = job.detail?.maxsal
  if (min && max && String(min) !== String(max)) return `${min}-${max}元/天`
  if (min || max) return `${min || max}元/天`
  return job.salary || '薪资面议'
}

export function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return `${Math.floor(diff / 86_400_000)} 天前`
}

export function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function scoreJob(job: JobItem, keywordsText: string, resumeText: string): number {
  const keywords = splitTokens(keywordsText)
  if (!keywords.length) return 0
  const title = `${job.title} ${job.company}`.toLowerCase()
  const labels = job.tags.join(' ').toLowerCase()
  const body = `${title} ${labels} ${String(job.detail?.info || '')} ${String(job.detail?.job_requirements || '')} ${resumeText}`.toLowerCase()
  let hit = 0
  let total = 0
  for (const keyword of keywords) {
    total += 3
    if (title.includes(keyword)) hit += 3
    else if (labels.includes(keyword)) hit += 2
    else if (body.includes(keyword)) hit += 1
  }
  if (!total) return 0
  return Math.min(100, Math.round((hit / total) * 100))
}
