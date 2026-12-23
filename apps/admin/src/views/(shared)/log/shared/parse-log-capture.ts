import { LOG_CAPTURE_STATUS } from '@panova/framework/enums'
import { parseLogJsonText } from './parse-json-text'

/** 单侧正文的采集元数据；解析失败时不推断原正文为空 */
export interface LogCaptureBodyMeta {
  /** 元数据是否从嵌套字段成功读出 */
  available: boolean
  /** 已识别的采集状态；未知值保留原文字 */
  status: string | null
  /** 后端给出的跳过或省略原因 */
  reason: string | null
  /** 实际保存字节数 */
  storedBytes: number | null
  /** 观察到的原始字节数 */
  observedBytes: number | null
}

/** 一次调用的请求、响应采集结果 */
export interface LogCaptureMeta {
  /** 整段 capture JSON 是否能按对象解析 */
  available: boolean
  request: LogCaptureBodyMeta
  response: LogCaptureBodyMeta
}

/**
 * 表示正文采集元数据不可用，区别于已确认正文为空
 */
function emptyBodyMeta(): LogCaptureBodyMeta {
  return {
    available: false,
    status: null,
    reason: null,
    storedBytes: null,
    observedBytes: null,
  }
}

/**
 * 读取非空文本标量，其余输入按缺失处理
 * @param value 采集元数据中的未知标量，随后收窄为字符串
 */
function readOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0
    ? value
    : null
}

/**
 * 只接受有限数值，未知类型与无穷值按缺失处理
 * @param value 采集元数据中的未知标量，随后收窄为数值
 */
function readOptionalNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : null
}

/**
 * 按字段验证正文采集元数据，不将未知状态误判为空正文
 * @param raw 已解析但尚未验证结构的采集元数据
 */
function readBodyMeta(raw: unknown): LogCaptureBodyMeta {
  if (typeof raw !== 'object' || raw === null) {
    return emptyBodyMeta()
  }

  const statusValue = Reflect.get(raw, 'status')

  const status = typeof statusValue === 'string' && statusValue.length > 0
    ? statusValue
    : null

  return {
    available: true,
    status,
    reason: readOptionalString(Reflect.get(raw, 'reason')),
    storedBytes: readOptionalNumber(Reflect.get(raw, 'stored_bytes')),
    observedBytes: readOptionalNumber(Reflect.get(raw, 'observed_bytes')),
  }
}

/**
 * 从 capture JSON 分别读取 request_body 与 response_body，不看顶层 status
 * @param raw 日志正文对应的元数据 JSON 原文
 */
export function parseLogCapture(raw: Nullable<string>): LogCaptureMeta {
  const inspected = parseLogJsonText(raw)

  if (inspected.kind !== 'parsed' || typeof inspected.value !== 'object' || inspected.value === null) {
    return {
      available: false,
      request: emptyBodyMeta(),
      response: emptyBodyMeta(),
    }
  }
  return {
    available: true,
    request: readBodyMeta(Reflect.get(inspected.value, 'request_body')),
    response: readBodyMeta(Reflect.get(inspected.value, 'response_body')),
  }
}

/** 各类未完整采集情况对应的提示键 */
const BODY_NOTICE_KEYS = {
  empty: 'page.log.api.bodyEmpty',
  skipped: 'page.log.api.bodySkipped',
  omitted: 'page.log.api.bodyOmitted',
  truncated: 'page.log.api.bodyTruncated',
  stored: '',
  unknown: 'page.log.api.bodyUnknown',
  unavailable: 'page.log.api.bodyUnavailable',
} satisfies Record<LogCapturedBodyKind, string>

/**
 * 正文提示词条；STORED 只展示原文，不额外说“没有正文”
 * @param kind 正文采集结果类别，用于选择解释文案
 */
export function capturedBodyNoticeKey(kind: LogCapturedBodyKind): string {
  return BODY_NOTICE_KEYS[kind]
}

/** 正文面板要展示的采集结果，不根据 null 正文推断原请求没有正文 */
export type LogCapturedBodyKind =
  | 'empty'
  | 'skipped'
  | 'omitted'
  | 'truncated'
  | 'stored'
  | 'unknown'
  | 'unavailable'

/** 日志捕获内容的展示视图 */
export interface LogCapturedBodyView {
  kind: LogCapturedBodyKind
  /** 需要原样展示的正文或截断片段 */
  text: string | null
}

/**
 * 结合采集元数据和已加载正文，决定提示还是展示片段
 * 元数据缺失或损坏时保持中性，不说成权限拒绝，也不说成原正文为空
 * @param rawBody 存储层返回的正文原文，可为空
 * @param meta 正文采集的状态与截断信息
 */
export function toCapturedBodyView(
  rawBody: Nullable<string>,
  meta: LogCaptureBodyMeta,
): LogCapturedBodyView {
  // 1. 采集元数据不可用时保持中性：无正文记为不可用，有正文按未知原样展示
  if (!meta.available) {
    if (rawBody == null || rawBody === '') {
      return { kind: 'unavailable', text: null }
    }
    return { kind: 'unknown', text: rawBody }
  }

  // 2. 无正文状态直接返回对应的提示类型
  if (meta.status === LOG_CAPTURE_STATUS.EMPTY) {
    return { kind: 'empty', text: null }
  }
  if (meta.status === LOG_CAPTURE_STATUS.SKIPPED) {
    return { kind: 'skipped', text: null }
  }
  if (meta.status === LOG_CAPTURE_STATUS.OMITTED) {
    return { kind: 'omitted', text: null }
  }

  // 3. 已保存或截断状态原样返回正文片段
  if (meta.status === LOG_CAPTURE_STATUS.TRUNCATED) {
    return { kind: 'truncated', text: rawBody ?? '' }
  }
  if (meta.status === LOG_CAPTURE_STATUS.STORED) {
    return { kind: 'stored', text: rawBody ?? '' }
  }

  // 4. 其余未知状态按是否包含正文决定展示方式
  if (rawBody == null || rawBody === '') {
    return { kind: 'unknown', text: null }
  }
  return { kind: 'unknown', text: rawBody }
}
