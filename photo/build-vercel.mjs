import { browserText } from './browser-text.mjs'
import './build-parser.mjs'
import { build } from 'esbuild'
import { mkdir, writeFile, access } from 'node:fs/promises'
import { resolve } from 'node:path'

const output = resolve(process.argv[2] || '.vercel/output')
const fn = output + '/functions/api.func'
await mkdir(fn, {recursive:true})
await build({
  entryPoints: ['vercel.mjs'], platform: 'node', target: 'node22', bundle: true,
  format: 'cjs', outfile: fn + '/handler.js', loader: {'.html':'text'},
  plugins: [browserText]
})
const json = (path, data) => writeFile(path, JSON.stringify(data))
await writeFile(fn + '/index.js', "module.exports = require('./handler.js').default\n")
await json(fn + '/.vc-config.json', {runtime:'nodejs22.x',handler:'index.js',launcherType:'Nodejs'})
const routes = []
// Preserve the original static demo when deploying alongside it.
if (await access(output + '/static/try.html').then(() => true, () => false)) {
  routes.push({src:'^/try$',dest:'/try.html'})
}
routes.push({handle:'filesystem'}, {src:'^/(.*)$',dest:'/api?resource=/$1'})
await json(output + '/config.json', {version:3,routes})
