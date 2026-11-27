import { defineBackground } from '#imports'

export default defineBackground(() => {
  browser.action.onClicked.addListener(async (tab) => {
    if (!tab.id) return
    try {
      await browser.tabs.sendMessage(tab.id, { type: 'sxs:toggle-panel' })
    } catch {
      // Content script is not loaded on this page.
    }
  })
})
