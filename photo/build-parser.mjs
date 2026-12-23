// Inline the same parser in the browser, scene and worker. The IIFE isolates its constants.
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

await build({
  absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
  stdin: {contents: "export {parseLookLink} from '../src/lookLink.ts'", resolveDir: fileURLToPath(new URL('.', import.meta.url))},
  format: 'iife', globalName: 'dresserParser', bundle: true, minify: true,
  outfile: 'parser.browser.js'
})
