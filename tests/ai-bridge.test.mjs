import test from 'node:test'
import assert from 'node:assert/strict'
import { hasProviderAccess, requestMatch } from '../src/utils/aiMatcherBridge.ts'

test('rejects empty private input before invoking the extension bridge', async () => {
  let sent = false
  assert.throws(() => requestMatch({ type: 'sxs:ai-match', resume: '', job: '职位' }, async () => { sent = true; return {} }))
  assert.equal(sent, false)
})
test('validates one exact HTTPS host grant pattern', async () => {
  let pattern
  assert.equal(await hasProviderAccess('api.vendor.example', async origins => { pattern = origins; return true }), true)
  assert.deepEqual(pattern, ['https://api.vendor.example/*'])
  assert.equal(await hasProviderAccess('api.vendor.example/path', async () => true), false)
})
