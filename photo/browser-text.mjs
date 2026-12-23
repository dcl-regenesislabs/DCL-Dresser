import { readFile } from 'node:fs/promises'

export const browserText = {
  name: 'browser-text',
  setup(build) {
    build.onLoad({filter: /\.browser\.js$/}, async ({path}) => ({
      contents: await readFile(path, 'utf8'), loader: 'text'
    }))
  }
}
