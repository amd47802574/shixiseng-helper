import { defineBackground } from '#imports'
import { assessMatch, providerUrl } from '@/utils/aiProvider'
import { loadProvider, loadCustomRule, readAiMatchCache, writeAiMatchCache } from '@/utils/aiProviderStorage'
import { createMatchCache, matchCacheKey } from '@/utils/aiMatchCache'

const cachedMatch = createMatchCache(readAiMatchCache, writeAiMatchCache)
import { hasProviderAccess } from '@/utils/aiMatcherBridge'

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== browser.runtime.id || sender.frameId !== 0 || !sender.url || !/^https?:\/\/(www|m)\.shixiseng\.com\//.test(sender.url)) return
    if (message?.type === 'sxs:ai-options') {
      void browser.runtime.openOptionsPage().then(() => respond({ ok: true }), () => respond({ ok: false }))
      return true
    }
    if (message?.type !== 'sxs:ai-match' || typeof message.resume !== 'string' || typeof message.job !== 'string') return
    void (async () => {
      try {
        const config = await loadProvider()
        if (!config) throw new Error('请先配置并保存 AI 供应商')
        const endpoint = providerUrl(config.baseUrl, 'chat/completions')
        const resume = message.resume.trim().slice(0, 12000)
        const job = message.job.trim().slice(0, 10000)
        const rule = (await loadCustomRule()).trim().slice(0, 3000)
        const key = await matchCacheKey(['v1', String(message.jobId ?? ''), job, resume, endpoint, config.model, rule])
        respond(await cachedMatch(key, async () => {
          if (!await hasProviderAccess(new URL(endpoint).hostname, origins => browser.permissions.contains({ origins }))) {
            throw new Error('请在 AI 供应商设置中重新授权并保存')
          }
          return assessMatch(config, resume, job, fetch, rule)
        }, message.force === true))
      } catch (error) {
        respond({ error: error instanceof Error ? error.message : 'AI 分析失败' })
      }
    })()
    return true
  })
  browser.action.onClicked.addListener(async (tab) => {
    if (!tab.id) return
    try {
      await browser.tabs.sendMessage(tab.id, { type: 'sxs:toggle-panel' })
    } catch {
      // Content script is not loaded on this page.
    }
  })
})
