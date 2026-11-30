import test from 'node:test'
import assert from 'node:assert/strict'
import { waitForAiBeforeAutoApply } from '../src/utils/aiAutoApply.ts'

test('waits for every pending AI result before choosing auto-apply candidates', async () => {
  const jobs = [{ aiMatching: true }, { aiMatching: true }]
  let calls = 0
  const wait = waitForAiBeforeAutoApply({
    pending: () => jobs.some(job => job.aiMatching),
    active: () => true,
    pump: () => { calls++; if (calls === 1) jobs[0].aiMatching = false; if (calls === 2) jobs[1].aiMatching = false },
    pause: async () => {},
  })
  await wait
  assert.equal(calls, 2)
  assert.ok(jobs.every(job => !job.aiMatching))
})

test('stops waiting if automatic delivery is turned off', async () => {
  let active = true
  let pauses = 0
  await waitForAiBeforeAutoApply({ pending: () => true, active: () => active, pump: () => {}, pause: async () => { pauses++; active = false } })
  assert.equal(pauses, 1)
})
