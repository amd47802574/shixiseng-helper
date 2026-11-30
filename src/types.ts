export type JobStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'delivering'
  | 'success'
  | 'failed'
  | 'skipped'
  | 'delivered'
  | 'error'

export interface ResumeOption {
  resume_name?: string
  group_uuid: string
  stype: string
  deliver_able?: boolean | number | string
  zh_score?: number
  en_score?: number
  [key: string]: unknown
}

export interface DeliverOptions {
  resume?: ResumeOption[]
  report_time?: string
  internship_time?: string
  days?: string | number
  can_deliver?: boolean | number | string
  intention_completed?: boolean
  tip_text?: string
  prefix_url?: string
  jump?: string
  [key: string]: unknown
}

export interface JobDetail {
  uuid?: string
  iname?: string
  cname?: string
  city?: string
  degree?: string
  day?: string | number
  month?: string | number
  minsal?: string | number
  maxsal?: string | number
  salary_desc?: string
  refresh?: string
  endtime?: string
  delivered?: string
  delivered_num?: number
  intern_status?: string
  overdue?: number
  info?: string
  job_requirements?: string
  scale?: string
  industry?: string
  ftype?: string
  job_label?: unknown
  address?: string
  attraction?: string[]
  company_status?: string
  [key: string]: unknown
}

export interface JobItem {
  uuid: string
  link: string
  title: string
  company: string
  city: string
  degree: string
  salary: string
  day: string
  month: string
  tags: string[]
  score: number
  status: JobStatus
  message: string
  selected: boolean
  order: number
  detail?: JobDetail
  appliedAt?: number
  hydrating?: boolean
  aiResult?: { score: number; reason: string; gaps: string[]; resume: string; jobText: string }
  aiMatching?: boolean
  aiMatchError?: string
  aiCached?: boolean
}

export interface FilterConfig {
  include: string
  exclude: string
  cities: string
  degrees: string
  minSalary: number
  minDays: number
  minMonths: number
  excludeDelivered: boolean
}

export interface MatchConfig {
  enabled: boolean
  keywords: string
  resume: string
  minScore: number
  aiEnabled: boolean
  customRule: string
}

export interface Config {
  groupUuid: string
  stype: string
  reportTime: string
  internshipTime: string
  days: string
  interval: number
  maxPerRun: number
  autoApply: boolean
  autoNextPage: boolean
  filters: FilterConfig
  match: MatchConfig
}

export type LogLevel = 'info' | 'success' | 'warn' | 'error'

export interface LogEntry {
  id: number
  time: number
  level: LogLevel
  text: string
}

export interface Stats {
  date: string
  scanned: number
  delivered: number
  failed: number
  skipped: number
}

export interface ToastItem {
  id: number
  type: 'success' | 'error' | 'info'
  text: string
}

export interface UpdateInfo {
  current: string
  latest: string
  hasUpdate: boolean
  releaseUrl: string
  downloadUrl: string
  notes?: string
  checkedAt: number
}
