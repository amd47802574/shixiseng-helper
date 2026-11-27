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
const DELIVER_API_BASE = 'https://www.shixiseng.com/proxy-prefix/new-deliver-api-host/api'

interface RequestOptions {
  params?: Record<string, string | number | undefined>
  method?: 'GET' | 'POST'
  body?: unknown
  base?: string
}

function buildUrl(path: string, params?: RequestOptions['params'], base = API_BASE) {
  const url = new URL(base + path)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(options.method || 'GET', buildUrl(path, options.params, options.base), true)
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json, text/plain, */*')
    if (options.body) xhr.setRequestHeader('Content-Type', 'application/json')
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new ApiError(xhr.status, `请求失败（HTTP ${xhr.status}）`))
        return
      }
      let json: any
      try {
        json = JSON.parse(xhr.responseText)
      } catch {
        reject(new ApiError('INVALID_JSON', '接口返回格式异常'))
        return
      }
      if (json.code !== 100) {
        const message =
          typeof json.msg === 'string'
            ? json.msg
            : json.msg?.cont || json.msg?.message || JSON.stringify(json.msg || '')
        reject(new ApiError(json.code ?? -1, message || '请求失败', json))
        return
      }
      resolve(json.msg as T)
    }
    xhr.onerror = () => reject(new ApiError('NETWORK', '网络请求失败'))
    xhr.ontimeout = () => reject(new ApiError('TIMEOUT', '请求超时'))
    xhr.send(options.body ? JSON.stringify(options.body) : null)
  })
}

export function getInternDetail(uuid: string) {
  return request<JobDetail>('/interns/v3.0/interns/info/wxz', { params: { uuid } })
}

export function getDeliverOptions(uuid: string) {
  return request<DeliverOptions>('/deliver/v3.0/deliver/options', { params: { inuuid: uuid }, base: DELIVER_API_BASE })
}

export interface DeliverPayload {
  days: string
  group_uuid: string
  internship_time: string
  inuuid: string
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
    base: DELIVER_API_BASE,
  })
}
