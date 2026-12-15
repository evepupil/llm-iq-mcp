import type { Analysis, Output } from 'lmfpd-sdk'

/** 本项目用到的检测器能力。抽成接口，单测里可以换成假的。 */
export interface FingerprintDetector {
  /** 参考库的构建时间，标识数据版本。 */
  readonly builtAt: string
  analyze(outputs: Output[]): Analysis
}

/**
 * 参考数据第一次要下载（约 3.6 MB，慢的时候上百秒），所以检测器懒加载、只加载一次，
 * 服务启动时在后台预热。加载失败不缓存失败结果，下次调用会重新尝试。
 */
export class DetectorProvider {
  readonly #load: () => Promise<FingerprintDetector>
  #pending: Promise<FingerprintDetector> | null = null

  constructor(load: () => Promise<FingerprintDetector>) {
    this.#load = load
  }

  get(): Promise<FingerprintDetector> {
    if (this.#pending === null) {
      const pending = this.#load()
      this.#pending = pending
      pending.catch(() => {
        if (this.#pending === pending) this.#pending = null
      })
    }
    return this.#pending
  }

  /** 后台预热；失败只记日志，等真正用到时再重试。 */
  preload(onError: (error: unknown) => void): void {
    this.get().catch(onError)
  }
}
