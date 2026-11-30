import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveMatchScore } from '../src/utils/matchScore.ts'
const result = { score: 35, reason: '匹配一般', gaps: ['经验不足'], resume: 'Vue 项目', jobText: '前端开发要求 TypeScript' }
test('uses the user-triggered AI result as the score used for eligibility', () => {
  assert.equal(resolveMatchScore(88, result, 'Vue 项目', '前端开发要求 TypeScript'), 35)
})
test('falls back to local score when resume or job changes', () => {
  assert.equal(resolveMatchScore(88, result, 'React 项目', '前端开发要求 TypeScript'), 88)
  assert.equal(resolveMatchScore(88, result, 'Vue 项目', '后端开发'), 88)
})
