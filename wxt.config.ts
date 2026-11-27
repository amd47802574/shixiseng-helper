import { defineConfig } from 'wxt'
import pkg from './package.json'

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    default_locale: 'zh_CN',
    name: '__MSG_extensionName__',
    description: '__MSG_extensionDescription__',
    permissions: ['storage', 'activeTab'],
    host_permissions: ['*://*.shixiseng.com/*'],
    action: { default_title: '实习僧投递助手' },
    web_accessible_resources: [
      {
        resources: ['shixiseng.js'],
        matches: ['*://www.shixiseng.com/*', '*://m.shixiseng.com/*'],
      },
    ],
  },
  vite: () => ({
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  }),
})
