/** 部分 Long 指标按数字字符串返回，空字符串表示未采集 */
export type MonitorMetric = number | `${number}` | ''

/** 组件健康状态 */
export type MonitorHealthStatus = 'UP' | 'DOWN' | 'OUT_OF_SERVICE' | 'UNKNOWN'

/** 单个组件的健康状态 */
export interface MonitorHealthPart {
  name: string
  status: MonitorHealthStatus
}

/** 单个接口的耗时统计 */
export interface MonitorHttpRoute {
  route: string
  count: MonitorMetric
  avgTimeMs: MonitorMetric
  maxTimeMs: MonitorMetric
}

/** 单个后端实例的监控快照 */
export interface MonitorInstanceResult {
  instanceId: string
  capturedAt: string
  health: {
    status: MonitorHealthStatus
    components: MonitorHealthPart[]
  }
  runtime: {
    javaVersion: string
    osName: string
    osArch: string
    startedAt: string
    uptimeSeconds: MonitorMetric
  }
  cpu: {
    systemUsage: MonitorMetric
    processUsage: MonitorMetric
    cores: MonitorMetric
    loadAverage: MonitorMetric
  }
  memory: {
    heapUsed: MonitorMetric
    heapMax: MonitorMetric
    nonHeapUsed: MonitorMetric
    directUsed: MonitorMetric
    physicalTotal: MonitorMetric
    physicalFree: MonitorMetric
  }
  disk: {
    total: MonitorMetric
    free: MonitorMetric
  }
  jvm: {
    gcCount: MonitorMetric
    gcPauseMs: MonitorMetric
    gcMaxPauseMs: MonitorMetric
    threadsLive: MonitorMetric
    threadsPeak: MonitorMetric
    threadsDaemon: MonitorMetric
    classesLoaded: MonitorMetric
  }
  datasource: {
    active: MonitorMetric
    idle: MonitorMetric
    pending: MonitorMetric
    max: MonitorMetric
    timeouts: MonitorMetric
  }
  tomcat: {
    busy: MonitorMetric
    current: MonitorMetric
    max: MonitorMetric
  }
  http: {
    requestCount: MonitorMetric
    errorCount: MonitorMetric
    totalTimeMs: MonitorMetric
    maxTimeMs: MonitorMetric
    slowestRoutes: MonitorHttpRoute[]
  }
  logEvents: {
    errors: MonitorMetric
    warns: MonitorMetric
  }
}

/** 各实例共用的 Redis 服务状态 */
export interface MonitorRedisResult {
  version: string
  usedMemoryBytes: MonitorMetric
  connectedClients: MonitorMetric
  keyCount: MonitorMetric
  hitRate: MonitorMetric
}

/** 外部或全系统依赖的健康状态 */
export type MonitorDependencyStatus = 'UP' | 'DOWN' | 'DISABLED' | 'UNKNOWN'

/** PostgreSQL 运行状态 */
export interface MonitorPostgresDependencyResult {
  status: MonitorDependencyStatus
  activeConnections: MonitorMetric
  longRunningQueries: MonitorMetric
  blockedLocks: MonitorMetric
}

/** 后台异步任务队列状态 */
export interface MonitorTaskQueueDependencyResult {
  pendingCount: number
  runningCount: number
  failedLast24h: number
}

/** 消息投递队列积压状态 */
export interface MonitorMessageQueueDependencyResult {
  pendingCount: number
  failedLast24h: number
}

/** 可选外部依赖服务健康状态 */
export interface MonitorExternalServiceDependencyResult {
  code: string
  status: MonitorDependencyStatus
  failedCount24h: MonitorMetric
  detail: string
}

/** 全系统依赖组件与后台队列健康总览 */
export interface MonitorDependenciesResult {
  postgres: MonitorPostgresDependencyResult
  taskQueue: MonitorTaskQueueDependencyResult
  messageQueue: MonitorMessageQueueDependencyResult
  jobServer: MonitorExternalServiceDependencyResult
  pdfConversion: MonitorExternalServiceDependencyResult
  extraServices: MonitorExternalServiceDependencyResult[]
}

/** 历史趋势查询时间范围 */
export type MonitorTrendRange = '1h' | '6h' | '24h'

/** 历史趋势查询参数 */
export interface MonitorTrendQueryParams {
  instanceId?: string
  range?: MonitorTrendRange
}

/** 单个历史趋势采样点 */
export interface MonitorTrendPointResult {
  capturedAt: number
  systemCpuPercent: MonitorMetric
  processCpuPercent: MonitorMetric
  heapUsagePercent: MonitorMetric
  dbActiveConnections: MonitorMetric
  requestDelta: MonitorMetric
  errorDelta: MonitorMetric
  requestRate: MonitorMetric
  avgTimeMs: MonitorMetric
}

/** 单个实例的历史趋势查询结果 */
export interface MonitorTrendResult {
  instanceId: string
  range: MonitorTrendRange
  points: MonitorTrendPointResult[]
}

/** 系统监控概览 */
export interface MonitorOverviewResult {
  currentInstanceId: string
  redis: MonitorRedisResult
  instances: MonitorInstanceResult[]
  dependencies?: MonitorDependenciesResult
}
