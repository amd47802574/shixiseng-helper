import { defineContentScript } from '#imports'
import { createApp } from 'vue'
import App from '@/App.vue'
import styles from '@/assets/main.css?inline'
import { togglePanel } from '@/composables/useHelper'

export default defineContentScript({
  matches: ['*://www.shixiseng.com/*', '*://m.shixiseng.com/*'],
  runAt: 'document_idle',
  world: 'ISOLATED',
  main() {
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;'
    const shadow = host.attachShadow({ mode: 'closed' })
    const style = document.createElement('style')
    style.textContent = styles
    const mount = document.createElement('div')
    shadow.append(style, mount)
    document.documentElement.appendChild(host)
    createApp(App).mount(mount)
    browser.runtime.onMessage.addListener((message) => {
      if (message?.type === 'sxs:toggle-panel') togglePanel()
    })
  },
})
