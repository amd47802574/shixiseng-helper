<script setup lang="ts">
import { computed } from 'vue'
import JobCard from '@/components/JobCard.vue'
import SvgIcon from '@/components/SvgIcon.vue'
import {
  applySelected,
  eligibleJobs,
  goNextPage,
  refreshPage,
  searchJobs,
  selectedCount,
  state,
  stopRun,
  toggleSelectAll,
} from '@/composables/useHelper'

const filters = [
  { key: 'all' as const, label: '全部' },
  { key: 'ready' as const, label: '可投' },
  { key: 'applied' as const, label: '已投' },
  { key: 'failed' as const, label: '异常' },
]

const counts = computed(() => ({
  all: state.jobs.length,
  ready: state.jobs.filter((job) => job.status === 'ready').length,
  applied: state.jobs.filter((job) => job.status === 'success' || job.status === 'delivered').length,
  failed: state.jobs.filter((job) => job.status === 'failed' || job.status === 'error').length,
}))

const filteredJobs = computed(() => {
  const query = state.keywordQuery.trim().toLowerCase()
  const siteQuery = state.siteKeyword.trim().toLowerCase()
  const isSiteSearch = Boolean(siteQuery) && query === siteQuery
  return state.jobs
    .filter((job) => {
      if (state.statusFilter === 'ready' && job.status !== 'ready') return false
      if (
        state.statusFilter === 'applied' &&
        job.status !== 'success' &&
        job.status !== 'delivered'
      ) {
        return false
      }
      if (state.statusFilter === 'failed' && job.status !== 'failed' && job.status !== 'error') return false
      if (!query || isSiteSearch) return true
      return (job.title + ' ' + job.company + ' ' + job.tags.join(' ')).toLowerCase().includes(query)
    })
    .sort((a, b) => a.order - b.order)
})

const allSelected = computed(() => {
  const jobs = eligibleJobs()
  return jobs.length > 0 && jobs.every((job) => job.selected)
})

const progressPercent = computed(() => {
  if (!state.runTotal) return 0
  return Math.round((state.runDone / state.runTotal) * 100)
})
</script>

<template>
  <div class="sxs-jobs-view">
    <div class="sxs-search-row">
      <label class="sxs-search">
        <SvgIcon name="search" :size="15" />
        <input v-model="state.keywordQuery" type="text" placeholder="筛选当前页 / 回车搜索全站" @keyup.enter="searchJobs" />
        <button v-if="state.keywordQuery" type="button" class="sxs-clear" @click="state.keywordQuery = ''">
          <SvgIcon name="x" :size="12" />
        </button>
      </label>
      <button class="sxs-ghost-btn" type="button" title="按关键词搜索实习僧职位" @click="searchJobs">
        <SvgIcon name="search" :size="14" />
      </button>
      <button class="sxs-ghost-btn" type="button" title="重新扫描当前页" :disabled="state.scanning" @click="refreshPage">
        <SvgIcon name="refresh" :size="14" :class="{ 'sxs-spin': state.scanning }" />
      </button>
    </div>

    <div class="sxs-filter-row">
      <div class="sxs-filter-tabs">
        <button
          v-for="item in filters"
          :key="item.key"
          type="button"
          class="sxs-filter-tab"
          :class="{ active: state.statusFilter === item.key }"
          @click="state.statusFilter = item.key"
        >
          {{ item.label }}<span>{{ counts[item.key] }}</span>
        </button>
      </div>
      <label class="sxs-auto-switch" :class="{ on: state.config.autoApply }" title="开启后自动投递符合筛选条件的职位">
        <input v-model="state.config.autoApply" type="checkbox" />
        <span class="sxs-switch-track"><i></i></span>
        <span>自动</span>
      </label>
    </div>

    <div v-if="state.loginRequired" class="sxs-banner is-error">
      <SvgIcon name="alert" :size="15" />
      <span>登录状态已失效，请先在实习僧登录后再投递</span>
      <a href="https://www.shixiseng.com/" target="_blank" rel="noreferrer">去登录</a>
    </div>
    <div v-else-if="state.running" class="sxs-progress-card">
      <div class="sxs-progress-head">
        <span><SvgIcon name="loader" :size="14" class="sxs-spin" /> 正在投递 {{ state.runDone }} / {{ state.runTotal }}</span>
        <button type="button" @click="stopRun"><SvgIcon name="stop" :size="11" /> 停止</button>
      </div>
      <div class="sxs-progress-track"><i :style="{ width: progressPercent + '%' }"></i></div>
    </div>
    <div v-else-if="state.scanning && !state.jobs.length" class="sxs-banner is-info">
      <SvgIcon name="loader" :size="15" class="sxs-spin" />
      <span>正在扫描当前页职位…</span>
    </div>

    <div class="sxs-selection-row">
      <button class="sxs-check-all" type="button" :disabled="!counts.ready" @click="toggleSelectAll">
        <span class="sxs-checkbox" :class="{ checked: allSelected }">
          <SvgIcon v-if="allSelected" name="check" :size="10" :stroke-width="3" />
        </span>
        全选可投
      </button>
      <span class="sxs-selected-text">已选 <b>{{ selectedCount }}</b></span>
      <div class="sxs-selection-actions">
        <button
          v-if="state.pageKind === 'list'"
          class="sxs-ghost-btn sxs-next-round"
          type="button"
          title="跳到下一页并重新扫描职位"
          :disabled="state.scanning || state.running"
          @click="goNextPage"
        >
          <SvgIcon name="arrow" :size="13" /> 下一轮
        </button>
        <button v-if="state.running" class="sxs-primary-btn is-stop" type="button" @click="stopRun">
          <SvgIcon name="stop" :size="13" /> 停止投递
        </button>
        <button v-else class="sxs-primary-btn" type="button" :disabled="!selectedCount" @click="applySelected">
          <SvgIcon name="send" :size="13" /> 投递所选
        </button>
      </div>
    </div>

    <div class="sxs-job-list">
      <JobCard v-for="job in filteredJobs" :key="job.uuid" :job="job" />
      <div v-if="!filteredJobs.length" class="sxs-empty">
        <div class="sxs-empty-icon"><SvgIcon name="briefcase" :size="26" /></div>
        <strong>{{ state.jobs.length ? '没有符合条件的职位' : state.pageKind === 'list' ? '还没有扫描到职位' : '当前页面不是职位列表' }}</strong>
        <p>{{ state.jobs.length ? '试试切换筛选条件，或关闭部分筛选。' : state.pageKind === 'list' ? '职位列表可能尚未加载完成，点击重新扫描再试。' : '输入关键词后点击搜索，直接打开实习僧职位列表。' }}</p>
        <button v-if="state.pageKind !== 'list'" class="sxs-ghost-btn" type="button" @click="searchJobs">
          <SvgIcon name="search" :size="14" /> 搜索职位
        </button>
        <button v-else class="sxs-ghost-btn" type="button" @click="refreshPage">
          <SvgIcon name="refresh" :size="14" /> 重新扫描
        </button>
      </div>
    </div>
  </div>
</template>
