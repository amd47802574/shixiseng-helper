import type { Config } from '@/types'

export const CONFIG_KEY = 'sxs-helper:config:v1'
export const CACHE_KEY = 'sxs-helper:detail-cache:v1'
export const PANEL_KEY = 'sxs-helper:panel-open:v1'
export const VISITED_KEY = 'sxs-helper:visited:v1'
export const STATS_KEY = 'sxs-helper:stats:v1'
export const UPDATE_KEY = 'sxs-helper:update-info:v1'

export function defaultConfig(): Config {
  return {
    groupUuid: '',
    stype: '',
    reportTime: '',
    internshipTime: '',
    days: '',
    interval: 1800,
    maxPerRun: 20,
    autoApply: false,
    autoNextPage: false,
    filters: {
      include: '',
      exclude: '',
      cities: '',
      degrees: '',
      minSalary: 0,
      minDays: 0,
      minMonths: 0,
      excludeDelivered: true,
    },
    match: {
      enabled: false,
      keywords: '',
      resume: '',
      minScore: 0,
      aiEnabled: false,
      customRule: '',
    },
  }
}

export function mergeConfig(input: Partial<Config> | null | undefined): Config {
  const base = defaultConfig()
  if (!input || typeof input !== 'object') return base
  const match = input.match
  return {
    ...base,
    ...input,
    filters: { ...base.filters, ...(input.filters || {}) },
    match: {
      enabled: typeof match?.enabled === 'boolean' ? match.enabled : base.match.enabled,
      aiEnabled: typeof match?.aiEnabled === 'boolean' ? match.aiEnabled : base.match.aiEnabled,
      customRule: typeof match?.customRule === 'string' ? match.customRule : base.match.customRule,
      keywords: typeof match?.keywords === 'string' ? match.keywords : base.match.keywords,
      resume: typeof match?.resume === 'string' ? match.resume : base.match.resume,
      minScore: typeof match?.minScore === 'number' ? match.minScore : base.match.minScore,
    },
  }
}

export function loadConfig(): Config {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    return mergeConfig(raw ? JSON.parse(raw) : null)
  } catch {
    return defaultConfig()
  }
}

export function saveConfig(config: Config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
  } catch {}
}
