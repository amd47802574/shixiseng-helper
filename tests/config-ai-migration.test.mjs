import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeConfig } from '../src/utils/config.ts'

test('adds AI provider defaults while preserving previous match options', () => {
  const config = mergeConfig({ match: { enabled: true, keywords: 'React', resume: 'Web app', minScore: 60 } })
  assert.equal(config.match.enabled, true)
  assert.equal(config.match.keywords, 'React')
  assert.equal(config.match.resume, 'Web app')
  assert.equal(config.match.minScore, 60)
  assert.equal(config.match.aiEnabled, false)
})
test('keeps the AI toggle but drops provider settings from page storage', () => {
  const config = mergeConfig({ match: { aiEnabled: true, baseUrl: 'https://vendor.example/v1', apiKey: 'key', model: 'model-x' } })
  assert.equal(config.match.aiEnabled, true)
  assert.equal('apiKey' in config.match, false)
  assert.equal('baseUrl' in config.match, false)
  assert.equal('model' in config.match, false)
})
