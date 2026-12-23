/** JSON 检查结果，包含展示方式、原文和无法格式化的原因 */
export interface LogJsonParseResult {
  /** JSON 内容属于空值、可解析内容或需保留的原文 */
  kind: 'empty' | 'parsed' | 'raw'
  /** 待展示或检查的日志原文 */
  raw: string
  /** 安全解析后得到的 JSON 值 */
  value?: unknown
  /** 保留原文的原因，区分解析失败与整数精度风险 */
  reason?: 'invalid' | 'unsafe-integer'
}

/** 展示用 JSON 文本；格式化失败时退回原文 */
export interface LogJsonDisplayResult {
  /** 空内容、已缩进排版或无法解析的原文 */
  kind: 'empty' | 'formatted' | 'raw'
  /** 页面和复制按钮使用的文本 */
  text: string
  /** 只有语法错误才保留原文提示 */
  reason?: 'invalid'
}

/** 先匹配完整字符串，避免把引号里的数字当成 JSON number */
const JSON_STRING_OR_NUMBER = /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?/gi

/**
 * 仅在 JSON 可安全解析时提供对象值；遇到无效 JSON、溢出数字或不安全整数时保留原文
 * @param raw 待检查的日志 JSON 原文，可为空
 */
export function parseLogJsonText(raw: Nullable<string>): LogJsonParseResult {
  if (raw == null || raw.trim() === '') {
    return { kind: 'empty', raw: raw ?? '' }
  }
  if (hasUnsafeJsonNumber(raw)) {
    return { kind: 'raw', raw, reason: 'unsafe-integer' }
  }
  try {
    return {
      kind: 'parsed',
      raw,
      value: JSON.parse(raw),
    }
  }
  catch {
    return { kind: 'raw', raw, reason: 'invalid' }
  }
}

/**
 * 合法 JSON 缩进排版；超大整数先占位再还原，避免被 `JSON.parse` 改写
 * @param raw 需要保留数值精度的 JSON 原文
 */
export function formatLogJsonDisplay(raw: Nullable<string>): LogJsonDisplayResult {
  if (raw == null || raw.trim() === '') {
    return { kind: 'empty', text: raw ?? '' }
  }

  const tokens: string[] = []

  const source = raw.replace(JSON_STRING_OR_NUMBER, (token) => {
    if (token.startsWith('"') || !isUnsafeJsonNumber(token)) {
      return token
    }
    tokens.push(token)
    return `"$${tokens.length - 1}$"`
  })

  try {
    const pretty = JSON.stringify(JSON.parse(source), null, 2)

    return {
      kind: 'formatted',
      text: tokens.reduce((text, token, index) => text.replace(`"$${index}$"`, token), pretty),
    }
  }
  catch {
    return { kind: 'raw', text: raw, reason: 'invalid' }
  }
}

/**
 * 检测 JSON 数值中是否存在 JavaScript 无法安全保留的精度
 * @param raw 待检查数值精度的 JSON 原文
 */
function hasUnsafeJsonNumber(raw: string): boolean {
  return [
    ...raw.matchAll(JSON_STRING_OR_NUMBER),
  ].some(match => !match[0].startsWith('"') && isUnsafeJsonNumber(match[0]))
}

/**
 * 判断单个 JSON 数值按 JavaScript 数字解析后是否会丢失精度
 * @param token 待判定是否会丢失精度的数值 token
 */
function isUnsafeJsonNumber(token: string): boolean {
  const value = Number(token)

  return !Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))
}
