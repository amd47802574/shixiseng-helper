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
    optional_host_permissions: ['https://*/*'],
  },
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      if (manifest.options_ui) manifest.options_ui.open_in_tab = true
    },
  },
  vite: () => ({
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  }),
})
