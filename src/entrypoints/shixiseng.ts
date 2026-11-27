import { createApp } from 'vue'
import { defineUnlistedScript } from '#imports'
import App from '@/App.vue'
import styles from '@/assets/main.css?inline'
import { initHelper } from '@/composables/useHelper'

export default defineUnlistedScript(async () => {
  if (document.getElementById('sxs-helper-root')) return

  const host = document.createElement('div')
  host.id = 'sxs-helper-root'
  host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;'
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = styles
  shadow.appendChild(style)
  const mount = document.createElement('div')
  shadow.appendChild(mount)
  document.documentElement.appendChild(host)

  createApp(App).mount(mount)
  await initHelper()
})
