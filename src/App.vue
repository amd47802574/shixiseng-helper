<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { browser } from 'wxt/browser'
import SvgIcon from '@/components/SvgIcon.vue'
import JobDetail from '@/components/JobDetail.vue'
import JobsView from '@/components/JobsView.vue'
import UpdateDialog from '@/components/UpdateDialog.vue'
import LogsView from '@/components/LogsView.vue'
import SettingsView from '@/components/SettingsView.vue'
import {
  closePanel,
  initHelper,
  openPanel,
  openUpdateDialog,
  readyCount,
  refreshPage,
  setTab,
  state,
  successCount,
} from '@/composables/useHelper'

const appVersion = __APP_VERSION__

onMounted(() => {
  void initHelper()
})

const pageLabel = computed(() => {
  if (state.pageKind === 'detail') return '职位详情'
  if (state.pageKind === 'list') return '职位列表'
  return '实习僧'
})

const statusText = computed(() => {
  if (state.running) return '投递中'
  if (state.loginRequired) return '未登录'
  return '运行中'
})

function openModelConfig() {
  void browser.runtime.sendMessage({ type: 'sxs:ai-options' })
}

const tabs = [
  { key: 'jobs' as const, label: '职位', icon: 'briefcase' },
  { key: 'settings' as const, label: '设置', icon: 'settings' },
  { key: 'logs' as const, label: '日志', icon: 'file' },
]
</script>

<template>
  <div class="sxs-app">
    <button v-if="!state.panelOpen" class="sxs-fab" type="button" title="打开实习僧投递助手" @click="openPanel">
      <span class="sxs-fab-logo">僧</span>
      <span v-if="state.jobs.length" class="sxs-fab-badge">{{ state.jobs.length > 99 ? '99+' : state.jobs.length }}</span>
    </button>

    <section v-if="state.panelOpen" class="sxs-panel" aria-label="实习僧投递助手">
        <header class="sxs-header">
          <div class="sxs-brand">
            <div class="sxs-logo">僧</div>
            <div class="sxs-brand-text">
              <div class="sxs-title-row">
                <h1>实习僧投递助手</h1>
                <span class="sxs-version">v{{ appVersion }}</span>
              </div>
              <div class="sxs-subtitle"><span class="sxs-dot" :class="{ warn: state.loginRequired }"></span>{{ pageLabel }} · {{ statusText }}</div>
            </div>
          </div>
          <div class="sxs-header-actions">
            <button class="sxs-icon-btn" type="button" title="刷新职位" @click="refreshPage">
              <SvgIcon name="refresh" :size="15" />
            </button>
            <button
              class="sxs-icon-btn sxs-update-btn"
              :class="{ 'has-update': state.updateInfo?.hasUpdate }"
              type="button"
              :title="state.updateInfo?.hasUpdate ? '发现新版本 v' + state.updateInfo.latest : '检查在线更新'"
              @click="openUpdateDialog"
            >
              <SvgIcon :name="state.updateChecking ? 'loader' : 'download'" :size="15" :class="{ 'sxs-spin': state.updateChecking }" />
              <span v-if="state.updateInfo?.hasUpdate" class="sxs-update-dot"></span>
            </button>
            <button class="sxs-icon-btn" type="button" title="收起面板" @click="closePanel">
              <SvgIcon name="chevron" :size="15" />
            </button>
          </div>
        </header>

        <nav class="sxs-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            class="sxs-tab"
            :class="{ active: state.tab === tab.key }"
            @click="setTab(tab.key)"
          >
            <SvgIcon :name="tab.icon" :size="15" />
            <span>{{ tab.label }}</span>
            <em v-if="tab.key === 'jobs' && state.jobs.length">{{ state.jobs.length }}</em>
          </button>
          <button type="button" class="sxs-tab" @click="openModelConfig">
            <SvgIcon name="sparkles" :size="15" />
            <span>模型配置</span>
          </button>
        </nav>

        <main class="sxs-body">
          <JobsView v-if="state.tab === 'jobs'" />
          <SettingsView v-else-if="state.tab === 'settings'" />
          <LogsView v-else />
        </main>

        <footer class="sxs-footer">
          <span class="sxs-footer-stat"><SvgIcon name="check" :size="12" />今日已投 <b>{{ state.stats.delivered }}</b> · 可投 <b>{{ readyCount }}</b> · 成功 <b>{{ successCount }}</b></span>
          <span class="sxs-footer-brand">SXS HELPER</span>
        </footer>
    </section>

    <JobDetail />
    <UpdateDialog />

    <div class="sxs-toast-wrap">
      <div v-for="toast in state.toasts" :key="toast.id" class="sxs-toast" :class="'is-' + toast.type">
        <SvgIcon :name="toast.type === 'success' ? 'check' : toast.type === 'error' ? 'alert' : 'info'" :size="14" />
        <span>{{ toast.text }}</span>
      </div>
    </div>
  </div>
</template>
