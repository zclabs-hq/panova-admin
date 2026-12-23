import type { DataTableDensity, DataTableFilterOption } from '@panova/framework/components/data-table'
import type { OperationFieldChangeResult, OperationHistoryResult, OperationRequestResult } from '@panova/framework/service/api'
import { DAY_MS, DEFAULT_PAGINATION, HOUR_MS } from '@panova/framework/constants'
import { isAttachmentOperation, LOG_SOURCE, OPERATION_TYPE } from '@panova/framework/enums'
import { requiredText, VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { t } from '@panova/framework/locales'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { z } from 'zod'

// 表格实验台的纯 TS 层：类型、下拉选项和演示数据工厂，不含任何 Vue 响应式

/** 示例用户的角色 */
export type SandboxUserRole = 'admin' | 'developer' | 'operator' | 'auditor'
/** 示例用户的状态 */
export type SandboxUserStatus = 'active' | 'disabled' | 'pending'
/** 示例表格的分组方式 */
export type PlaygroundGroupBy = 'none' | 'role' | 'status'

/** 示例表格使用的用户记录 */
export interface SandboxUser {
  id: string
  name: string
  email: string
  role: SandboxUserRole
  status: SandboxUserStatus
  team: string
  city: string
  score: number
  loginCount: number
  taskCount: number
  createdAt: string
  lastLoginAt: string
}

/** 带显示文案的选项 */
export interface LabeledOption<TValue extends string | number> {
  label: string
  value: TValue
}

/** 示例表格可切换的行高密度 */
export const sizeOptions: LabeledOption<DataTableDensity>[] = [
  { label: '紧凑', value: 'sm' },
  { label: '标准', value: 'md' },
  { label: '舒展', value: 'lg' },
]

/** 表格实验台使用全局客户端分页选项 */
export const pageSizeOptions: number[] = [...DEFAULT_PAGINATION.PAGE_SIZES]

/** 示例数据可使用的分组方式 */
export const groupByOptions: LabeledOption<PlaygroundGroupBy>[] = [
  { label: '不分组', value: 'none' },
  { label: '按角色分组', value: 'role' },
  { label: '按状态分组', value: 'status' },
]

/** 角色筛选的选项值 */
export const roleOptions: DataTableFilterOption[] = [
  { label: '管理员', value: 'admin' },
  { label: '开发者', value: 'developer' },
  { label: '运营', value: 'operator' },
  { label: '审计员', value: 'auditor' },
]

/** 账号状态筛选的选项值 */
export const statusOptions: DataTableFilterOption[] = [
  { label: '启用', value: 'active' },
  { label: '停用', value: 'disabled' },
  { label: '待确认', value: 'pending' },
]

/** 团队筛选的选项值 */
export const teamOptions: DataTableFilterOption[] = [
  { label: '平台体验组', value: '平台体验组' },
  { label: '交易增长组', value: '交易增长组' },
  { label: '风险策略组', value: '风险策略组' },
  { label: '客户运营组', value: '客户运营组' },
  { label: '基础架构组', value: '基础架构组' },
]

/** 模拟用户的角色，按顺序循环分配 */
export const SANDBOX_USER_ROLES: SandboxUserRole[] = [
  'admin',
  'developer',
  'operator',
  'auditor',
]

/** 模拟用户的状态，按顺序循环分配 */
export const SANDBOX_USER_STATUSES: SandboxUserStatus[] = ['active', 'disabled', 'pending']

/** 演示数据总量，表格与记录页使用相同数量和生成规则 */
export const MOCK_USER_COUNT = 1000

/** 模拟用户展示名池 */
const names = [
  '林舟',
  '陈曜',
  '周澈',
  '许安',
  '沈南',
  '顾白',
  '陆川',
  '苏禾',
  '程述',
  '秦屿',
]

/** 模拟用户可分配的团队 */
const teams = teamOptions.map(item => String(item.value))

/** 模拟用户所在城市池 */
const cities = ['上海', '杭州', '深圳', '北京', '广州', '成都']

/**
 * 按下标循环取值，同一行每次生成的字段都一样，演示数据可复现
 *
 * @param items 可以循环选取的值
 * @param index 当前演示数据的序号
 * @param fallback 列表为空时使用的默认值
 * @returns 当前下标对应的值
 */
function pickCycled<T>(items: readonly T[], index: number, fallback: T): T {
  return items[index % items.length] ?? fallback
}

/**
 * 生成固定规律的演示用户数据，不使用随机数，刷新后每行内容保持不变
 * 各字段按列能力设计，用不同步长取模错开数值，方便复现筛选和分组结果
 *
 * @param count 要生成的演示数据条数
 * @returns 指定数量、内容固定的演示用户
 */
export function createMockUsers(count: number): SandboxUser[] {
  return Array.from({ length: count }, (_, index) => {
    const sequence = index + 1

    const createdAt = new Date(Date.UTC(2024, index % 12, (index % 26) + 1, 8, index % 60)).toISOString()

    const lastLoginAt = new Date(Date.UTC(2025, (index + 2) % 12, (index % 27) + 1, 10, (index * 3) % 60)).toISOString()

    return {
      id: String(sequence),
      name: `${pickCycled(names, index, '用户')} ${String(sequence).padStart(4, '0')}`,
      email: `user.${String(sequence).padStart(4, '0')}@panova.dev`,
      role: pickCycled(SANDBOX_USER_ROLES, index, 'admin'),
      status: pickCycled(SANDBOX_USER_STATUSES, index, 'active'),
      team: pickCycled(teams, index, '平台体验组'),
      city: pickCycled(cities, index, '上海'),
      score: 55 + (index * 7) % 45,
      loginCount: 8 + (index * 3) % 420,
      taskCount: 3 + (index * 5) % 80,
      createdAt,
      lastLoginAt,
    }
  })
}

/**
 * 将演示用户角色编码转换成列表展示文案
 * @param role 模拟用户角色
 */
export function getRoleLabel(role: SandboxUserRole) {
  return roleOptions.find(option => option.value === role)?.label ?? role
}

/**
 * 将演示用户状态编码转换成列表展示文案
 * @param status 模拟用户状态
 */
export function getStatusLabel(status: SandboxUserStatus) {
  return statusOptions.find(option => option.value === status)?.label ?? status
}

/**
 * 根据演示用户状态返回对应的语义化徽标样式
 * @param status 模拟用户状态
 */
export function getStatusClass(status: SandboxUserStatus) {
  const classMap: Record<SandboxUserStatus, string> = {
    active: TONE_CLASS.primary,
    disabled: TONE_CLASS.muted,
    pending: TONE_CLASS.warning,
  }

  return classMap[status]
}

/**
 * 将演示表格分组方式编码转换成展示文案
 * @param value 需要展示的筛选选项值
 */
export function getGroupByLabel(value: PlaygroundGroupBy) {
  return groupByOptions.find(option => option.value === value)?.label ?? value
}

/**
 * 演示姓名是中文名加空格加序号的格式，取每段首字符拼头像占位字，最多两个字符
 *
 * @param name 要处理的名称
 * @returns 最多两个字符的头像文字
 */
export function getUserInitials(name: string) {
  return name
    .split(' ')
    .map(part => part.slice(0, 1))
    .join('')
    .slice(0, 2)
}

/**
 * 按 ID 查找演示用户；重新生成固定数据后查找，不读取表格中的临时修改
 *
 * @param id 演示用户 ID
 * @returns 对应的演示用户，没有时为 null
 */
export function findMockUser(id: string): Nullable<SandboxUser> {
  return createMockUsers(MOCK_USER_COUNT).find(user => user.id === id) ?? null
}

/**
 * 记录页表单的校验规则：姓名、团队和城市必填，邮箱按全局正则校验
 *
 * @returns 演示用户表单的校验规则
 */
export function createSandboxUserFormSchema() {
  return z.object({
    name: requiredText(),
    email: z.string().trim().regex(VALIDATION_PATTERN.EMAIL, t('page.playground.table.invalidEmail')),
    role: z.literal(SANDBOX_USER_ROLES),
    status: z.literal(SANDBOX_USER_STATUSES),
    team: requiredText(),
    city: requiredText(),
  })
}

/** 记录页表单的字段值 */
export type SandboxUserFormValues = z.infer<ReturnType<typeof createSandboxUserFormSchema>>

/**
 * 记录页表单的初始值：编辑时取详情，新建时给默认角色与状态
 *
 * @param detail 要编辑的演示用户，新建时为 null
 * @returns 表单初始值
 */
export function createSandboxUserForm(detail: Nullable<SandboxUser>): SandboxUserFormValues {
  return {
    name: detail?.name ?? '',
    email: detail?.email ?? '',
    role: detail?.role ?? 'admin',
    status: detail?.status ?? 'active',
    team: detail?.team ?? '',
    city: detail?.city ?? '',
  }
}

/** 一条模拟操作及其所在的接口请求 */
export interface MockOperation {
  /** 操作记录 */
  item: OperationHistoryResult
  /** 操作所在的接口请求；没有接口请求时为 null */
  request: Nullable<OperationRequestResult>
}

/** 接口日志的保留天数，早于它的操作只剩时间和 IP */
const MOCK_API_RETENTION_DAYS = 30

/** 模拟操作人姓名池 */
const operators = ['管理员 林舟', '运营 苏禾', '审计 程述']

/** 模拟用户的个人简介，修改时在末尾追加一句 */
const MOCK_BIO = '负责平台体验组的日常需求评审与上线排期，兼顾新人带教'

/** 追加的简介内容 */
const MOCK_BIO_APPENDIX = '，本季度起同时对接客户运营组'

/** 每 10 个用户中第一个额外生成的评分调整次数，用来演示分页加载 */
const MOCK_EXTRA_SCORE_UPDATES = 24

/**
 * 演示用户的创建人
 *
 * @param user 演示用户
 * @returns 创建人姓名
 */
export function getMockCreator(user: SandboxUser): string {
  return pickCycled(operators, Number(user.id) - 1, '管理员 林舟')
}

/**
 * 一个字段的修改
 *
 * @param field 属性名
 * @param before 修改前的值，创建时为 undefined
 * @param after 修改后的值
 * @returns 字段修改
 */
function fieldChange(field: string, before: unknown, after: unknown): OperationFieldChangeResult {
  // 创建时没有旧行
  const created = before === undefined

  return {
    field,
    valueType: typeof after === 'number'
      ? 'number'
      : 'string',
    before: created
      ? null
      : before,
    after,
    beforePresent: !created,
    afterPresent: true,
    masked: false,
  }
}

/**
 * 操作所在的接口请求；超过保留期时只剩时间和客户端 IP，附件类操作连 IP 也没有
 *
 * @param item 操作记录
 * @param now 生成数据的基准时刻
 * @param route 接口路由
 * @param method HTTP 方法
 * @param clientIp 客户端 IP
 * @returns 接口请求
 */
function mockRequest(item: OperationHistoryResult, now: number, route: string, method: string, clientIp: string): OperationRequestResult {
  const expired = now - Date.parse(item.occurredAt) > MOCK_API_RETENTION_DAYS * DAY_MS

  if (expired) {
    return {
      method: null,
      route: null,
      httpStatus: null,
      result: null,
      durationMs: null,
      // 附件类操作的 IP 不在数据变更里，过期后就没有了
      clientIp: isAttachmentOperation(item.operationType)
        ? null
        : clientIp,
      clientRegion: null,
      occurredAt: item.occurredAt,
      expired: true,
    }
  }
  return {
    method,
    route,
    httpStatus: 200,
    result: 'SUCCESS',
    durationMs: 40 + (item.id.length * 13) % 160,
    clientIp,
    clientRegion: '上海',
    occurredAt: item.occurredAt,
    expired: false,
  }
}

/**
 * 生成从新到旧的演示操作记录，覆盖字段折叠、附件、关联变更和日志过期场景
 *
 * @param user 演示用户
 * @param now 生成数据的基准时刻，毫秒
 * @returns 操作记录及其接口请求
 */
export function createMockOperations(user: SandboxUser, now: number): MockOperation[] {
  const index = Number(user.id) - 1

  const creator = getMockCreator(user)

  const editor = pickCycled(operators, index + 1, '运营 苏禾')

  const route = '/sys/user/{id}'

  const clientIp = `10.20.${index % 250}.${(index * 7) % 250 + 1}`

  /**
   * 操作所在的接口请求
   *
   * @param item 操作记录
   * @param path 接口路由
   * @param method HTTP 方法
   * @returns 接口请求
   */
  function request(item: OperationHistoryResult, path: string, method: string): OperationRequestResult {
    return mockRequest(item, now, path, method, clientIp)
  }

  /**
   * 按距今时长生成一条操作
   *
   * @param key 用户内唯一的操作序号
   * @param ago 距今毫秒数
   * @param fields 与默认值不同的字段
   * @returns 操作记录
   */
  function operation(key: string, ago: number, fields: Partial<OperationHistoryResult>): OperationHistoryResult {
    return {
      id: `${user.id}-${key}`,
      operationType: OPERATION_TYPE.UPDATE,
      source: LOG_SOURCE.WEB,
      content: null,
      reason: null,
      occurredAt: new Date(now - ago).toISOString(),
      actorName: editor,
      effectiveUserName: null,
      extra: {},
      changes: [],
      relatedChanges: [],
      ...fields,
    }
  }

  // 1. 固定的七条操作，每类演示场景各一条

  // 创建：六个字段，抽屉里收起成“+4 项”；接口日志已过期
  const created = operation('create', 60 * DAY_MS, {
    operationType: OPERATION_TYPE.CREATE,
    content: '创建用户',
    actorName: creator,
    changes: [
      fieldChange('name', undefined, user.name),
      fieldChange('email', undefined, user.email),
      fieldChange('role', undefined, user.role),
      fieldChange('status', undefined, user.status),
      fieldChange('team', undefined, user.team),
      fieldChange('city', undefined, user.city),
    ],
  })

  // 上传三个附件，收起成 +1；接口日志已过期，附件类不显示 IP
  const uploaded = operation('upload', 45 * DAY_MS, {
    operationType: OPERATION_TYPE.FILE_UPLOAD,
    content: '上传附件',
    extra: {
      files: [
        { id: `${user.id}-f1`, name: '入职登记表.pdf' },
        { id: `${user.id}-f2`, name: '身份证复印件.png' },
        { id: `${user.id}-f3`, name: '劳动合同.pdf' },
      ],
    },
  })

  // 一次请求同时改了角色和岗位关联表
  const reassigned = operation('role', 20 * DAY_MS, {
    content: '修改用户',
    changes: [
      fieldChange('role', 'developer', user.role),
      fieldChange('team', '基础架构组', user.team),
    ],
    relatedChanges: [
      { tableName: 'sys_user_role', rowCount: 2 },
      { tableName: 'sys_user_post', rowCount: 1 },
    ],
  })

  // 未经系统的直接修改：没有操作人和接口请求
  const direct = operation('direct', 12 * DAY_MS, {
    source: LOG_SOURCE.DATABASE,
    actorName: null,
    changes: [
      fieldChange('score', user.score - 12, user.score),
    ],
  })

  // 长文本只在末尾追加，标出新增部分
  const described = operation('bio', 5 * DAY_MS, {
    content: '修改用户',
    changes: [
      fieldChange('bio', MOCK_BIO, `${MOCK_BIO}${MOCK_BIO_APPENDIX}`),
    ],
  })

  // 重置密码：修改类操作，标题取操作内容
  const reset = operation('reset', 2 * DAY_MS, {
    operationType: OPERATION_TYPE.UPDATE,
    content: '重置登录密码',
    reason: '用户忘记密码，电话核实后重置',
  })

  const removed = operation('remove-file', 2 * HOUR_MS, {
    operationType: OPERATION_TYPE.FILE_REMOVE,
    content: '删除附件',
    extra: {
      files: [
        { id: `${user.id}-f2`, name: '身份证复印件.png' },
      ],
    },
  })

  const fixed: MockOperation[] = [
    {
      item: removed,
      request: request(removed, `${route}/files`, 'DELETE'),
    },
    {
      item: reset,
      request: request(reset, `${route}/reset-password`, 'POST'),
    },
    {
      item: described,
      request: request(described, route, 'PUT'),
    },
    { item: direct, request: null },
    {
      item: reassigned,
      request: request(reassigned, route, 'PUT'),
    },
    {
      item: uploaded,
      request: request(uploaded, `${route}/files`, 'POST'),
    },
    {
      item: created,
      request: request(created, '/sys/user', 'POST'),
    },
  ]

  if (index % 10 !== 0)
    return fixed

  // 2. 每 10 个用户的第一个再加每天一次的评分调整，超过一页，演示“加载更多”
  const extra = Array.from({ length: MOCK_EXTRA_SCORE_UPDATES }, (_, step): MockOperation => {
    const item = operation(`score-${step + 1}`, (step + 1) * DAY_MS + 6 * HOUR_MS, {
      content: '调整评分',
      changes: [
        fieldChange('score', user.score - step - 1, user.score - step),
      ],
    })

    return {
      item,
      request: request(item, `${route}/score`, 'PUT'),
    }
  })

  return [
    ...fixed,
    ...extra,
  ].toSorted((left, right) => right.item.occurredAt.localeCompare(left.item.occurredAt))
}
