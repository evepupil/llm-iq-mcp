import type { Analysis, AnalysisResult, Challenge } from 'lmfpd-sdk'

/** 测试用的分析结果：只填本项目会读的字段，其余给合法的占位值。 */
export function fakeAnalysis(models: readonly string[], decision: Analysis['decision'] = 'scored'): Analysis {
  const results: AnalysisResult[] = models.map((model, index) => ({
    model,
    display_name: model,
    family: model.split('-')[0] ?? model,
    family_name: model.split('-')[0] ?? model,
    score: 3 - index,
    probability: index === 0 ? 0.7 : 0.3 / models.length,
  }))
  return {
    decision,
    prediction: models[0] ?? '',
    prediction_name: models[0] ?? '',
    family_prediction: '',
    family_prediction_name: '',
    results,
    ranking_score: null,
    probability: results[0]?.probability ?? null,
    probability_status: 'reference_calibrated',
    probability_scope: null,
    calibration: null,
    used_outputs: 3,
    diagnostics: [],
    sequence: null,
    method: 'test',
    model_version: { base_sha256: '' },
    evidence: { insufficient: true, label: '', reason: '', threshold: null, method: '' },
  }
}

export function fakeChallenges(count: number): Challenge[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `probe-${index + 1}`,
    expected_count: 300 + index,
    prompt: `question ${index + 1}`,
  }))
}

/** 生成 n 个 1–355 的整数，用逗号连起来。 */
export function numbers(count: number): string {
  return Array.from({ length: count }, (_, index) => ((index * 37) % 355) + 1).join(', ')
}

/** 测试用解析器：数出逗号分隔的整数。 */
export function parseCsv(text: string): number[] {
  return text
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((value) => Number.isInteger(value) && value >= 1 && value <= 355)
}
