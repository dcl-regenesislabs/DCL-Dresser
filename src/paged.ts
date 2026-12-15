// A list that loads page by page. The UI re-renders every frame and reads it directly.
import { executeTask } from '@dcl/sdk/ecs'

export const PAGE_SIZE = 30

type Fetcher<T> = (page: number) => Promise<{ items: T[]; total: number }>

export class Paged<T> {
  items: T[] = []
  total = 0
  loading = false
  error = ''
  private page = 0
  private request = 0
  private fetcher: Fetcher<T> | null = null

  constructor(private keyOf: (item: T) => string) {}

  /** Empties the list and loads the first page of something new */
  reset(fetcher: Fetcher<T>): void {
    this.fetcher = fetcher
    this.items = []
    this.total = 0
    this.page = 0
    this.load()
  }

  hasMore(): boolean {
    return (this.page + 1) * PAGE_SIZE < this.total
  }

  /** Loads the next page, or retries the current one after an error */
  more(): void {
    if (this.loading) return
    if (!this.error && this.hasMore()) this.page++
    this.load()
  }

  private load(): void {
    const fetcher = this.fetcher
    if (!fetcher) return
    const request = ++this.request
    this.loading = true
    this.error = ''

    executeTask(async () => {
      try {
        const result = await fetcher(this.page)
        if (request !== this.request) return // something newer replaced this
        const known = new Set(this.items.map(this.keyOf))
        this.items = this.items.concat(result.items.filter((i) => !known.has(this.keyOf(i))))
        this.total = this.items.length === 0 ? 0 : result.total
      } catch (error) {
        if (request !== this.request) return
        console.error('[paged] load failed', error)
        this.error = 'Could not reach the Marketplace.'
      }
      this.loading = false
    })
  }
}
