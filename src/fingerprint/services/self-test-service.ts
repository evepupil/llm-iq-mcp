import type { Analysis, Challenge } from 'lmfpd-sdk'
import { type ClaimCheck, checkClaim } from '../domain/claim-check.js'
import {
  createSession,
  isComplete,
  pendingQuestions,
  QUESTIONS_PER_SESSION,
  type SelfTestSession,
  type SubmitOutcome,
  sessionOutputs,
  submitAnswer,
} from '../domain/self-test-session.js'
import type { DetectorProvider } from './detector-provider.js'
import type { SessionStore } from './session-store.js'

export interface SelfTestDeps {
  readonly store: SessionStore<SelfTestSession>
  readonly detector: DetectorProvider
  readonly generateChallenges: (count: number) => Challenge[]
  readonly parseNumbers: (text: string) => readonly number[]
  readonly newId: () => string
  readonly now: () => number
}

/** 一个会话当前的结果状态。 */
export type SessionScore =
  | { readonly kind: 'not_found'; readonly sessionId: string }
  | { readonly kind: 'pending'; readonly session: SelfTestSession; readonly pending: number[] }
  | { readonly kind: 'failed'; readonly session: SelfTestSession; readonly error: string }
  | {
      readonly kind: 'scored'
      readonly session: SelfTestSession
      readonly analysis: Analysis
      readonly claim: ClaimCheck | null
    }

export type SubmitResult =
  | { readonly kind: 'not_found'; readonly sessionId: string }
  | {
      readonly kind: 'submitted'
      readonly session: SelfTestSession
      readonly outcome: SubmitOutcome
      /** 这次提交让会话收齐时，附上打分结果。 */
      readonly score: SessionScore | null
    }

/** 用例：测当前客户端里的模型。出题 → 收答案 → 收齐打分 → 出报告。 */
export class SelfTestService {
  readonly #deps: SelfTestDeps

  constructor(deps: SelfTestDeps) {
    this.#deps = deps
  }

  start(input: { label?: string | undefined; claimedModel?: string | undefined }): SelfTestSession {
    const session = createSession({
      id: this.#deps.newId(),
      label: input.label?.trim() || null,
      claimedModel: input.claimedModel?.trim() || null,
      createdAt: this.#deps.now(),
      challenges: this.#deps.generateChallenges(QUESTIONS_PER_SESSION),
    })
    this.#deps.store.add(session)
    return session
  }

  async submit(input: { sessionId: string; question: number; answer: string }): Promise<SubmitResult> {
    const session = this.#deps.store.get(input.sessionId)
    if (session === undefined) return { kind: 'not_found', sessionId: input.sessionId }
    const outcome = submitAnswer(session, input.question, input.answer, this.#deps.parseNumbers)
    const justCompleted = outcome.kind === 'accepted' && outcome.pending.length === 0
    const score = justCompleted ? await this.#score(session) : null
    return { kind: 'submitted', session, outcome, score }
  }

  async report(sessionIds: readonly string[]): Promise<SessionScore[]> {
    return Promise.all(
      sessionIds.map(async (sessionId): Promise<SessionScore> => {
        const session = this.#deps.store.get(sessionId)
        return session === undefined ? { kind: 'not_found', sessionId } : this.#score(session)
      }),
    )
  }

  /** 收齐才打分；结果缓存在会话上，参考数据暂时不可用时返回 failed，之后可再查。 */
  async #score(session: SelfTestSession): Promise<SessionScore> {
    if (!isComplete(session)) return { kind: 'pending', session, pending: pendingQuestions(session) }
    try {
      if (session.analysis === null) {
        const detector = await this.#deps.detector.get()
        session.analysis = detector.analyze(sessionOutputs(session))
      }
      const analysis = session.analysis
      const claim = session.claimedModel === null ? null : checkClaim(session.claimedModel, analysis.results)
      return { kind: 'scored', session, analysis, claim }
    } catch (error) {
      return { kind: 'failed', session, error: error instanceof Error ? error.message : String(error) }
    }
  }
}
