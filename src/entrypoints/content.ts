import { defineContentScript, injectScript } from '#imports'

export default defineContentScript({
  matches: ['*://www.shixiseng.com/*', '*://m.shixiseng.com/*'],
  runAt: 'document_start',
  world: 'ISOLATED',
  async main() {
    await injectScript('/shixiseng.js', { keepInDom: true })
    browser.runtime.onMessage.addListener((message) => {
      if (message && message.type === 'sxs:toggle-panel') {
        window.postMessage({ __sxsHelper: true, type: 'toggle-panel' }, '*')
      }
    })
  },
})
