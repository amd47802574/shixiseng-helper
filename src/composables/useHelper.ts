import { computed, reactive, toRaw, watch } from 'vue'
import { browser } from 'wxt/browser'
import { requestMatch } from '@/utils/aiMatcherBridge'
import { waitForAiBeforeAutoApply } from '@/utils/aiAutoApply'
import { AI_PROVIDER_KEY, AI_CUSTOM_RULE_KEY } from '@/utils/aiProviderStorage'
import type {
  Config,
  DeliverOptions,
  JobDetail,
  JobItem,
  JobStatus,
  LogEntry,
  LogLevel,
  ResumeOption,
  Stats,
  ToastItem,
  UpdateInfo,
} from '@/types'
import { ApiError, getDeliverOptions, getInternDetail, postDeliver } from '@/utils/api'
import {
  CACHE_KEY,
  PANEL_KEY,
  STATS_KEY,
  UPDATE_KEY,
  VISITED_KEY,
  defaultConfig,
  loadConfig,
  saveConfig,
} from '@/utils/config'
import { cleanText, parseNumber, parseSalary, scoreJob, splitTokens, todayKey } from '@/utils/format'

import { matchingJobText, resolveMatchScore } from '@/utils/matchScore'

function currentMatchScore(job: JobItem) {
  const { aiEnabled, keywords, resume } = state.config.match
  const local = scoreJob(job, keywords, resume)
  return aiEnabled && job.aiResult ? resolveMatchScore(local, job.aiResult, resume.trim(), matchingJobText(job)) : local
}

type PageKind = 'list' | 'detail' | 'other'
type StatusFilter = 'all' | 'ready' | 'applied' | 'failed'

interface CachedDetail {
  t: number
  d: JobDetail
}

const CACHE_TTL = 6 * 60 * 60 * 1000
const MAX_LOG = 300
const UPDATE_MANIFEST = 'https://raw.githubusercontent.com/amd47802574/shixiseng-helper/main/package.json'
const UPDATE_API = 'https://api.github.com/repos/amd47802574/shixiseng-helper/releases/latest'
const UPDATE_TAGS_API = 'https://api.github.com/repos/amd47802574/shixiseng-helper/tags?per_page=1'
const UPDATE_RELEASES_PAGE = 'https://github.com/amd47802574/shixiseng-helper/releases'
const UPDATE_CHECK_INTERVAL = 6 * 60 * 60 * 1000

const state = reactive({
  ready: false,
  panelOpen: false,
  tab: 'jobs' as 'jobs' | 'settings' | 'logs',
  jobs: [] as JobItem[],
  selectedJob: null as JobItem | null,
  detailOpen: false,
  scanning: false,
  running: false,
  runDone: 0,
  runTotal: 0,
  pageKind: 'other' as PageKind,
  pageKey: '',
  config: loadConfig() as Config,
  stats: { date: todayKey(), scanned: 0, delivered: 0, failed: 0, skipped: 0 } as Stats,
  logs: [] as LogEntry[],
  toasts: [] as ToastItem[],
  deliverOptions: null as DeliverOptions | null,
  resumeOptions: [] as ResumeOption[],
  optionsLoading: false,
  loginRequired: false,
  updateChecking: false,
  updateOpen: false,
  updateInfo: null as UpdateInfo | null,
  updateError: '',
  lastScanAt: 0,
  statusFilter: 'all' as StatusFilter,
  keywordQuery: '',
  autoPageCount: 0,
  siteKeyword: '',
  optionDefaults: { report_time: '', internship_time: '', days: '' },
})

let initialized = false
let observer: MutationObserver | null = null
let scanTimer: number | null = null
let autoTimer: number | null = null
let autoScheduleRevision = 0
let activeHydrators = 0
let hydrateQueue: string[] = []
let detailCache: Record<string, CachedDetail> = {}
let toastId = 1
let logId = 1
let stopRequested = false
let autoRunActive = false
let autoPageTimer: number | null = null
let lastUrlKeyword = ''
const autoRunKeys = new Set<string>()

const DEFAULT_REPORT_TIMES = ['一周内', '1周内', '一个月内', '随时到岗']
const DEFAULT_INTERNSHIP_TIMES = ['3个月以内', '3-6个月', '6个月以上', '能长期实习']
const DEFAULT_DAYS = ['1', '2', '3', '4', '5']

export { state }
export const DEFAULT_OPTIONS = {
  reportTimes: DEFAULT_REPORT_TIMES,
  internshipTimes: DEFAULT_INTERNSHIP_TIMES,
  days: DEFAULT_DAYS,
}

export const selectedCount = computed(
  () => state.jobs.filter((job) => job.selected && matchJob(job).pass).length,
)
export const readyCount = computed(() => eligibleJobs().length)
export const successCount = computed(
  () => state.jobs.filter((job) => job.status === 'success' || job.status === 'delivered').length,
)

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitInterval(ms: number) {
  const end = Date.now() + ms
  while (Date.now() < end && !stopRequested) {
    await sleep(Math.min(200, Math.max(0, end - Date.now())))
  }
}

function detectPageKind(): PageKind {
  if (/^\/intern\/[^/?#]+/.test(location.pathname)) return 'detail'
  if (location.pathname.includes('/interns')) return 'list'
  return 'other'
}

function uuidFromUrl(): string {
  const match = location.pathname.match(/^\/intern\/([^/?#]+)/)
  return match?.[1] || ''
}

function activePageNumber(): string {
  const el = document.querySelector('.pagination-wrap .el-pager li.active')
  return el?.textContent?.trim() || '1'
}

function makePageKey(): string {
  return location.origin + location.pathname + location.search + '#' + activePageNumber()
}

function cardUuid(card: HTMLElement): string {
  return card.getAttribute('data-intern-id') || card.dataset.internId || ''
}

function textOf(root: ParentNode, selector: string): string {
  const el = root.querySelector(selector)
  return cleanText(el?.getAttribute('title') || el?.textContent)
}

function detailTags(detail: JobDetail): string[] {
  const tags: string[] = []
  if (Array.isArray(detail.job_label)) {
    for (const item of detail.job_label) {
      if (typeof item === 'string' && item.trim()) tags.push(item.trim())
      else if (item && typeof item === 'object') {
        const label = (item as any).name || (item as any).title || (item as any).label
        if (label) tags.push(String(label))
      }
    }
  }
  if (Array.isArray(detail.attraction)) {
    for (const item of detail.attraction) if (item) tags.push(String(item))
  }
  return Array.from(new Set(tags.filter(Boolean))).slice(0, 8)
}

function compactDetail(detail: JobDetail): JobDetail {
  const keys = [
    'uuid',
    'iname',
    'cname',
    'city',
    'degree',
    'day',
    'month',
    'minsal',
    'maxsal',
    'salary_desc',
    'refresh',
    'endtime',
    'delivered',
    'delivered_num',
    'intern_status',
    'overdue',
    'info',
    'job_requirements',
    'scale',
    'industry',
    'ftype',
    'job_label',
    'address',
    'attraction',
    'company_status',
  ]
  const result: Record<string, unknown> = {}
  for (const key of keys) if (detail[key] !== undefined) result[key] = detail[key]
  return result as JobDetail
}

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Record<string, CachedDetail>) : {}
    const now = Date.now()
    detailCache = {}
    for (const [uuid, item] of Object.entries(parsed)) {
      if (item && item.d && now - item.t < CACHE_TTL) detailCache[uuid] = item
    }
  } catch {
    detailCache = {}
  }
}

function cacheDetail(uuid: string, detail: JobDetail) {
  detailCache[uuid] = { t: Date.now(), d: compactDetail(detail) }
  const entries = Object.entries(detailCache)
  if (entries.length > 120) {
    entries.sort((a, b) => b[1].t - a[1].t)
    detailCache = Object.fromEntries(entries.slice(0, 100))
  }
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(detailCache))
  } catch {}
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    const parsed = raw ? (JSON.parse(raw) as Stats) : null
    if (parsed && parsed.date === todayKey()) {
      state.stats = { ...parsed }
      return
    }
  } catch {}
  state.stats = { date: todayKey(), scanned: 0, delivered: 0, failed: 0, skipped: 0 }
}

function saveStats() {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(state.stats))
  } catch {}
}

function bumpStat(key: 'scanned' | 'delivered' | 'failed' | 'skipped', delta = 1) {
  if (state.stats.date !== todayKey()) {
    state.stats = { date: todayKey(), scanned: 0, delivered: 0, failed: 0, skipped: 0 }
  }
  state.stats[key] += delta
  saveStats()
}

export function log(level: LogLevel, text: string) {
  state.logs.unshift({ id: logId++, time: Date.now(), level, text })
  if (state.logs.length > MAX_LOG) state.logs.length = MAX_LOG
}

export function showToast(type: ToastItem['type'], text: string) {
  const id = toastId++
  state.toasts.push({ id, type, text })
  window.setTimeout(() => {
    const index = state.toasts.findIndex((item) => item.id === id)
    if (index >= 0) state.toasts.splice(index, 1)
  }, 3200)
}

function blankJob(uuid: string, order: number): JobItem {
  return {
    uuid,
    link: 'https://www.shixiseng.com/intern/' + uuid,
    title: '职位 ' + uuid.slice(-6),
    company: '',
    city: '',
    degree: '',
    salary: '',
    day: '',
    month: '',
    tags: [],
    score: 0,
    status: 'idle',
    message: '',
    selected: false,
    order,
  }
}

function cardToJob(uuid: string, card: HTMLElement, order: number): JobItem {
  const job = blankJob(uuid, order)
  const titleEl = card.querySelector('a.title')
  const companyEl = card.querySelector('.intern-detail__company a.title')
  job.title = cleanText(titleEl?.getAttribute('title') || titleEl?.textContent) || job.title
  job.company = cleanText(companyEl?.getAttribute('title') || companyEl?.textContent)
  job.city = textOf(card, '.city')
  job.salary = textOf(card, '.day')
  job.tags = Array.from(card.querySelectorAll('.intern-label'))
    .map((el) => cleanText(el.getAttribute('title') || el.textContent))
    .filter(Boolean)
  return job
}

function updateFromCard(job: JobItem, card: HTMLElement) {
  const companyEl = card.querySelector('.intern-detail__company a.title')
  if (!job.company) job.company = cleanText(companyEl?.getAttribute('title') || companyEl?.textContent)
  if (!job.city) job.city = textOf(card, '.city')
  if (!job.salary) job.salary = textOf(card, '.day')
  if (!job.tags.length) {
    job.tags = Array.from(card.querySelectorAll('.intern-label'))
      .map((el) => cleanText(el.getAttribute('title') || el.textContent))
      .filter(Boolean)
  }
}

function applyDetail(job: JobItem, detail: JobDetail) {
  job.detail = detail
  if (detail.iname) job.title = String(detail.iname)
  if (detail.cname) job.company = String(detail.cname)
  if (detail.city) job.city = String(detail.city)
  if (detail.degree) job.degree = String(detail.degree)
  if (detail.day !== undefined && detail.day !== null) job.day = String(detail.day)
  if (detail.month !== undefined && detail.month !== null) job.month = String(detail.month)
  const salary = detail.salary_desc || formatDetailSalary(detail)
  if (salary) job.salary = salary
  const tags = detailTags(detail)
  if (tags.length) job.tags = tags
  job.link = 'https://www.shixiseng.com/intern/' + job.uuid
}

function formatDetailSalary(detail: JobDetail): string {
  const min = detail.minsal
  const max = detail.maxsal
  if (min && max && String(min) !== String(max)) return String(min) + '-' + String(max) + '元/天'
  if (min || max) return String(min || max) + '元/天'
  return ''
}

const aiAttempts = new WeakMap<JobItem, string>()
let aiActive = 0
let aiRevision = 0
let aiConfigured: boolean | undefined
let aiConfigEvent = 0

function autoApplyAiPending(jobs: JobItem[]) {
  const resume = state.config.match.resume.trim()
  if (!state.config.match.aiEnabled || !resume || aiConfigured === false) return false
  return jobs.some(job => job.status === 'ready' && job.detail && (
    aiConfigured === undefined || job.aiMatching ||
    aiAttempts.get(job) !== JSON.stringify([aiRevision, resume, matchingJobText(job)])
  ))
}

function pumpAiMatches() {
  const resume = state.config.match.resume.trim()
  if (!state.config.match.aiEnabled || !aiConfigured || !resume) return
  for (const job of state.jobs) {
    if (aiActive >= 2) break
    if (!job.detail || job.aiMatching) continue
    const key = JSON.stringify([aiRevision, resume, matchingJobText(job)])
    if (aiAttempts.get(job) === key) continue
    void analyzeAiJob(job)
  }
}

export async function analyzeAiJob(job: JobItem, force = false) {
  const resume = state.config.match.resume.trim()
  if (!job.detail || !resume || job.aiMatching || aiActive >= 2) return
  if (!force && (!state.config.match.aiEnabled || !aiConfigured)) return
  const text = matchingJobText(job)
  const revision = aiRevision
  const key = JSON.stringify([revision, resume, text])
  aiAttempts.set(job, key)
  aiActive++
  job.aiMatching = true
  job.aiMatchError = ''
  const isCurrent = () => revision === aiRevision && state.jobs.includes(job) &&
    state.config.match.resume.trim() === resume && matchingJobText(job) === text &&
    (force || state.config.match.aiEnabled)
  try {
    const reply = await requestMatch({ type: 'sxs:ai-match', jobId: job.uuid, resume: resume.slice(0, 12000), job: text, force }, message => browser.runtime.sendMessage(message))
    if (!reply?.result) throw new Error(reply?.error || 'AI 分析未返回结果')
    if (isCurrent()) {
      job.aiResult = { ...reply.result, resume, jobText: text }
      job.aiCached = reply.cached === true
    }
  } catch (error) {
    if (isCurrent()) job.aiMatchError = error instanceof Error ? error.message : 'AI 分析失败'
  } finally {
    job.aiMatching = false
    aiActive--
    recalcScores()
    pumpAiMatches()
  }
}

async function refreshAiConfig() {
  const event = ++aiConfigEvent
  aiConfigured = undefined
  aiRevision++
  for (const job of state.jobs) {
    job.aiResult = undefined
    job.aiCached = false
    job.aiMatchError = ''
  }
  recalcScores()
  const values = await browser.storage.local.get(AI_PROVIDER_KEY).catch(() => ({} as Record<string, unknown>))
  if (event !== aiConfigEvent) return
  aiConfigured = !!values[AI_PROVIDER_KEY]
  pumpAiMatches()
}

function recalcScores() {
  if (!state.config.match.enabled) return
  for (const job of state.jobs) {
    if (job.detail) job.score = currentMatchScore(job)
  }
}

async function hydrateJob(job: JobItem) {
  if (!job || job.detail || job.hydrating) return
  job.hydrating = true
  if (!job.detail) job.status = 'loading'
  try {
    const cached = detailCache[job.uuid]
    const detail = cached ? cached.d : await getInternDetail(job.uuid)
    if (!cached) cacheDetail(job.uuid, detail)
    applyDetail(job, detail)
    if (detail.delivered === '1') {
      job.status = 'delivered'
      job.message = '此前已投递'
    } else if (detail.overdue === 1 || detail.intern_status === '1') {
      job.status = 'skipped'
      job.message = '职位已下线'
    } else {
      job.status = 'ready'
    }
    if (state.config.match.enabled) {
      job.score = currentMatchScore(job)
    }
  } catch (error) {
    job.status = 'error'
    job.message = error instanceof ApiError ? error.message : '职位详情加载失败'
    log('warn', '加载职位失败：' + job.title + '（' + job.message + '）')
  } finally {
    job.hydrating = false
    pumpAiMatches()
  }
}

function pumpHydrate() {
  while (activeHydrators < 4 && hydrateQueue.length) {
    const uuid = hydrateQueue.shift()
    const job = state.jobs.find((item) => item.uuid === uuid)
    if (!job || job.detail || job.hydrating) continue
    activeHydrators++
    void hydrateJob(job).finally(() => {
      activeHydrators--
      pumpHydrate()
    })
  }
}

function enqueueHydrate(job: JobItem) {
  if (job.detail || job.hydrating) return
  if (!hydrateQueue.includes(job.uuid)) hydrateQueue.push(job.uuid)
  pumpHydrate()
}

export async function scanPage(force = false) {
  if (state.scanning) return
  state.scanning = true
  try {
    const kind = detectPageKind()
    const previousKey = state.pageKey
    state.pageKind = kind
    const key = makePageKey()
    if (kind === 'detail') {
      const uuid = uuidFromUrl()
      if (uuid) {
        let job = state.jobs.find((item) => item.uuid === uuid)
        if (!job) {
          job = blankJob(uuid, 0)
          if (state.config.autoApply) autoRunKeys.delete(key)
        }
        job.order = 0
        state.jobs = [job]
        enqueueHydrate(job)
      } else {
        state.jobs = []
      }
    } else if (kind === 'list') {
      const cards = Array.from(document.querySelectorAll<HTMLElement>('.intern-item[data-intern-id]'))
      const existing = new Map(state.jobs.map((job) => [job.uuid, job]))
      const seen = new Set<string>()
      const ordered: JobItem[] = []
      let created = 0
      cards.forEach((card, index) => {
        const uuid = cardUuid(card)
        if (!uuid || seen.has(uuid)) return
        seen.add(uuid)
        let job = existing.get(uuid)
        if (!job) {
          job = cardToJob(uuid, card, index)
          created++
          bumpStat('scanned')
        } else {
          updateFromCard(job, card)
          job.order = index
        }
        ordered.push(job)
      })
      state.jobs = ordered
      if (created > 0 && state.config.autoApply) autoRunKeys.delete(key)
      for (const job of ordered) enqueueHydrate(job)
    } else {
      state.jobs = []
    }
    const urlKeyword = (new URL(location.href).searchParams.get('keyword') || '').trim()
    if (previousKey !== key || urlKeyword !== lastUrlKeyword) {
      state.keywordQuery = urlKeyword
      state.siteKeyword = urlKeyword
      lastUrlKeyword = urlKeyword
    }
    state.pageKey = key
    state.lastScanAt = Date.now()
    if (force || previousKey !== key) {
      state.selectedJob = null
      state.detailOpen = false
    }
    if (kind === 'list' && !cardsAvailable()) {
      log('info', '等待职位列表加载…')
    }
  } finally {
    state.scanning = false
  }
  pumpAiMatches()
  scheduleAutoRun()
}

function cardsAvailable(): boolean {
  return !!document.querySelector('.intern-item[data-intern-id]')
}

function scheduleScan(delay = 700) {
  if (scanTimer !== null) window.clearTimeout(scanTimer)
  scanTimer = window.setTimeout(() => {
    scanTimer = null
    void scanPage()
  }, delay)
}

export function matchJob(job: JobItem): { pass: boolean; reason: string } {
  if (!job.detail) return { pass: false, reason: '加载中' }
  if (job.status === 'delivered' || job.status === 'success') {
    return { pass: false, reason: '已投递' }
  }
  if (job.status !== 'ready') return { pass: false, reason: '不可投递' }
  const haystack = (
    job.title +
    ' ' +
    job.company +
    ' ' +
    job.tags.join(' ') +
    ' ' +
    String(job.detail.info || '') +
    ' ' +
    String(job.detail.job_requirements || '')
  ).toLowerCase()
  const include = splitTokens(state.config.filters.include)
  if (include.length && !include.some((token) => haystack.includes(token))) {
    return { pass: false, reason: '不含关键词' }
  }
  const exclude = splitTokens(state.config.filters.exclude)
  if (exclude.length && exclude.some((token) => haystack.includes(token))) {
    return { pass: false, reason: '命中排除词' }
  }
  const cities = splitTokens(state.config.filters.cities)
  if (cities.length && !cities.some((token) => job.city.toLowerCase().includes(token))) {
    return { pass: false, reason: '城市不符' }
  }
  const degrees = splitTokens(state.config.filters.degrees)
  if (degrees.length && !degrees.some((token) => job.degree.toLowerCase().includes(token))) {
    return { pass: false, reason: '学历不符' }
  }
  const jobSalary = parseSalary(job)
  if (state.config.filters.minSalary > 0 && jobSalary > 0 && jobSalary < state.config.filters.minSalary) {
    return { pass: false, reason: '薪资低于筛选值' }
  }
  if (state.config.filters.minDays > 0 && parseNumber(job.day) < state.config.filters.minDays) {
    return { pass: false, reason: '每周天数不足' }
  }
  if (state.config.filters.minMonths > 0 && parseNumber(job.month) < state.config.filters.minMonths) {
    return { pass: false, reason: '实习月数不足' }
  }
  if (state.config.match.enabled) {
    const score = currentMatchScore(job)
    job.score = score
    if (state.config.match.minScore > 0 && score < state.config.match.minScore) {
      return { pass: false, reason: '匹配度不足' }
    }
  }
  return { pass: true, reason: '' }
}

export function eligibleJobs(): JobItem[] {
  return state.jobs.filter((job) => job.status === 'ready' && matchJob(job).pass)
}

export function toggleSelectAll() {
  const candidates = eligibleJobs()
  const allSelected = candidates.length > 0 && candidates.every((job) => job.selected)
  for (const job of candidates) job.selected = !allSelected
}

export function toggleJobSelected(job: JobItem) {
  if (job.status !== 'ready' || !matchJob(job).pass) return
  job.selected = !job.selected
}

function isDeliverableResume(resume: ResumeOption): boolean {
  const value = resume.deliver_able
  return value === undefined || value === true || value === 1 || value === '1'
}

function pickResume(options: DeliverOptions): ResumeOption | null {
  const list = options.resume || []
  if (!list.length) return null
  const configured = list.find((item) => item.group_uuid === state.config.groupUuid && isDeliverableResume(item))
  if (configured) return configured
  const usable = list.find((item) => isDeliverableResume(item))
  return usable || list[0] || null
}

function ensureDefaults(options: DeliverOptions) {
  state.optionDefaults = {
    report_time: String(options.report_time || ''),
    internship_time: String(options.internship_time || ''),
    days: String(options.days ?? ''),
  }
  if (!state.config.reportTime && options.report_time) state.config.reportTime = String(options.report_time)
  if (!state.config.internshipTime && options.internship_time) {
    state.config.internshipTime = String(options.internship_time)
  }
  if (!state.config.days && options.days !== undefined && options.days !== null && String(options.days) !== '') {
    state.config.days = String(options.days)
  }
  if (!state.config.groupUuid && options.resume && options.resume.length) {
    const first = options.resume.find((item) => isDeliverableResume(item)) || options.resume[0]
    if (first) {
      state.config.groupUuid = first.group_uuid
      state.config.stype = first.stype
    }
  }
}

export async function refreshDeliverOptions(uuid?: string): Promise<DeliverOptions | null> {
  if (state.optionsLoading) return null
  const target =
    uuid ||
    uuidFromUrl() ||
    state.jobs.find((job) => job.status === 'ready' || job.status === 'delivered' || job.status === 'success')?.uuid ||
    state.jobs[0]?.uuid
  if (!target) {
    showToast('info', '先扫描到职位后，再读取可用简历')
    return null
  }
  state.optionsLoading = true
  try {
    const options = await getDeliverOptions(target)
    state.deliverOptions = options
    state.resumeOptions = options.resume || []
    ensureDefaults(options)
    state.loginRequired = false
    log('success', '已读取可用简历：' + state.resumeOptions.length + ' 份')
    return options
  } catch (error) {
    if (error instanceof ApiError && error.code === 101) {
      state.loginRequired = true
      showToast('error', '请先登录实习僧账号')
      log('error', '读取简历失败：请先登录实习僧')
    } else {
      showToast('error', error instanceof Error ? error.message : '读取简历失败')
      log('error', '读取简历失败：' + (error instanceof Error ? error.message : String(error)))
    }
    return null
  } finally {
    state.optionsLoading = false
  }
}

function canDeliver(options: DeliverOptions): boolean {
  const value = options.can_deliver
  return value !== false && value !== 0 && value !== '0'
}

export async function deliverJob(job: JobItem): Promise<'success' | 'skipped' | 'failed'> {
  if (job.status === 'delivering') return 'failed'
  job.status = 'delivering'
  job.message = ''
  log('info', '投递中：' + job.title + ' · ' + job.company)
  try {
    const options = await getDeliverOptions(job.uuid)
    state.deliverOptions = options
    state.resumeOptions = options.resume || []
    ensureDefaults(options)
    if (!canDeliver(options)) {
      job.status = 'skipped'
      job.message = options.tip_text || '当前职位不可投递'
      bumpStat('skipped')
      log('warn', '跳过：' + job.title + '（' + job.message + '）')
      return 'skipped'
    }
    const resume = pickResume(options)
    if (!resume) {
      job.status = 'failed'
      job.message = '没有可用简历，请先完善简历'
      bumpStat('failed')
      log('error', '投递失败：没有可用简历')
      return 'failed'
    }
    const payload = {
      days: String(state.config.days || options.days || 1),
      group_uuid: resume.group_uuid,
      internship_time: String(state.config.internshipTime || options.internship_time || ''),
      inuuid: job.uuid,
      report_time: String(state.config.reportTime || options.report_time || ''),
      stype: resume.stype,
      position: 'pc_default',
      act: location.search.replace('?', ''),
      deliver_type: null,
    }
    await postDeliver(payload)
    job.status = 'success'
    job.appliedAt = Date.now()
    if (job.detail) job.detail.delivered = '1'
    bumpStat('delivered')
    log('success', '投递成功：' + job.title + ' · ' + job.company)
    showToast('success', '投递成功：' + job.title)
    return 'success'
  } catch (error) {
    const apiError = error instanceof ApiError ? error : null
    if (apiError && apiError.code === 101) {
      state.loginRequired = true
      job.status = 'failed'
      job.message = '请先登录实习僧账号'
      bumpStat('failed')
      log('error', '投递中止：登录状态已失效，请重新登录')
      showToast('error', '请先登录实习僧账号')
      stopRequested = true
      return 'failed'
    }
    const message = error instanceof Error ? error.message : String(error)
    job.status = 'failed'
    job.message = message
    bumpStat('failed')
    log('error', '投递失败：' + job.title + '（' + message + '）')
    showToast('error', '投递失败：' + message)
    return 'failed'
  }
}

export async function runBatch(jobs: JobItem[], fromAuto = false) {
  if (state.running) {
    showToast('info', '已有投递任务正在进行')
    return
  }
  const queue = jobs.filter((job) => job.status === 'ready')
  if (!queue.length) {
    showToast('info', '没有可投递的职位')
    return
  }
  state.running = true
  autoRunActive = fromAuto
  state.runTotal = queue.length
  state.runDone = 0
  stopRequested = false
  log('info', '开始投递，共 ' + queue.length + ' 个职位')
  try {
    for (const job of queue) {
      if (stopRequested) break
      if (fromAuto && !state.config.autoApply) {
        stopRequested = true
        break
      }
      if (job.status !== 'ready' || (fromAuto && (autoApplyAiPending([job]) || !matchJob(job).pass))) {
        state.runDone++
        continue
      }
      await deliverJob(job)
      state.runDone++
      if (state.loginRequired) break
      if (state.runDone < queue.length && !stopRequested) await waitInterval(Math.max(500, state.config.interval))
    }
  } finally {
    state.running = false
    autoRunActive = false
    if (stopRequested && !state.loginRequired) log('warn', '投递任务已停止')
    if (!state.loginRequired) log('info', '本轮投递结束：成功 ' + state.stats.delivered + '，失败 ' + state.stats.failed)
  }
}

export function stopRun() {
  stopRequested = true
  showToast('info', '正在停止投递…')
}

export async function applySelected() {
  const jobs = state.jobs.filter((job) => job.selected && job.status === 'ready' && matchJob(job).pass)
  if (!jobs.length) {
    showToast('info', '请先勾选可投递职位')
    return
  }
  await runBatch(jobs)
}

export async function applyOne(job: JobItem) {
  const result = matchJob(job)
  if (!result.pass) {
    showToast('info', result.reason || '该职位不符合筛选条件')
    return
  }
  await runBatch([job])
}

export function scheduleAutoRun() {
  const revision = ++autoScheduleRevision
  if (autoTimer !== null) {
    window.clearTimeout(autoTimer)
    autoTimer = null
  }
  if (!state.config.autoApply) {
    if (autoPageTimer !== null) {
      window.clearTimeout(autoPageTimer)
      autoPageTimer = null
    }
    if (autoRunActive && state.running && !stopRequested) {
      log('info', '自动投递已关闭，正在停止当前任务')
      stopRun()
    }
    return
  }
  autoTimer = window.setTimeout(async () => {
    autoTimer = null
    if (!state.config.autoApply || state.running || state.scanning) return
    if (state.jobs.some((job) => job.status === 'idle' || job.status === 'loading')) return
    const key = state.pageKey
    const active = () => revision === autoScheduleRevision && state.config.autoApply &&
      !state.running && !state.scanning && state.pageKey === key && !autoRunKeys.has(key) &&
      !state.jobs.some(job => job.status === 'idle' || job.status === 'loading')
    if (!active()) return
    if (autoApplyAiPending(state.jobs)) {
      log('info', '自动投递：等待本页职位 AI 匹配完成')
      await waitForAiBeforeAutoApply({ active, pending: () => autoApplyAiPending(state.jobs), pump: pumpAiMatches })
    }
    if (!active() || autoApplyAiPending(state.jobs)) return
    const candidates = eligibleJobs().slice(0, Math.max(1, state.config.maxPerRun))
    if (!candidates.length) {
      autoRunKeys.add(key)
      log('info', '自动投递：本页没有符合条件的职位')
      return
    }
    autoRunKeys.add(key)
    log('info', '自动投递：本页命中 ' + candidates.length + ' 个职位')
    await runBatch(candidates, true)
    if (state.config.autoApply && state.config.autoNextPage && !state.loginRequired && !stopRequested) {
      autoPageTimer = window.setTimeout(() => {
        autoPageTimer = null
        if (state.config.autoApply) goNextPage()
      }, 1600)
    }
  }, 900)
}

export function goNextPage() {
  const button = document.querySelector<HTMLButtonElement>('.pagination-wrap .btn-next')
  if (!button || button.disabled) {
    log('info', '自动翻页：已是最后一页')
    showToast('info', '已到最后一页')
    return false
  }
  state.autoPageCount++
  log('info', '自动翻页：第 ' + activePageNumber() + ' 页 → 下一页')
  button.click()
  window.setTimeout(() => void scanPage(true), 1800)
  return true
}

export function retryJob(job: JobItem) {
  job.detail = undefined
  job.status = 'idle'
  job.message = ''
  job.hydrating = false
  enqueueHydrate(job)
}

export async function refreshPage() {
  hydrateQueue = []
  activeHydrators = 0
  await scanPage(true)
  showToast('success', '已刷新职位列表')
}

export function searchJobs() {
  const keyword = state.keywordQuery.trim()
  const url = new URL('https://www.shixiseng.com/interns')
  if (keyword) url.searchParams.set('keyword', keyword)
  const city = state.config.filters.cities.split(/[\s,，/]+/).filter(Boolean)[0]
  if (city) url.searchParams.set('city', city)
  else url.searchParams.set('city', '全国')
  window.location.href = url.toString()
}

function normalizeVersion(value: unknown): string {
  return String(value || '').trim().replace(/^v/i, '').split('-')[0] || ''
}

function versionValue(value: string): number[] {
  return normalizeVersion(value).split('.').map((part) => Number.parseInt(part, 10) || 0)
}

function compareVersions(left: string, right: string): number {
  const a = versionValue(left)
  const b = versionValue(right)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

function updateAssetUrl(assets: unknown): string {
  if (!Array.isArray(assets)) return ''
  const edge = /Edg\//.test(navigator.userAgent)
  const preferred = edge ? [/edge.*\.zip$/i, /chrome.*\.zip$/i] : [/chrome.*\.zip$/i, /edge.*\.zip$/i]
  for (const pattern of preferred) {
    const hit = assets.find((asset) => asset && typeof asset === 'object' && pattern.test(String((asset as any).name || '')))
    if (hit) {
      const url = String((hit as any).browser_download_url || '')
      if (url) return url
    }
  }
  return ''
}

function loadUpdateInfo() {
  try {
    const raw = localStorage.getItem(UPDATE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as UpdateInfo
    if (parsed && parsed.current === __APP_VERSION__) state.updateInfo = parsed
  } catch {}
}

export function openUpdateDialog() {
  state.updateOpen = true
  if (!state.updateChecking) {
    const checkedAt = state.updateInfo?.checkedAt || 0
    if (!state.updateInfo || Date.now() - checkedAt > 10 * 60 * 1000) void checkUpdate(true)
  }
}

export function closeUpdateDialog() {
  state.updateOpen = false
}

export async function checkUpdate(manual = false) {
  if (state.updateChecking) return
  state.updateChecking = true
  state.updateError = ''
  try {
    let data: any = null
    try {
      const manifestResponse = await fetch(UPDATE_MANIFEST, { cache: 'no-store' })
      if (manifestResponse.ok) {
        const manifest = await manifestResponse.json()
        const manifestVersion = normalizeVersion(manifest.version)
        if (manifestVersion) {
          const tag = 'v' + manifestVersion
          const assetBase = 'https://github.com/amd47802574/shixiseng-helper/releases/download/' + tag
          data = {
            tag_name: tag,
            html_url: 'https://github.com/amd47802574/shixiseng-helper/releases/tag/' + tag,
            assets: [
              { name: 'shixiseng-helper-chrome.zip', browser_download_url: assetBase + '/shixiseng-helper-chrome.zip' },
              { name: 'shixiseng-helper-edge.zip', browser_download_url: assetBase + '/shixiseng-helper-edge.zip' },
            ],
            body: '',
          }
        }
      }
    } catch {}
    if (!data) {
      const response = await fetch(UPDATE_API, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json' },
      })
      if (response.ok) {
        data = await response.json()
      } else if (response.status === 404) {
        const tagResponse = await fetch(UPDATE_TAGS_API, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
        })
        if (!tagResponse.ok) throw new Error('GitHub 返回 ' + tagResponse.status)
        const tags = await tagResponse.json()
        if (Array.isArray(tags) && tags[0]) data = { tag_name: tags[0].name, html_url: UPDATE_RELEASES_PAGE }
      } else {
        throw new Error('GitHub 返回 ' + response.status)
      }
    }
    if (!data) throw new Error('未找到可用版本')
    const latest = normalizeVersion(data.tag_name || data.name)
    if (!latest) throw new Error('版本号格式异常')
    const info: UpdateInfo = {
      current: __APP_VERSION__,
      latest,
      hasUpdate: compareVersions(latest, __APP_VERSION__) > 0,
      releaseUrl: String(data.html_url || UPDATE_RELEASES_PAGE),
      downloadUrl: updateAssetUrl(data.assets) || String(data.html_url || UPDATE_RELEASES_PAGE),
      notes: String(data.body || '').trim().slice(0, 600),
      checkedAt: Date.now(),
    }
    state.updateInfo = info
    try { localStorage.setItem(UPDATE_KEY, JSON.stringify(info)) } catch {}
    if (manual) {
      if (info.hasUpdate) {
        log('info', '发现新版本 v' + latest)
      } else {
        log('info', '检查更新：已是最新版本 v' + __APP_VERSION__)
        showToast('success', '已是最新版本 v' + __APP_VERSION__)
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    state.updateError = message
    if (manual) {
      log('warn', '检查更新失败：' + message)
      showToast('error', '检查更新失败')
    }
  } finally {
    state.updateChecking = false
  }
}

export function downloadUpdate() {
  const url = state.updateInfo?.downloadUrl || state.updateInfo?.releaseUrl || UPDATE_RELEASES_PAGE
  window.open(url, '_blank', 'noopener,noreferrer')
  log('info', '已打开更新下载：' + url)
}

export function openDetail(job: JobItem) {
  state.selectedJob = job
  state.detailOpen = true
}

export function closeDetail() {
  state.detailOpen = false
}

export function openPanel() {
  state.panelOpen = true
  localStorage.setItem(PANEL_KEY, '1')
}

export function closePanel() {
  state.panelOpen = false
  localStorage.setItem(PANEL_KEY, '0')
}

export function togglePanel() {
  if (state.panelOpen) closePanel()
  else openPanel()
}

export function setTab(tab: 'jobs' | 'settings' | 'logs') {
  state.tab = tab
}

export function clearLogs() {
  state.logs = []
}

export function copyLogs() {
  const text = state.logs
    .slice()
    .reverse()
    .map((item) => '[' + new Date(item.time).toLocaleString() + '] ' + item.text)
    .join('\n')
  if (!text) {
    showToast('info', '暂无日志')
    return
  }
  navigator.clipboard
    .writeText(text)
    .then(() => showToast('success', '日志已复制到剪贴板'))
    .catch(() => showToast('error', '复制失败'))
}

export function resetConfig() {
  state.config = defaultConfig()
  saveConfig(state.config)
  showToast('success', '已恢复默认设置')
  log('info', '设置已恢复默认')
}

function setupObserver() {
  if (observer) observer.disconnect()
  observer = new MutationObserver(() => {
    const kind = detectPageKind()
    const key = makePageKey()
    if (kind !== state.pageKind || key !== state.pageKey) {
      scheduleScan(500)
      return
    }
    if (kind === 'list') {
      const count = document.querySelectorAll('.intern-item[data-intern-id]').length
      if (count > 0 && count !== state.jobs.length) scheduleScan(650)
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })
}

export async function initHelper() {
  if (initialized) return
  initialized = true
  loadCache()
  loadStats()
  loadUpdateInfo()
  const visited = localStorage.getItem(VISITED_KEY)
  if (!visited) {
    state.panelOpen = true
    localStorage.setItem(VISITED_KEY, '1')
    localStorage.setItem(PANEL_KEY, '1')
  } else {
    state.panelOpen = localStorage.getItem(PANEL_KEY) !== '0'
  }
  watch(
    () => state.config,
    (value) => {
      saveConfig(toRaw(value))
      recalcScores()
    },
    { deep: true },
  )
  watch(
    () => [
      state.config.autoApply,
      state.config.autoNextPage,
      state.jobs.map((job) => job.uuid + ':' + job.status).join('|'),
    ],
    () => scheduleAutoRun(),
  )
  watch(() => [state.config.match.aiEnabled, state.config.match.resume], () => {
    aiRevision++
    pumpAiMatches()
  })
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes[AI_PROVIDER_KEY] || changes[AI_CUSTOM_RULE_KEY])) void refreshAiConfig()
  })
  void refreshAiConfig()
  window.addEventListener('popstate', () => scheduleScan(300))
  setupObserver()
  window.setInterval(() => {
    const kind = detectPageKind()
    const key = makePageKey()
    if (kind !== state.pageKind || key !== state.pageKey) scheduleScan(350)
  }, 1500)
  await scanPage(true)
  log('info', '实习僧投递助手已启动')
  if (!state.updateInfo || Date.now() - state.updateInfo.checkedAt > UPDATE_CHECK_INTERVAL) void checkUpdate(false)
}
