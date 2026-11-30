import { browser } from 'wxt/browser'
import { providerUrl, type ProviderConfig } from '@/utils/aiProvider'
import { AI_MATCH_CACHE_KEY, type CachedAiMatch } from '@/utils/aiMatchCache'
export const AI_PROVIDER_KEY = 'aiProvider'
export const AI_CUSTOM_RULE_KEY = 'aiCustomRule'
export async function loadCustomRule(): Promise<string> {
  return (await browser.storage.local.get(AI_CUSTOM_RULE_KEY))[AI_CUSTOM_RULE_KEY] as string || ''
}
export async function saveCustomRule(value: string) {
  await browser.storage.local.set({ [AI_CUSTOM_RULE_KEY]: value.slice(0, 3000) })
}
export async function readAiMatchCache(): Promise<Record<string, CachedAiMatch>> {
  return (await browser.storage.local.get(AI_MATCH_CACHE_KEY))[AI_MATCH_CACHE_KEY] as Record<string, CachedAiMatch> || {}
}
export async function writeAiMatchCache(value: Record<string, CachedAiMatch>) {
  await browser.storage.local.set({ [AI_MATCH_CACHE_KEY]: value })
}

export async function saveProvider(config: ProviderConfig) {
  const url = new URL(providerUrl(config.baseUrl, 'models'))
  if (!config.apiKey.trim()) throw new Error('请填写 API Key')
  if (!await browser.permissions.request({ origins: ['https://' + url.hostname + '/*'] })) throw new Error('未授予供应商域名访问权限')
  await browser.storage.local.set({ [AI_PROVIDER_KEY]: config })
}
export async function loadProvider(): Promise<ProviderConfig | undefined> {
  return (await browser.storage.local.get(AI_PROVIDER_KEY))[AI_PROVIDER_KEY] as ProviderConfig | undefined
}
export async function clearProvider() {
  const config = await loadProvider()
  if (config) {
    const url = new URL(providerUrl(config.baseUrl, 'models'))
    await browser.permissions.remove({ origins: ['https://' + url.hostname + '/*'] })
  }
  await browser.storage.local.remove([AI_PROVIDER_KEY, AI_MATCH_CACHE_KEY, AI_CUSTOM_RULE_KEY])
}
