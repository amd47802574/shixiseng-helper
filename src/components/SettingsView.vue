<script setup lang="ts">
import { computed } from 'vue'
import { browser } from 'wxt/browser'
import SvgIcon from '@/components/SvgIcon.vue'
import {
  DEFAULT_OPTIONS,
  refreshDeliverOptions,
  resetConfig,
  state,
} from '@/composables/useHelper'
import type { ResumeOption } from '@/types'

const reportTimeOptions = computed(() =>
  unique([...DEFAULT_OPTIONS.reportTimes, state.optionDefaults.report_time, state.config.reportTime]),
)
const internshipTimeOptions = computed(() =>
  unique([...DEFAULT_OPTIONS.internshipTimes, state.optionDefaults.internship_time, state.config.internshipTime]),
)
const dayOptions = computed(() => unique([...DEFAULT_OPTIONS.days, state.optionDefaults.days, state.config.days]))

const intervalSeconds = computed({
  get: () => Math.round(state.config.interval / 1000),
  set: (value: number) => {
    const seconds = Number(value)
    state.config.interval = (Number.isFinite(seconds) ? Math.max(0.5, seconds) : 1.8) * 1000
  },
})

function unique(values: Array<string | undefined | null>): string[] {
  return Array.from(new Set(values.map((value) => String(value || '').trim()).filter(Boolean)))
}

function isUsable(resume: ResumeOption) {
  const value = resume.deliver_able
  return value === undefined || value === true || value === 1 || value === '1'
}

function chooseResume(resume: ResumeOption) {
  if (!isUsable(resume)) return
  state.config.groupUuid = resume.group_uuid
  state.config.stype = resume.stype
}

const selectedResume = computed(() =>
  state.resumeOptions.find((resume) => resume.group_uuid === state.config.groupUuid),
)
function openAiSettings() {
  void browser.runtime.sendMessage({ type: 'sxs:ai-options' })
}
</script>

<template>
  <div class="sxs-settings">
    <section class="sxs-card">
      <div class="sxs-card-head">
        <div>
          <h2><SvgIcon name="file" :size="16" />简历与账号</h2>
          <p>读取当前账号下可投递的简历，投递时优先使用选中的一份。</p>
        </div>
        <button class="sxs-small-btn" type="button" :disabled="state.optionsLoading" @click="refreshDeliverOptions()">
          <SvgIcon name="refresh" :size="13" :class="{ 'sxs-spin': state.optionsLoading }" />
          {{ state.optionsLoading ? '读取中…' : '读取简历' }}
        </button>
      </div>

      <div v-if="state.loginRequired" class="sxs-inline-alert is-error">
        <SvgIcon name="alert" :size="14" />
        <span>登录状态已失效，请先在实习僧完成登录</span>
        <a href="https://www.shixiseng.com/" target="_blank" rel="noreferrer">去登录</a>
      </div>

      <div v-if="state.resumeOptions.length" class="sxs-resume-list">
        <button
          v-for="resume in state.resumeOptions"
          :key="resume.group_uuid"
          type="button"
          class="sxs-resume-item"
          :class="{ active: resume.group_uuid === state.config.groupUuid, disabled: !isUsable(resume) }"
          :disabled="!isUsable(resume)"
          @click="chooseResume(resume)"
        >
          <span class="sxs-radio-dot"></span>
          <span class="sxs-resume-name">{{ resume.resume_name || '未命名简历' }}</span>
          <span class="sxs-resume-meta">
            <template v-if="resume.zh_score">中 {{ resume.zh_score }}</template>
            <template v-if="resume.en_score"> · 英 {{ resume.en_score }}</template>
          </span>
          <span v-if="!isUsable(resume)" class="sxs-resume-disabled">不可投</span>
        </button>
      </div>
      <div v-else class="sxs-empty-inline">
        <SvgIcon name="info" :size="14" />
        尚未读取简历。先打开任意职位详情，或点右上角「读取简历」。
      </div>

      <p v-if="selectedResume" class="sxs-hint">
        当前使用：{{ selectedResume.resume_name || '未命名简历' }}（{{ selectedResume.stype }}）
      </p>
    </section>

    <section class="sxs-card">
      <h2><SvgIcon name="send" :size="16" />投递参数</h2>
      <div class="sxs-form-grid two">
        <label class="sxs-field">
          <span>到岗时间</span>
          <input v-model="state.config.reportTime" list="sxs-report-times" placeholder="如：一周内" />
          <datalist id="sxs-report-times">
            <option v-for="item in reportTimeOptions" :key="item" :value="item" />
          </datalist>
        </label>
        <label class="sxs-field">
          <span>实习时长</span>
          <input v-model="state.config.internshipTime" list="sxs-internship-times" placeholder="如：3个月以上" />
          <datalist id="sxs-internship-times">
            <option v-for="item in internshipTimeOptions" :key="item" :value="item" />
          </datalist>
        </label>
        <label class="sxs-field">
          <span>每周实习天数</span>
          <select v-model="state.config.days">
            <option value="">使用职位默认</option>
            <option v-for="item in dayOptions" :key="item" :value="item">{{ item }} 天</option>
          </select>
        </label>
        <label class="sxs-field">
          <span>投递间隔（秒）</span>
          <input v-model.number="intervalSeconds" type="number" min="0.5" step="0.5" />
        </label>
        <label class="sxs-field">
          <span>单次最多投递</span>
          <input v-model.number="state.config.maxPerRun" type="number" min="1" max="100" />
        </label>
      </div>
      <div class="sxs-switch-row">
        <label class="sxs-switch-line">
          <span class="sxs-switch" :class="{ on: state.config.autoApply }">
            <input v-model="state.config.autoApply" type="checkbox" />
            <i></i>
          </span>
          <span><b>自动投递</b><small>当前页职位加载完成后，自动投递符合筛选条件的职位</small></span>
        </label>
        <label class="sxs-switch-line">
          <span class="sxs-switch" :class="{ on: state.config.autoNextPage }">
            <input v-model="state.config.autoNextPage" type="checkbox" />
            <i></i>
          </span>
          <span><b>自动翻页</b><small>本轮投递完成后自动进入下一页继续扫描</small></span>
        </label>
      </div>
    </section>

    <section class="sxs-card">
      <h2><SvgIcon name="filter" :size="16" />职位筛选</h2>
      <div class="sxs-form-grid">
        <label class="sxs-field full">
          <span>包含关键词 <small>空格或逗号分隔，任一命中即可</small></span>
          <input v-model="state.config.filters.include" placeholder="前端 React TypeScript" />
        </label>
        <label class="sxs-field full">
          <span>排除关键词 <small>命中任意一个就跳过</small></span>
          <input v-model="state.config.filters.exclude" placeholder="销售 客服 外包" />
        </label>
        <label class="sxs-field">
          <span>城市</span>
          <input v-model="state.config.filters.cities" placeholder="北京 上海 远程" />
        </label>
        <label class="sxs-field">
          <span>学历</span>
          <input v-model="state.config.filters.degrees" placeholder="本科 硕士" />
        </label>
        <label class="sxs-field">
          <span>最低日薪（元）</span>
          <input v-model.number="state.config.filters.minSalary" type="number" min="0" step="10" />
        </label>
        <label class="sxs-field">
          <span>每周最少天数</span>
          <input v-model.number="state.config.filters.minDays" type="number" min="0" max="7" />
        </label>
        <label class="sxs-field">
          <span>最少实习月数</span>
          <input v-model.number="state.config.filters.minMonths" type="number" min="0" />
        </label>
        <label class="sxs-switch-line compact">
          <span class="sxs-switch" :class="{ on: state.config.filters.excludeDelivered }">
            <input v-model="state.config.filters.excludeDelivered" type="checkbox" />
            <i></i>
          </span>
          <span><b>跳过已投递</b><small>详情显示此前已投过时自动跳过</small></span>
        </label>
      </div>
    </section>

    <section class="sxs-card">
      <h2><SvgIcon name="sparkles" :size="16" />智能匹配</h2>
      <label class="sxs-switch-line sxs-ai-toggle">
        <span class="sxs-switch" :class="{ on: state.config.match.enabled }">
          <input v-model="state.config.match.enabled" type="checkbox" />
          <i></i>
        </span>
        <span class="sxs-ai-toggle-copy"><b>启用匹配度评分</b><small>本地关键词即刻评分，AI 结果会异步更新</small></span>
      </label>
      <div class="sxs-form-grid">
        <label class="sxs-switch-line compact full sxs-ai-toggle">
          <span class="sxs-switch" :class="{ on: state.config.match.aiEnabled }">
            <input v-model="state.config.match.aiEnabled" type="checkbox" />
            <i></i>
          </span>
          <span class="sxs-ai-toggle-copy"><b>使用 AI 语义匹配</b><small>支持 OpenAI Chat Completions 兼容供应商</small></span>
        </label>
        <div class="sxs-field full">
          <button class="sxs-small-btn" type="button" @click="openAiSettings">配置 AI 供应商、获取模型</button>
          <p class="sxs-hint">开启后自动分析已加载的岗位；缓存未命中时会发送简历摘要和公开岗位描述，可能产生费用。请勿填写联系方式等敏感信息。</p>
        </div>
        <label class="sxs-field full">
          <span>匹配关键词（本地回退评分）</span>
          <input v-model="state.config.match.keywords" placeholder="React Vue 前端工程化" />
        </label>
        <label class="sxs-field full">
          <span>简历摘要 <small>用于本地评分；AI 匹配时发送给所选供应商</small></span>
          <textarea v-model.lazy="state.config.match.resume" rows="3" placeholder="熟悉 Vue3 / TypeScript，做过中后台项目…"></textarea>
        </label>
        <label class="sxs-field">
          <span>最低匹配分</span>
          <input v-model.number="state.config.match.minScore" type="number" min="0" max="100" />
        </label>
      </div>
    </section>

    <div class="sxs-settings-footer">
      <button class="sxs-text-btn danger" type="button" @click="resetConfig">
        <SvgIcon name="trash" :size="13" />恢复默认设置
      </button>
      <span>配置自动保存在本机浏览器</span>
    </div>
  </div>
</template>
