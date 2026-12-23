import { test } from 'node:test'
import assert from 'node:assert/strict'
import { redisClient, storeOnce, uploadLimiter } from './usage.mjs'
import { compressPng } from './compress.mjs'
import { deflateSync, inflateSync } from 'node:zlib'

test('independent instances use the same opaque counter and separate the two routes', async () => {
  const hits = new Map()
  const redis = async (_,script,n,key) => {
    assert.equal(key.includes('192.0.2.1'),false)
    hits.set(key,(hits.get(key)||0)+1)
    return hits.get(key)
  }
  for (let i=0;i<6;i++) {
    const {success} = await uploadLimiter(redis,'key').limit({key:'photo:192.0.2.1'})
    assert.equal(success,i<5)
  }
  assert.ok((await uploadLimiter(redis,'key').limit({key:'studio:192.0.2.1'})).success)
  await assert.rejects(redisClient({})('GET','anything'))
})

test('budget initialization includes every page and a rejected claim never writes',async()=>{
  let seeded = false
  const redis = async (cmd,key,value,nx)=>{
    if (cmd==='SET') {
      assert.equal(value,800000000)
      assert.equal(nx,'NX')
      seeded = true
      return 'OK'
    }
    return seeded?'full':'uninitialized'
  }
  const list = async ({cursor})=>({blobs:[{size:400000000}],hasMore:!cursor,cursor:'next'})
  assert.deepEqual(await storeOnce(redis,list,assert.fail,'abcdefghijkL',Buffer.from('test')),{status:507})
})

test('duplicate, pending and failed reservations never issue a second write',async()=>{
  const id='abcdefghijkl'
  for (const [result,expected] of [[id,{id}],['pending',{status:409}]]) {
    assert.deepEqual(await storeOnce(async()=>result,assert.fail,assert.fail,id,Buffer.from('x')),expected)
  }
  await assert.rejects(storeOnce(async()=>{throw Error('offline')},assert.fail,assert.fail,id,Buffer.from('x')))
})

test('PNG recompression preserves scanlines and bounds inflation',()=>{
  const header = Buffer.from('89504e470d0a1a0a0000000d494844520000001000000010080600000000000000','hex')
  const raw = Buffer.alloc(16*(16*4+1))
  const compressed = deflateSync(raw,{level:0})
  const chunk = Buffer.alloc(12+compressed.length)
  chunk.writeUInt32BE(compressed.length)
  chunk.write('IDAT',4)
  compressed.copy(chunk,8)
  const source = Buffer.concat([header,chunk,Buffer.from('0000000049454e44ae426082','hex')])
  const optimized = compressPng(source)
  assert.ok(optimized.length<source.length)
  assert.deepEqual(inflateSync(optimized.subarray(41,41+optimized.readUInt32BE(33))),raw)
  source.writeUInt32BE(1,16)
  assert.equal(compressPng(source),null)
})
