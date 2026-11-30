import test from 'node:test'
import assert from 'node:assert/strict'
import { providerUrl, listModels, assessMatch, testConnection } from '../src/utils/aiProvider.ts'

const config = { baseUrl: 'https://api.example.test/v1/', apiKey: 'fixture-key', model: 'chat' }
test('keeps vendor path and rejects unsafe or ambiguous URLs', () => {
  assert.equal(providerUrl(config.baseUrl, 'models'), 'https://api.example.test/v1/models')
  assert.equal(providerUrl('https://api.example.test', 'models'), 'https://api.example.test/v1/models')
  assert.throws(() => providerUrl('http://api.example.test/v1', 'models'))
  assert.throws(() => providerUrl('https://api.example.test/v1?key=x', 'models'))
})
test('lists unique models without sending cookies or following redirects', async () => {
  const fetcher = async (url, init) => {
    assert.equal(url, 'https://api.example.test/v1/models')
    assert.equal(init.headers.Authorization, 'Bearer fixture-key')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.redirect, 'error')
    return Response.json({ data: [{ id: 'chat' }, {}, { id: 'chat' }, { id: 'z' }] })
  }
  assert.deepEqual(await listModels(config, fetcher), ['chat','z'])
})
test('uses selected model and parses fenced JSON into a bounded score', async () => {
  const fetcher = async (url, init) => {
    assert.match(url, /chat\/completions$/)
    const body = JSON.parse(init.body)
    assert.equal(body.model, 'chat')
    assert.deepEqual(JSON.parse(body.messages[1].content), { resume: 'TypeScript 项目', job: '前端开发' })
    return Response.json({ choices: [{ message: { content: '```json\n'+JSON.stringify({score:103,reason:'有项目经验',gaps:['未提及测试']})+'\n```' } }] })
  }
  assert.deepEqual(await assessMatch(config, 'TypeScript 项目', '前端开发', fetcher), { score:100, reason:'有项目经验', gaps:['未提及测试'] })
})
test('reports HTTP status without vendor payload and rejects invalid scores', async () => {
  await assert.rejects(() => listModels(config, async () => new Response('fixture-key', {status:401})), e => e.message.includes('401') && !e.message.includes('fixture-key'))
  await assert.rejects(() => assessMatch(config, 'r', 'j', async () => Response.json({choices:[{message:{content:'{"score":"80"}'}}]})))
})
test('adds a custom scoring rule to the system instruction only', async () => {
  await assessMatch(config, 'Resume fixture', 'Job fixture', async (_url, init) => {
    const body = JSON.parse(init.body)
    assert.match(body.messages[0].content, /Evaluate seniority and prefer hands-on projects/)
    assert.deepEqual(JSON.parse(body.messages[1].content), { resume: 'Resume fixture', job: 'Job fixture' })
    return Response.json({ choices: [{ message: { content: '{"score":70,"reason":"符合","gaps":[]}' } }] })
  }, 'Evaluate seniority and prefer hands-on projects')
})
test('connection test sends no private resume', async () => {
  await testConnection(config, async (_url, init) => {
    assert.equal(JSON.parse(init.body).messages[0].content,'只回复 OK')
    return Response.json({choices:[{message:{content:'OK'}}]})
  })
})
