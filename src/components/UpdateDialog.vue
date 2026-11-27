<script setup lang="ts">
import { computed } from 'vue'
import SvgIcon from '@/components/SvgIcon.vue'
import {
  checkUpdate,
  closeUpdateDialog,
  downloadUpdate,
  state,
} from '@/composables/useHelper'

const appVersion = __APP_VERSION__
const info = computed(() => state.updateInfo)
const checkedText = computed(() => {
  if (!info.value) return ''
  return new Date(info.value.checkedAt).toLocaleString('zh-CN', { hour12: false })
})
</script>

<template>
  <div v-if="state.updateOpen" class="sxs-detail-backdrop sxs-update-backdrop" @click.self="closeUpdateDialog">
    <section class="sxs-detail-sheet sxs-update-sheet">
      <header class="sxs-detail-header">
        <div class="sxs-detail-brand">
          <span class="sxs-detail-logo sxs-update-logo"><SvgIcon name="download" :size="20" /></span>
          <div class="sxs-detail-heading">
            <h2>在线更新</h2>
            <p>GitHub · shixiseng-helper</p>
          </div>
        </div>
        <button class="sxs-icon-btn" type="button" title="关闭" @click="closeUpdateDialog">
          <SvgIcon name="x" :size="15" />
        </button>
      </header>

      <div class="sxs-update-body">
        <div class="sxs-update-versions">
          <div class="sxs-update-version">
            <span>当前版本</span>
            <b>v{{ appVersion }}</b>
          </div>
          <span class="sxs-update-arrow">→</span>
          <div class="sxs-update-version is-latest">
            <span>最新版本</span>
            <b>{{ info ? 'v' + info.latest : '检查中' }}</b>
          </div>
        </div>

        <div v-if="state.updateChecking" class="sxs-update-state is-checking">
          <SvgIcon name="loader" :size="18" class="sxs-spin" />
          <div><strong>正在连接 GitHub</strong><p>检查是否有新版本，请稍候…</p></div>
        </div>

        <div v-else-if="state.updateError" class="sxs-update-state is-error">
          <SvgIcon name="alert" :size="18" />
          <div>
            <strong>检查失败</strong>
            <p>{{ state.updateError }}</p>
            <button class="sxs-update-retry" type="button" @click="checkUpdate(true)">重试</button>
          </div>
        </div>

        <div v-else-if="info?.hasUpdate" class="sxs-update-state is-new">
          <SvgIcon name="sparkles" :size="19" />
          <div>
            <strong>发现新版本 v{{ info.latest }}</strong>
            <p>下载后解压覆盖原扩展目录，再到浏览器扩展管理页点击“重新加载”。</p>
            <pre v-if="info.notes" class="sxs-update-notes">{{ info.notes }}</pre>
          </div>
        </div>

        <div v-else-if="info" class="sxs-update-state is-latest">
          <SvgIcon name="check" :size="19" />
          <div>
            <strong>当前已是最新版本</strong>
            <p>上次检查：{{ checkedText }}</p>
          </div>
        </div>
      </div>

      <footer class="sxs-update-footer">
        <button class="sxs-ghost-btn" type="button" :disabled="state.updateChecking" @click="checkUpdate(true)">
          <SvgIcon name="refresh" :size="14" :class="{ 'sxs-spin': state.updateChecking }" /> 重新检查
        </button>
        <button v-if="info?.hasUpdate" class="sxs-primary-btn sxs-update-download" type="button" @click="downloadUpdate">
          <SvgIcon name="download" :size="14" /> 下载更新
        </button>
        <a v-else class="sxs-update-repo" :href="info?.releaseUrl || 'https://github.com/amd47802574/shixiseng-helper/releases'" target="_blank" rel="noreferrer">
          <SvgIcon name="external" :size="13" /> 打开发布页
        </a>
      </footer>
    </section>
  </div>
</template>
