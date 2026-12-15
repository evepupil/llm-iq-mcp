import type { SelfTestSession } from '../domain/self-test-session.js'
import type { SubmitResult } from '../services/self-test-service.js'
import { formatSessionScore } from './report-text.js'

/** 自测流程里给模型看的文字：开题说明、提交回执。 */

/** 交给子代理的那一行提交说明。子代理只拿到题目原文和这一行。 */
export function submitLine(sessionId: string, question: number): string {
  return (
    `When done, call the fingerprint_submit tool with session_id="${sessionId}", question=${question}, ` +
    'answer=<your integers only>. If it is rejected, answer the same question again.'
  )
}

export function formatStarted(session: SelfTestSession): string {
  const about = [
    session.label === null ? null : `label: ${session.label}`,
    session.claimedModel === null ? null : `claimed model: ${session.claimedModel}`,
  ].filter((part) => part !== null)
  const lines = [
    `Fingerprint session ${session.id} started${about.length > 0 ? ` (${about.join('; ')})` : ''}.`,
    `It has ${session.challenges.length} questions. Each must be answered independently, by first instinct, with no tools or code.`,
    '',
    'How to answer:',
    '- Preferred: give each question to its own fresh subagent running the model under test, all in parallel. ' +
      'Pass the subagent ONLY the question text and that question\'s "Submit" line below. ' +
      'If a subagent cannot call MCP tools, have it return just the integers and submit them yourself.',
    '- If you cannot launch subagents: answer the questions yourself, one at a time, submitting each with fingerprint_submit.',
    '- Never generate, edit or sort the integers with code. Put only the integers in `answer`.',
  ]
  session.challenges.forEach((challenge, index) => {
    const question = index + 1
    lines.push(
      '',
      `===== Question ${question} (asks for ${challenge.expected_count} integers) =====`,
      challenge.prompt,
      `Submit: ${submitLine(session.id, question)}`,
    )
  })
  return lines.join('\n')
}

/** 提交回执。会话收齐时附上结果报告。 */
export function formatSubmitResult(result: SubmitResult, question: number): string {
  if (result.kind === 'not_found') {
    return `Session ${result.sessionId} not found. It may have expired or the MCP server restarted; start a new one with fingerprint_start.`
  }
  const { outcome, session, score } = result
  switch (outcome.kind) {
    case 'invalid_question':
      return `Question must be a number from 1 to ${outcome.questionCount}.`
    case 'already_complete':
      return `All answers for session ${session.id} are already in. Call fingerprint_report to see the result.`
    case 'too_few_numbers':
      return (
        `Rejected: found ${outcome.found} integers between 1 and 355, need at least ${outcome.minimum} ` +
        `(the question asks for ${outcome.expected}). Answer question ${question} again, writing the integers directly.`
      )
    case 'accepted':
      if (score === null) {
        return (
          `Question ${question} accepted (${outcome.found} integers, ${outcome.expected} requested). ` +
          `Still waiting for question ${outcome.pending.join(', ')}.`
        )
      }
      return `Question ${question} accepted. All answers received.\n\n${formatSessionScore(score)}`
  }
}
