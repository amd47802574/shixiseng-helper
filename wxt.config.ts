import { defineConfig } from 'wxt'
import pkg from './package.json'

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: '实习僧投递助手',
    description: '实习僧职位批量投递、自动筛选与投递记录管理。',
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
