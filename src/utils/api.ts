import type { DeliverOptions, JobDetail } from '@/types'

export class ApiError extends Error {
  code: number | string
  payload: unknown

  constructor(code: number | string, message: string, payload?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.payload = payload
  }
}

const API_BASE = 'https://apigateway-frontend.shixiseng.com/api'

interface RequestOptions {
  params?: Record<string, string | number | undefined>
  method?: 'GET' | 'POST'
  body?: unknown
}

function buildUrl(path: string, params?: RequestOptions['params']) {
  const url = new URL(API_BASE + path)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
    }
  }
  url.searchParams.set('build_time', String(Date.now()))
  return url.toString()
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(buildUrl(path, options.params), {
    method: options.method || 'GET',
    credentials: 'include',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (!response.ok) {
    throw new ApiError(response.status, `请求失败（HTTP ${response.status}）`)
  }

  let json: any
  try {
    json = await response.json()
  } catch {
    throw new ApiError('INVALID_JSON', '接口返回格式异常')
  }

  if (json.code !== 100) {
    const message =
      typeof json.msg === 'string'
        ? json.msg
        : json.msg?.cont || json.msg?.message || JSON.stringify(json.msg || '')
    throw new ApiError(json.code ?? -1, message || '请求失败', json)
  }

  return json.msg as T
}

export function getInternDetail(uuid: string) {
  return request<JobDetail>('/interns/v3.0/interns/info/wxz', { params: { uuid } })
}

export function getDeliverOptions(uuid: string) {
  return request<DeliverOptions>('/deliver/v3.0/deliver/options', { params: { inuuuid: uuid } })
}

export interface DeliverPayload {
  days: string
  group_uuid: string
  internship_time: string
  inuuuid: string
  report_time: string
  stype: string
  position: string
  act: string
  deliver_type: number | null
}

export function postDeliver(payload: DeliverPayload) {
  return request<unknown>('/deliver/v3.0/deliver', {
    method: 'POST',
    body: payload,
  })
}
