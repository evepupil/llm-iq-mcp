/**
 * 内存里的会话存储，随 MCP 进程存活。
 * 过期会话在读写时顺手清掉；数量超上限时先淘汰最早的，防止长时间运行占满内存。
 */
export class SessionStore<T extends { readonly id: string; readonly createdAt: number }> {
  readonly #items = new Map<string, T>()
  readonly #ttlMs: number
  readonly #maxSize: number
  readonly #now: () => number

  constructor(options: { ttlMs: number; maxSize: number; now: () => number }) {
    this.#ttlMs = options.ttlMs
    this.#maxSize = options.maxSize
    this.#now = options.now
  }

  add(item: T): void {
    this.#prune()
    this.#items.set(item.id, item)
    // Map 按插入顺序遍历，第一个就是最早的。
    while (this.#items.size > this.#maxSize) {
      const oldest = this.#items.keys().next().value
      if (oldest === undefined) break
      this.#items.delete(oldest)
    }
  }

  get(id: string): T | undefined {
    this.#prune()
    return this.#items.get(id)
  }

  #prune(): void {
    const cutoff = this.#now() - this.#ttlMs
    for (const [id, item] of this.#items) {
      if (item.createdAt < cutoff) this.#items.delete(id)
    }
  }
}
