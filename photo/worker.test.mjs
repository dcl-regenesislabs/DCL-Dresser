import './build-parser.mjs'
import { browserText } from './browser-text.mjs'
import { build } from 'esbuild'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./worker.mjs', import.meta.url))],
  write: false, format: 'esm', bundle: true, loader: {'.html':'text'}, plugins: [browserText]
})
const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const origin = 'https://dresser.test'
const base = 'urn:decentraland:off-chain:base-avatars:'
const link = 'https://wearable-preview.decentraland.org/?disableDefaultWearables=true&bodyShape=' +
  base + 'BaseMale&skin=ffffff&hair=111111&eyes=000000&urn=' + base + 'eyes_00'
const id = 'AbcDefGhiJkl'
function png(width, height) {
  const bytes = Buffer.alloc(64)
  bytes.write('89504e470d0a1a0a0000000d49484452', 'hex')
  bytes.writeUInt32BE(width, 16)
  bytes.writeUInt32BE(height, 20)
  return new Blob([bytes], {type:'image/png'})
}
function submit(env, {look = link, image = png(1080,1350), card = png(1200,630), headers = {}} = {}) {
  const body = new FormData()
  body.set('look', look)
  body.set('image', image)
  body.set('card', card)
  return worker.fetch(new Request(origin + '/looks', {method:'POST',body,headers:{
    Origin: origin, 'Content-Length':'1200', ...headers
  }}), env)
}
const allowed = {UPLOADS: {limit: () => ({success:true})}}
const get = (path, env) => worker.fetch(new Request(origin + path), env)

test('origin, length, rate limit and input checks run before storage', async () => {
  assert.equal((await submit({}, {headers:{Origin:'https://other.test'}})).status,403)
  for (const length of ['0','2000001']) {
    assert.equal((await submit({}, {headers:{'Content-Length':length}})).status,413)
  }
  assert.equal((await submit({UPLOADS:{limit:()=>({success:false})}})).status,429)
  for (const data of [{image:png(1081,1350)}, {card:png(1200,629)}, {look:link+'&eyes=aaaaaa'}, {card:new Blob(['bad'])}]) {
    assert.equal((await submit(allowed,data)).status,400)
  }
})

test('Vercel uses the resolved address and returns the deduplicated page or budget error', async () => {
  const env = {
    CLIENT_IP:'192.0.2.1', STUDIO:new Map(),
    UPLOADS:{limit:({key})=>{assert.equal(key,'photo:192.0.2.1');return {success:true}}},
    OUTFITS:{newId:()=> 'OtherIdOther', save:async()=>({id})}
  }
  const res = await submit(env,{headers:{'CF-Connecting-IP':'192.0.2.2'}})
  assert.equal(res.status,201)
  const data = await res.json()
  assert.equal(data.url,origin+'/'+id)
  assert.ok(decodeURIComponent(data.intent).includes(data.url))
  env.OUTFITS.save = () => ({status:507})
  assert.equal((await submit(env)).status,507)
  env.UPLOADS.limit = ({key}) => {assert.equal(key,'studio:192.0.2.1');return {success:true}}
  const studio = await worker.fetch(new Request(origin+'/studio',{method:'POST',body:link,
    headers:{'Content-Length':String(link.length)}}),env)
  assert.equal(studio.status,201)
  const code = await studio.text()
  assert.equal((await get('/v/'+code,env)).headers.get('Location'),link)
  assert.match(await (await get('/s/'+code,env)).text(),/id="outfit" value="https:/)
})

test('current and legacy cards route to the right PNG and metadata',async()=>{
  const legacy = '1234567890abcdef'
  const env = {OUTFITS:{read:(_,ext)=>ext || link}}
  for (const [path,image,card] of [
    ['/'+id,'/'+id+'.png','summary_large_image'],
    ['/look/v'+legacy,'/outfit-v'+legacy+'.png','summary_large_image'],
    ['/try-'+legacy,'/try-'+legacy+'.png','summary']
  ]) {
    const html = await (await get(path,env)).text()
    assert.ok(html.includes('name="twitter:card" content="'+card+'"'))
    assert.ok(html.includes('name="twitter:image" content="'+origin+image+'"'))
    assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'))
    const response = await get(image,env)
    assert.equal(response.headers.get('Content-Type'),'image/png')
    assert.equal(await response.text(),card==='summary'?'.png':'.card.png')
  }
  assert.equal(await (await get('/'+id+'/photo.png',env)).text(),'.png')
  assert.equal((await get('/bad/path',env)).status,404)
  assert.equal((await get('/'+id,{OUTFITS:{read:()=> 'https://other.test'}})).status,404)
})

test('browser bundle rejects invalid outfits before rendering',async()=>{
  const html = await (await get('/',{})).text()
  const script = html.split('<script type="module">')[1].split('function pasteKeys')[0]
  const parse = runInNewContext(script+';dresserParser.parseLookLink')
  assert.ok(parse(link))
  for (const bad of [link+'&hair=123456',link.replace('disableDefaultWearables=true&',''),link+('&urn='+base+'test').repeat(32)]) {
    assert.equal(parse(bad),null)
  }
})
