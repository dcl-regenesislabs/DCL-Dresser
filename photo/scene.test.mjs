import { test } from 'node:test'
import assert from 'node:assert/strict'
import { transform } from 'esbuild'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const {code} = await transform(readFileSync(new URL('../src/share.ts',import.meta.url),'utf8'), {
  loader:'ts', format:'cjs'
})
function scene() {
  const opened = []
  const modules = {
    '~system/RestrictedActions': {openExternalUrl: async ({url}) => {opened.push(url);return {success:true}}},
    './outfit': {getVisibleLook:()=>({items:[]})},
    './lookLink': {lookLink:()=> 'outfit'},
    './marketplaceApi': {}
  }
  const module = {}
  runInNewContext(code, {
    module, require: key=>modules[key],
    fetch: async()=>({ok:true,text:async()=> 'a'.repeat(20)})
  })
  return {api:module.exports,opened}
}

test('clients without clipboard support get a short browser copy link',async()=>{
  const {api,opened} = scene()
  assert.equal(api.canCopyLink,false)
  api.openShare()
  await api.shareAction('copy')
  assert.deepEqual(opened,[api.photoPage+'s/'+'a'.repeat(20)+'#copy'])
})

test('opening 3D links while the studio loads explains how to resume',async()=>{
  const {api,opened} = scene()
  api.postOnX()
  api.openShare()
  await new Promise(resolve=>setImmediate(resolve))
  assert.match(api.share.message,/Share on X/)
  assert.equal(opened.length,0)
  assert.equal(api.preparing,false)
  await api.shareAction('x')
  assert.equal(opened.length,1)
})
