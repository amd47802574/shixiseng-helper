<script setup lang="ts">
import { computed } from 'vue'
import { matchingJobText } from '@/utils/matchScore'
import SvgIcon from '@/components/SvgIcon.vue'
import { analyzeAiJob, applyOne, closeDetail, matchJob, state } from '@/composables/useHelper'
import { formatSalary } from '@/utils/format'

const job = computed(() => state.selectedJob)
const detail = computed(() => job.value?.detail)
const salaryText = computed(() => (job.value ? formatSalary(job.value) : '薪资面议'))
const companyInitial = computed(() => (job.value?.company || '实').slice(0, 1))
const filterResult = computed(() => (job.value ? matchJob(job.value) : { pass: false, reason: '不可投递' }))

const description = computed(() => String(detail.value?.info || '').trim())
const requirements = computed(() => String(detail.value?.job_requirements || '').trim())

async function analyzeJob(event: MouseEvent) {
  const target = job.value
  if (!event.isTrusted || !target) return
  await analyzeAiJob(target, true)
}

const aiResult = computed(() => {
  const result = job.value?.aiResult
  return job.value && result?.resume === state.config.match.resume.trim() && result.jobText === matchingJobText(job.value) ? result : undefined
})

async function handleApply() {
  if (!job.value || job.value.status !== 'ready' || !filterResult.value.pass) return
  const target = job.value
  closeDetail()
  await applyOne(target)
}
</script>

<template>
  <div v-if="state.detailOpen && job" class="sxs-detail-backdrop" @click.self="closeDetail">
    <section class="sxs-detail-sheet">
      <header class="sxs-detail-header">
        <div class="sxs-detail-brand">
          <span class="sxs-detail-logo">{{ companyInitial }}</span>
          <div class="sxs-detail-heading">
            <h2>{{ job.title }}</h2>
            <p>{{ job.company || '公司信息加载中' }}</p>
          </div>
        </div>
        <button class="sxs-icon-btn" type="button" title="关闭" @click="closeDetail">
          <SvgIcon name="x" :size="15" />
        </button>
      </header>

      <div class="sxs-detail-body">
        <div class="sxs-detail-highlight">
          <strong>{{ salaryText }}</strong>
          <span>
            <template v-if="job.city">{{ job.city }}</template>
            <template v-if="job.degree"> · {{ job.degree }}</template>
            <template v-if="job.day"> · 每周 {{ job.day }} 天</template>
            <template v-if="job.month"> · {{ job.month }} 个月</template>
          </span>
        </div>

        <div v-if="job.tags.length" class="sxs-detail-tags">
          <span v-for="tag in job.tags" :key="tag">{{ tag }}</span>
        </div>

        <section class="sxs-detail-section">
          <h3><SvgIcon name="file" :size="14" />职位描述</h3>
          <pre v-if="description" class="sxs-detail-text">{{ description }}</pre>
          <p v-else class="sxs-detail-empty">暂无职位描述</p>
        </section>

        <section v-if="requirements" class="sxs-detail-section">
          <h3><SvgIcon name="check" :size="14" />任职要求</h3>
          <pre class="sxs-detail-text">{{ requirements }}</pre>
        </section>

        <section class="sxs-detail-section">
          <h3><SvgIcon name="building" :size="14" />公司信息</h3>
          <div class="sxs-detail-meta-grid">
            <div><span>公司规模</span><b>{{ detail?.scale || '未公开' }}</b></div>
            <div><span>所属行业</span><b>{{ detail?.industry || '未公开' }}</b></div>
            <div><span>职位类型</span><b>{{ detail?.ftype || '实习' }}</b></div>
            <div><span>投递人数</span><b>{{ detail?.delivered_num ?? '—' }}</b></div>
          </div>
        </section>

        <section class="sxs-detail-section">
          <h3><SvgIcon name="sparkles" :size="14" />AI 简历匹配</h3>
          <button class="sxs-small-btn" type="button" :disabled="!detail || !state.config.match.resume.trim() || job.aiMatching" @click="analyzeJob">{{ job.aiMatching ? '分析中…' : aiResult ? (job.aiCached ? '已缓存 · 重新分析' : '重新分析') : 'AI 分析' }}</button>
          <p v-if="!state.config.match.resume.trim()" class="sxs-hint">先填写简历摘要，并在顶部「模型配置」保存供应商。</p>
          <p v-if="job.aiMatchError" class="sxs-hint sxs-ai-error" role="status">{{ job.aiMatchError }}；仍可使用本地关键词评分。</p>
          <template v-if="aiResult">
            <strong>AI 匹配 {{ aiResult.score }} / 100</strong>
            <p class="sxs-detail-empty">{{ aiResult.reason }}</p>
            <ul v-if="aiResult.gaps.length"><li v-for="(gap, index) in aiResult.gaps" :key="index">{{ gap }}</li></ul>
          </template>
        </section>

        <section v-if="detail?.address" class="sxs-detail-section">
          <h3><SvgIcon name="pin" :size="14" />工作地点</h3>
          <p class="sxs-detail-address">{{ detail.address }}</p>
        </section>
      </div>

      <footer class="sxs-detail-footer">
        <a class="sxs-detail-link" :href="job.link" target="_blank" rel="noreferrer">
          查看原职位 <SvgIcon name="external" :size="13" />
        </a>
        <button
          v-if="job.status === 'ready' && filterResult.pass"
          class="sxs-primary-btn"
          type="button"
          :disabled="state.running"
          @click="handleApply"
        >
          <SvgIcon name="send" :size="13" />立即投递
        </button>
        <span v-else class="sxs-detail-status">{{ job.status === 'ready' ? filterResult.reason : job.message || (job.status === 'delivered' ? '已投递' : '当前不可投递') }}</span>
      </footer>
    </section>
  </div>
</template>
