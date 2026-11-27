<script setup lang="ts">
import { computed } from 'vue'
import SvgIcon from '@/components/SvgIcon.vue'
import { clearLogs, copyLogs, state } from '@/composables/useHelper'

const stats = computed(() => [
  { label: '今日扫描', value: state.stats.scanned, icon: 'search' },
  { label: '投递成功', value: state.stats.delivered, icon: 'check' },
  { label: '投递失败', value: state.stats.failed, icon: 'alert' },
  { label: '已跳过', value: state.stats.skipped, icon: 'skip' },
])

function formatTime(timestamp: number) {
  const d = new Date(timestamp)
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
</script>

<template>
  <div class="sxs-logs-view">
    <div class="sxs-stat-grid">
      <div v-for="item in stats" :key="item.label" class="sxs-stat-card">
        <SvgIcon :name="item.icon === 'skip' ? 'arrow' : item.icon" :size="15" />
        <strong>{{ item.value }}</strong>
        <span>{{ item.label }}</span>
      </div>
    </div>

    <div class="sxs-log-toolbar">
      <h2>运行日志</h2>
      <div>
        <button class="sxs-icon-btn" type="button" title="复制日志" @click="copyLogs">
          <SvgIcon name="copy" :size="14" />
        </button>
        <button class="sxs-icon-btn" type="button" title="清空日志" @click="clearLogs">
          <SvgIcon name="trash" :size="14" />
        </button>
      </div>
    </div>

    <div class="sxs-log-list">
      <div v-for="entry in state.logs" :key="entry.id" class="sxs-log-item" :class="'is-' + entry.level">
        <span class="sxs-log-dot"></span>
        <span class="sxs-log-time">{{ formatTime(entry.time) }}</span>
        <span class="sxs-log-text">{{ entry.text }}</span>
      </div>
      <div v-if="!state.logs.length" class="sxs-empty small">
        <SvgIcon name="file" :size="24" />
        <strong>还没有日志</strong>
        <p>扫描职位或投递后，这里会记录每一步操作。</p>
      </div>
    </div>
  </div>
</template>
