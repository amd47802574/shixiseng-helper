<script setup lang="ts">
import { computed } from 'vue'
import SvgIcon from '@/components/SvgIcon.vue'
import type { JobItem } from '@/types'
import {
  applyOne,
  matchJob,
  openDetail,
  retryJob,
  state,
  toggleJobSelected,
} from '@/composables/useHelper'
import { formatSalary } from '@/utils/format'

const props = defineProps<{ job: JobItem }>()

const salaryText = computed(() => formatSalary(props.job))
const tags = computed(() => props.job.tags.slice(0, 3))
const filterResult = computed(() => matchJob(props.job))
const canApply = computed(() => props.job.status === 'ready' && filterResult.value.pass)

const statusText = computed(() => {
  switch (props.job.status) {
    case 'loading':
      return '加载中'
    case 'ready':
      return filterResult.value.pass ? '可投递' : filterResult.value.reason
    case 'delivering':
      return '投递中'
    case 'success':
      return '投递成功'
    case 'delivered':
      return '已投递'
    case 'failed':
      return '投递失败'
    case 'skipped':
      return '已跳过'
    case 'error':
      return '加载失败'
    default:
      return '待扫描'
  }
})
</script>

<template>
  <article
    class="sxs-job-card"
    :class="['status-' + job.status, { selected: job.selected }]"
    @click="openDetail(job)"
  >
    <div class="sxs-job-check" @click.stop>
      <button
        type="button"
        class="sxs-checkbox"
        :class="{ checked: job.selected, disabled: !canApply }"
        :disabled="!canApply"
        @click="toggleJobSelected(job)"
      >
        <SvgIcon v-if="job.selected" name="check" :size="10" :stroke-width="3" />
      </button>
    </div>

    <div class="sxs-job-main">
      <div class="sxs-job-top">
        <h3 class="sxs-job-title">{{ job.title }}</h3>
        <span class="sxs-job-salary">{{ salaryText }}</span>
      </div>
      <div class="sxs-job-company">
        <SvgIcon name="building" :size="13" />
        <span>{{ job.company || '公司信息加载中' }}</span>
        <span v-if="job.detail?.industry" class="sxs-job-industry">{{ job.detail.industry }}</span>
      </div>
      <div class="sxs-job-meta">
        <span v-if="job.city"><SvgIcon name="pin" :size="12" />{{ job.city }}</span>
        <span v-if="job.degree"><SvgIcon name="graduation" :size="12" />{{ job.degree }}</span>
        <span v-if="job.day"><SvgIcon name="calendar" :size="12" />{{ job.day }}天/周</span>
        <span v-if="job.month"><SvgIcon name="clock" :size="12" />{{ job.month }}个月</span>
      </div>
      <div v-if="tags.length" class="sxs-job-tags">
        <span v-for="tag in tags" :key="tag">{{ tag }}</span>
      </div>
      <div class="sxs-job-foot">
        <span class="sxs-status-pill">{{ statusText }}</span>
        <span v-if="state.config.match.enabled && job.detail" class="sxs-score" :class="{ high: job.score >= 70 }">
          <SvgIcon name="sparkles" :size="11" />匹配 {{ job.score }}
        </span>
        <div class="sxs-job-actions" @click.stop>
          <button type="button" class="sxs-text-btn" @click="openDetail(job)">
            <SvgIcon name="eye" :size="12" />详情
          </button>
          <button
            v-if="canApply"
            type="button"
            class="sxs-mini-primary"
            :disabled="state.running"
            @click="applyOne(job)"
          >
            投递
          </button>
          <button v-else-if="job.status === 'error'" type="button" class="sxs-text-btn" @click="retryJob(job)">
            重试
          </button>
          <a
            v-else-if="job.status === 'delivered' || job.status === 'success'"
            class="sxs-text-btn"
            :href="job.link"
            target="_blank"
            rel="noreferrer"
          >查看</a>
        </div>
      </div>
      <p v-if="job.message && job.status !== 'ready'" class="sxs-job-message">{{ job.message }}</p>
    </div>
  </article>
</template>
