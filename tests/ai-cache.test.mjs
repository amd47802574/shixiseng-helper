import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatchCache, matchCacheKey } from '../src/utils/aiMatchCache.ts'
const result = { score: 0, reason: '差距较大', gaps: ['缺少经历'] }
function store() {
 const values = {}
 return { values, get: async () => values, set: async next => { for(const k of Object.keys(values)) delete values[k]; Object.assign(values,next) } }
}
test('shares in-flight requests and reuses persisted results', async () => {
 const s=store(); let calls=0; const compute=async()=>{calls++; return result}; const c=createMatchCache(s.get,s.set)
 await Promise.all([c('x',compute),c('x',compute)])
 assert.equal(calls,1)
 assert.deepEqual(await createMatchCache(s.get,s.set)('x',compute),{result,cached:true})
 assert.equal(calls,1)
})
test('changes to scoring inputs change cache key',async()=>{
 const fields=['job','text','resume','provider','model','rule']; const key=await matchCacheKey(fields)
 for(let i=0;i<fields.length;i++){const changed=fields.slice();changed[i]+='x';assert.notEqual(await matchCacheKey(changed),key)}
 assert.equal(await matchCacheKey(fields),key)
})
test('keeps only latest configured number of entries',async()=>{
 const s=store();const c=createMatchCache(s.get,s.set,2)
 await c('a',async()=>result); await c('b',async()=>({...result,score:1})); await c('c',async()=>({...result,score:2}))
 assert.equal(Object.keys(s.values).length,2);assert.equal(s.values.c.score,2);assert.equal(s.values.b.score,1)
})
test('forced evaluation replaces cache and failures remain retryable',async()=>{
 const s=store();const c=createMatchCache(s.get,s.set)
 await assert.rejects(c('x',async()=>{throw Error('offline')}),/offline/)
 await c('x',async()=>result);await c('x',async()=>({...result,score:9}),true)
 assert.equal(s.values.x.score,9)
})
