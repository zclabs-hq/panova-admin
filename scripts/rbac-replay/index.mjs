#!/usr/bin/env node
import { isNotNil } from 'es-toolkit'
import { createClient, loadFileTemplateAsset, loadJson, replayParts } from './client.mjs'
import { replayAnnouncementsAndMessagesOnly, replayBaseline } from './replay.mjs'

/** 公告 sectionCode 取自后端 announcement_section 字典，增删栏目时同步更新这里 */
const ANNOUNCEMENT_SECTION_VALUES = new Set(['notice', 'regulation', 'personnel', 'news', 'maintenance'])

/** 输出基线导入脚本的参数说明与用法 */
function printHelp(parts) {
  console.log(`
RBAC 基线回灌 — 通过后端 HTTP API 写入 mock/rbac-baseline 与已安装插件 mock/ 下的演示数据
菜单、套餐、内置角色与编号规则等系统数据由后端 Flyway 迁移写入，本脚本只读取、不创建

用法:
  node scripts/rbac-replay/index.mjs [options]

选项:
  --dry-run           完整 replay 假跑：不登录、不读库、不写库（仅打印步骤）
  --base-url <url>    后端地址，默认 RBAC_REPLAY_BASE_URL 或 http://127.0.0.1:8080
  --api-prefix <path> API 前缀，默认 RBAC_REPLAY_API_PREFIX 或空（直连后端勿用 /api）
  --account <name>    登录账号，默认 RBAC_REPLAY_ACCOUNT 或 admin
  --password <pwd>    登录密码（明文，脚本内 SHA-256 后提交），默认 RBAC_REPLAY_PASSWORD
  --validate-only     仅校验 JSON 字段与引用完整性，不登录、不写库
${parts.filter(part => part.onlyHelp).map(part => `  --${part.only ?? part.id}-only       ${part.onlyHelp}`).join('\n')}
  --messages-only           只补公告和手动消息（基线组织、部门、用户和租户场景必须已经在库里，按标题查重）
  -h, --help                显示帮助

环境变量（优先级低于 CLI）:
  RBAC_REPLAY_BASE_URL
  RBAC_REPLAY_API_PREFIX
  RBAC_REPLAY_ACCOUNT
  RBAC_REPLAY_PASSWORD

清库前必读:
  1. 新建空库后先启动后端完成 Flyway 迁移，获得菜单、套餐和可登录的 admin
  2. 完整回灌先用 --dry-run 看步骤（未读库）
  3. 再用真实参数执行；失败会中断，不会自动回滚
`)
}

/**
 * 解析命令行参数，缺少参数值或遇到未知选项时拒绝执行
 *
 * @param {string[]} argv 命令行参数列表
 */
function parseArgs(argv) {
  /** @type {Record<string, string | boolean>} */
  const out = { dryRun: false, validateOnly: false }
  const valueOptions = new Set(['--base-url', '--api-prefix', '--account', '--password'])

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]

    if (valueOptions.has(arg) && (argv[i + 1] === undefined || argv[i + 1].startsWith('--'))) {
      throw new Error(`${arg} 缺少参数值`)
    }

    if (arg === '--dry-run') {
      out.dryRun = true
    }
    else if (arg === '--validate-only') {
      out.validateOnly = true
    }
    else if (arg === '--messages-only') {
      out.messagesOnly = true
    }
    else if (/^--[a-z][a-z0-9-]*-only$/.test(arg)) {
      if (out.partOnly)
        throw new Error('每次只能选择一个插件补录')
      out.partOnly = arg.slice(2, -5)
    }
    else if (arg === '--help' || arg === '-h') {
      out.help = true
    }
    else if (arg === '--base-url') {
      out.baseUrl = argv[++i]
    }
    else if (arg === '--api-prefix') {
      out.apiPrefix = argv[++i]
    }
    else if (arg === '--account') {
      out.account = argv[++i]
    }
    else if (arg === '--password') {
      out.password = argv[++i]
    }
    else {
      throw new Error(`未知选项: ${arg}，使用 --help 查看用法`)
    }
  }

  return out
}

/**
 * 检查租户场景中的指定数据组为非空数组
 *
 * @param {string} scenarioKey 租户场景引用键，用于定位校验错误
 * @param {string} group 场景内的数据组名称
 * @param {unknown} rows 待检查的基线记录
 */
function requireScenarioRows(scenarioKey, group, rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`tenant-scenarios.json/${scenarioKey}.${group} 必须是非空数组`)
  }
  return rows
}

const DATA_SCOPE_TYPES = new Set([
  'NONE',
  'ALL',
  'ORG',
  'ORG_AND_CHILD',
  'CHILD_ORG',
  'DEPT',
  'DEPT_AND_CHILD',
  'MANAGED_DEPT_AND_CHILD',
  'SELF',
  'SELF_AND_CHILD_ORG',
  'CUSTOM_ORG',
  'CUSTOM_DEPT',
  'CUSTOM_USER',
  'CUSTOM_FILTER',
])

const BUILTIN_ROLE_CODES = new Set(['PLATFORM_ADMIN', 'TENANT_ADMIN', 'COMMON_USER'])
/** 后端 Flyway 预置的套餐编码 */
const BUILTIN_PLAN_CODES = new Set(['standard', 'pro', 'enterprise'])

/**
 * 菜单由后端迁移脚本写入，基线只能按引用指向菜单：目录和页面写 routeName，按钮写“所属页面 routeName#权限码”
 * 引用是否存在在回灌时对照库中菜单树检查
 *
 * @param {string} label 数据来源说明，用于定位校验错误
 * @param {unknown[]} refs 菜单引用列表
 */
function assertMenuRefs(label, refs) {
  const seen = new Set()
  for (const ref of refs) {
    if (typeof ref !== 'string' || !/^[A-Z][A-Za-z0-9]*(#[a-z][\w:,.-]*)?$/.test(ref)) {
      throw new Error(`${label} 菜单引用格式错误: ${ref}（目录和页面写 routeName，按钮写 routeName#权限码）`)
    }
    if (seen.has(ref)) {
      throw new Error(`${label} 菜单引用重复: ${ref}`)
    }
    seen.add(ref)
  }
}

const ANNOUNCEMENT_URGENCIES = new Set(['NORMAL', 'IMPORTANT', 'URGENT'])
const ANNOUNCEMENT_READ_REQUIREMENTS = new Set(['NONE', 'REQUIRED', 'RECEIPT'])
const ANNOUNCEMENT_DISPLAY_MODES = new Set(['BOARD', 'POPUP'])
const MANUAL_MESSAGE_CHANNELS = new Set(['IN_APP', 'EMAIL'])

/**
 * 公告范围和手动消息基线允许的规则类型，及其 `keys` 引用的数据类别；
 * 只用 `--messages-only` 能按编码查回 ID 的用户、部门和组织，ALL 只用于公告
 */
const RECEIVER_RULE_REF = {
  ALL: undefined,
  USER: 'users',
  DEPT: 'depts',
  ORG: 'orgs',
}

/**
 * 校验公告或消息的接收规则：类型受限，`keys` 必须引用同一工作区的数据，且至少有一条包含规则
 *
 * @param {string} label 报错时的定位前缀
 * @param {unknown} rules 基线中的规则数组
 * @param {Record<string, Set<string>>} refs 当前工作区可引用的 `_key`，按数据类别分组
 * @param {{ allowEmpty: boolean, allowAll: boolean }} options allowEmpty：平台公告投放到租户时可以没有平台范围；allowAll：只有公告能用全体成员
 */
function validateReceiverRules(label, rules, refs, { allowEmpty, allowAll }) {
  if (!Array.isArray(rules) || (!allowEmpty && !rules.some(rule => rule?.mode === 'INCLUDE'))) {
    throw new Error(`${label} 至少需要一条 INCLUDE 规则`)
  }
  rules.forEach((rule, index) => {
    const position = `${label}[${index}]`
    if (rule?.mode !== 'INCLUDE' && rule?.mode !== 'EXCLUDE') {
      throw new Error(`${position} mode 只允许 INCLUDE/EXCLUDE`)
    }
    if (!Object.hasOwn(RECEIVER_RULE_REF, rule.type)) {
      throw new Error(`${position} type 只允许 ${Object.keys(RECEIVER_RULE_REF).join('/')}`)
    }
    if (rule.type === 'ALL' && !allowAll) {
      throw new Error(`${position} 全体成员只能用于公告，手动消息改用组织规则并包含下级`)
    }
    const category = RECEIVER_RULE_REF[rule.type]
    if (!category) {
      return
    }
    if (!Array.isArray(rule.keys) || rule.keys.length === 0) {
      throw new Error(`${position} ${rule.type} 规则须填写 keys`)
    }
    for (const key of rule.keys) {
      if (!refs[category].has(String(key))) {
        throw new Error(`${position} 引用了本工作区不存在的 ${category}: ${key}`)
      }
    }
  })
}

/**
 * 校验演示公告和手动消息：字段取值与后端枚举一致，引用的组织、部门和人员属于数据所在的工作区
 *
 * @param {{
 *   keys: Set<string>,
 *   platformRefs: Record<string, Set<string>>,
 *   tenantRefs: Map<string, Record<string, Set<string>>>,
 *   sectionCodes: Set<string>,
 * }} ctx
 */
function validateMessageBaseline({ keys, platformRefs, tenantRefs, sectionCodes }) {
  /**
   * 登记 `_key` 并取出所在工作区的引用集合
   *
   * @param {string} file 文件名
   * @param {Record<string, unknown>} row 基线行
   */
  function register(file, row) {
    if (!row || typeof row !== 'object' || !row._key) {
      throw new Error(`${file} 每行必须包含 _key`)
    }
    if (keys.has(String(row._key))) {
      throw new Error(`重复 _key: ${row._key}`)
    }
    keys.add(String(row._key))
    if (!row.tenantKey) {
      return platformRefs
    }
    const refs = tenantRefs.get(String(row.tenantKey))
    if (!refs) {
      throw new Error(`${file}/${row._key} tenantKey 没有对应的租户场景: ${row.tenantKey}`)
    }
    return refs
  }

  // 1. 公告：枚举、栏目、发布部门、投放租户和时间组合与后端保存校验一致
  const announcementRows = loadJson('announcements.json')
  if (!Array.isArray(announcementRows) || announcementRows.length === 0) {
    throw new Error('announcements.json 必须是非空数组')
  }
  for (const row of announcementRows) {
    const refs = register('announcements.json', row)
    const label = `announcements.json/${row._key}`
    if (!row.title || String(row.title).length > 200 || !row.content) {
      throw new Error(`${label} 须填写 title（不超过 200 字）和 content`)
    }
    if (!ANNOUNCEMENT_URGENCIES.has(row.urgency)) {
      throw new Error(`${label} urgency 只允许 ${[...ANNOUNCEMENT_URGENCIES].join('/')}`)
    }
    if (!ANNOUNCEMENT_READ_REQUIREMENTS.has(row.readRequirement)) {
      throw new Error(`${label} readRequirement 只允许 ${[...ANNOUNCEMENT_READ_REQUIREMENTS].join('/')}`)
    }
    if (row.sectionCode && !sectionCodes.has(row.sectionCode)) {
      throw new Error(`${label} sectionCode 不在字典 announcement_section 中: ${row.sectionCode}`)
    }
    if (row.publishDeptKey && !refs.depts.has(String(row.publishDeptKey))) {
      throw new Error(`${label} publishDeptKey 不属于本工作区: ${row.publishDeptKey}`)
    }
    if ((row.displayModes ?? []).some(mode => !ANNOUNCEMENT_DISPLAY_MODES.has(mode))) {
      throw new Error(`${label} displayModes 只允许 ${[...ANNOUNCEMENT_DISPLAY_MODES].join('/')}`)
    }
    if (row.tenantKey && (row.targetTenantMode || row.targetMemberType)) {
      throw new Error(`${label} 只有平台公告可以设置投放租户`)
    }
    if (row.targetTenantMode && row.targetTenantMode !== 'ALL') {
      throw new Error(`${label} 基线只支持 targetTenantMode=ALL，指定租户需要租户 ID`)
    }
    if (isNotNil(row.receiptDays) && (row.readRequirement !== 'RECEIPT' || !row.lockReceiverFlag)) {
      throw new Error(`${label} receiptDays 只用于锁定接收人且要求回执的公告`)
    }
    if (isNotNil(row.receiptDays) && isNotNil(row.expireDays) && row.receiptDays > row.expireDays) {
      throw new Error(`${label} 回执截止不能晚于过期时间`)
    }
    for (const field of ['topDays', 'expireDays', 'receiptDays']) {
      if (isNotNil(row[field]) && !(Number(row[field]) > 0)) {
        throw new Error(`${label} ${field} 须为正数`)
      }
    }
    validateReceiverRules(`${label}.receiverScope`, row.receiverScope, refs, { allowEmpty: Boolean(row.targetTenantMode), allowAll: true })
  }

  // 2. 手动消息：渠道不含需要额外配置的短信，预约天数须为正数
  const messageRows = loadJson('messages.json')
  if (!Array.isArray(messageRows) || messageRows.length === 0) {
    throw new Error('messages.json 必须是非空数组')
  }
  for (const row of messageRows) {
    const refs = register('messages.json', row)
    const label = `messages.json/${row._key}`
    if (!row.title || String(row.title).length > 100 || !row.content) {
      throw new Error(`${label} 须填写 title（不超过 100 字）和 content`)
    }
    if (!Array.isArray(row.channels) || row.channels.length === 0 || row.channels.some(channel => !MANUAL_MESSAGE_CHANNELS.has(channel))) {
      throw new Error(`${label} channels 只允许 ${[...MANUAL_MESSAGE_CHANNELS].join('/')}`)
    }
    if (isNotNil(row.sendAfterDays) && !(Number(row.sendAfterDays) > 0)) {
      throw new Error(`${label} sendAfterDays 须为正数`)
    }
    validateReceiverRules(`${label}.receiverRules`, row.receiverRules, refs, { allowEmpty: false, allowAll: false })
  }
  return { announcements: announcementRows.length, messages: messageRows.length }
}

/**
 * 授权筛选表达式里出现过的 fieldKey
 *
 * @param {unknown} node 待遍历的筛选表达式节点
 * @param {string[]} acc 已收集的字段编码
 * @returns {string[]}
 */
function collectFilterFieldKeys(node, acc = []) {
  if (!node || typeof node !== 'object') {
    return acc
  }
  const record = /** @type {Record<string, unknown>} */ (node)
  if (record.fieldKey) {
    acc.push(String(record.fieldKey))
  }
  if (Array.isArray(record.children)) {
    for (const child of record.children) {
      collectFilterFieldKeys(child, acc)
    }
  }
  return acc
}

/**
 * 与后端 OrgType 一致：顶级必须是集团(1)，子类型 = 父类型 + 1，分公司(3)不能再有下级
 *
 * @param {string} fileLabel 文件或场景名称，用于定位校验错误
 * @param {Array<Record<string, unknown>>} rows 按父级在前排列的组织基线
 */
function assertOrgTypeHierarchy(fileLabel, rows) {
  const byKey = new Map(rows.map(row => [row._key, row]))
  for (const row of rows) {
    const orgType = Number(row.orgType)
    if (![1, 2, 3].includes(orgType)) {
      throw new Error(`${fileLabel}/${row._key} orgType 只能是 1/2/3`)
    }
    if (!row.parentKey) {
      if (orgType !== 1) {
        throw new Error(`${fileLabel}/${row._key} 顶级组织类型必须为集团/母公司`)
      }
      continue
    }
    const parent = byKey.get(row.parentKey)
    if (!parent) {
      continue
    }
    const parentType = Number(parent.orgType)
    if (parentType === 3) {
      throw new Error(`${fileLabel}/${row._key} 分公司下不允许创建下级组织`)
    }
    if (orgType !== parentType + 1) {
      throw new Error(`${fileLabel}/${row._key} 组织类型不符合层级约束（父 ${parentType} 只能挂 ${parentType + 1}）`)
    }
  }
}

/** 按模板组核对语言、文件格式和上传原件，PDF 还需先有对应的源模板 */
function validateFileTemplates(checkFile, fileTemplateRows) {
  const templateVariants = new Map()
  checkFile('file-templates.json', fileTemplateRows, (row) => {
    const label = `file-templates.json/${row._key}`
    const format = row.fileFormat ?? null
    const locale = typeof row.locale === 'string' ? row.locale.trim() : ''
    if (!row.businessModule || !row.businessType || !row.code || !row.name || !locale
      || !['IMPORT', 'DOCUMENT', 'DATASET'].includes(row.templateType)) {
      throw new Error(`${label} 缺少有效的业务、编码、语言、名称或模板类型`)
    }
    if ('recordMode' in row || 'importer' in row || 'headRowNumber' in row) {
      throw new Error(`${label} 仍包含已移除的字段 recordMode / importer / headRowNumber`)
    }

    if (row.templateType === 'IMPORT') {
      if (locale !== 'zh-CN') {
        throw new Error(`${label} 导入模板语言须为 zh-CN`)
      }
      if (format !== null || typeof row.purpose !== 'string' || !row.purpose.trim()) {
        throw new Error(`${label} 导入模板的 fileFormat 必须为空，且必须填写导入用途 purpose`)
      }
      if (!Array.isArray(row.allowedFormats) || row.allowedFormats.length === 0
        || !row.allowedFormats.every(item => ['XLSX', 'CSV'].includes(item))) {
        throw new Error(`${label} 导入模板的 allowedFormats 必须是非空数组，且只能包含 XLSX 或 CSV`)
      }
      if (row.maxFiles != null && (!Number.isInteger(row.maxFiles) || row.maxFiles < 1)) {
        throw new Error(`${label} 导入模板 maxFiles 须为正整数或 null`)
      }
      if (!Number.isInteger(row.maxFileMb) || row.maxFileMb < 1 || row.maxFileMb > 50) {
        throw new Error(`${label} 导入模板的 maxFileMb 必须是 1 到 50 之间的整数`)
      }
      const hasTabularFormat = row.allowedFormats.some(item => item === 'XLSX' || item === 'CSV')
      if (hasTabularFormat && (!Number.isInteger(row.maxRows) || row.maxRows < 1)) {
        throw new Error(`${label} 表格导入模板的 maxRows 必须是正整数`)
      }
      if (!Number.isInteger(row.headerRow) || row.headerRow < 1 || row.headerRow > 20) {
        throw new Error(`${label} 导入模板的 headerRow 必须是 1 到 20 之间的整数`)
      }
      if (row.fileName != null && (typeof row.fileName !== 'string' || !row.fileName.endsWith('.xlsx')
        || !loadFileTemplateAsset(row.businessModule, row.fileName).length)) {
        throw new Error(`${label} 样例文件名无效或文件为空`)
      }
    }
    else if (row.templateType === 'DOCUMENT') {
      if (!['HTML', 'XLSX', 'DOCX', 'PDF'].includes(format)) {
        throw new Error(`${label} 单据模板缺少有效的格式`)
      }
      if (format === 'XLSX' || format === 'DOCX') {
        const suffix = format === 'DOCX' ? '.docx' : '.xlsx'
        if (typeof row.fileName !== 'string' || !row.fileName.endsWith(suffix) || !loadFileTemplateAsset(row.businessModule, row.fileName).length) {
          throw new Error(`${label} 缺少有效的 ${suffix} 模板文件`)
        }
      }
      else if (row.fileName != null) {
        throw new Error(`${label} ${format} 格式不能关联模板文件`)
      }
      if (format === 'HTML' && (typeof row.html !== 'string' || !row.html.trim())) {
        throw new Error(`${label} HTML 正文不能为空`)
      }
    }
    else {
      if (!['XLSX', 'CSV'].includes(format)) {
        throw new Error(`${label} 数据模板只支持 XLSX 或 CSV 格式`)
      }
      const suffix = format === 'CSV' ? '.csv' : '.xlsx'
      if (typeof row.fileName !== 'string' || !row.fileName.endsWith(suffix) || !loadFileTemplateAsset(row.businessModule, row.fileName).length) {
        throw new Error(`${label} 缺少有效的 ${suffix} 模板文件`)
      }
      if (row.maxSpanDays != null && (!Number.isInteger(row.maxSpanDays) || row.maxSpanDays < 1)) {
        throw new Error(`${label} 数据模板 maxSpanDays 须为正整数或 null`)
      }
    }

    const variantKey = `${row.businessModule}:${row.businessType}:${row.templateType}:${row.code}:${locale}`
    const formats = templateVariants.get(variantKey) ?? new Set()
    if (formats.has(format)) {
      throw new Error(`${label} 同一模板组中语言和格式重复：${locale} / ${format ?? '导入'}`)
    }
    if (row.templateType === 'DOCUMENT' && format === 'PDF'
      && (!['HTML', 'XLSX', 'DOCX'].includes(row.source) || !formats.has(row.source))) {
      throw new Error(`${label} PDF 的 source 须为 HTML、XLSX 或 DOCX，且同组同语言的源模板须排在 PDF 之前`)
    }
    formats.add(format)
    templateVariants.set(variantKey, formats)
  })
}

/**
 * 按引用依赖顺序读取并交叉校验全部基线文件
 * `_key` 在整套基线中必须唯一，后面的关联文件只能引用前面已经登记的键
 */
function validateBaseline(parts) {
  // 1. 读取基线，并登记跨文件唯一的引用键
  const orgRows = loadJson('orgs.json')
  const deptRows = loadJson('depts.json')
  const positionRows = loadJson('positions.json')
  const roleRows = loadJson('roles.json')
  const userRows = loadJson('users.json')
  const roleMenuRows = loadJson('role-menu-assignments.json')
  const deptPositionRows = loadJson('dept-position-assignments.json')
  const tenantRows = loadJson('tenants.json')
  const tenantScenarioRows = loadJson('tenant-scenarios.json')

  /** @type {Set<string>} */
  const keys = new Set()

  /**
   * 逐行校验基线文件，并登记跨文件唯一的引用键
   *
   * @param {string} file 基线文件名，用于定位校验错误
   * @param {unknown[]} rows 待检查的基线记录
   * @param {(row: Record<string, unknown>) => void} check 单条记录的业务校验函数
   */
  function checkFile(file, rows, check) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error(`${file} 必须是非空数组`)
    }
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !row._key) {
        throw new Error(`${file} 每行必须包含 _key`)
      }
      if (keys.has(row._key)) {
        throw new Error(`重复 _key: ${row._key}`)
      }
      check(row)
      keys.add(row._key)
    }
  }

  // 2. 按父级在前的顺序校验平台组织、部门和岗位，再校验平台角色，子级只能引用已登记的记录
  checkFile('orgs.json', orgRows, (row) => {
    if (!row.name || !row.code || !isNotNil(row.orgType)) {
      throw new Error(`orgs.json/${row._key} 缺少 name/code/orgType`)
    }
    if (row.parentKey && !keys.has(row.parentKey)) {
      throw new Error(`orgs.json/${row._key} parentKey 未定义: ${row.parentKey}`)
    }
  })
  assertOrgTypeHierarchy('orgs.json', orgRows)

  checkFile('depts.json', deptRows, (row) => {
    if (!row.orgKey || !row.name || !row.code) {
      throw new Error(`depts.json/${row._key} 缺少 orgKey/name/code`)
    }
    if (!keys.has(row.orgKey)) {
      throw new Error(`depts.json/${row._key} orgKey 未定义: ${row.orgKey}`)
    }
    if (row.parentKey && !keys.has(row.parentKey)) {
      throw new Error(`depts.json/${row._key} parentKey 未定义: ${row.parentKey}`)
    }
  })

  checkFile('positions.json', positionRows, (row) => {
    if (!row.name || !row.code) {
      throw new Error(`positions.json/${row._key} 缺少 name/code`)
    }
    if (row.orgKey && !keys.has(row.orgKey)) {
      throw new Error(`positions.json/${row._key} orgKey 未定义: ${row.orgKey}`)
    }
  })

  checkFile('roles.json', roleRows, (row) => {
    if (!row.code || !row.name) {
      throw new Error(`roles.json/${row._key} 缺少 code/name`)
    }
    if (row.code === 'PLATFORM_ADMIN' || row.code === 'TENANT_ADMIN') {
      throw new Error(`roles.json/${row._key} ${row.code} 由系统初始化，不能在 mock 中重复创建`)
    }
    if (row.builtin !== (row.code === 'COMMON_USER' ? 1 : 0)) {
      throw new Error(`roles.json/${row._key} 仅 COMMON_USER 标记为内置，其余业务角色必须设置 builtin=0`)
    }
  })

  // 3. 校验用户归属和角色菜单关联，部门岗位必须是已经登记的有效组合
  /** @type {Set<string>} 用 `deptKey:positionKey` 校验岗位归属 */
  const deptPositionPairs = new Set()
  for (const row of deptPositionRows) {
    if (!row.deptKey || !keys.has(row.deptKey)) {
      throw new Error(`dept-position-assignments.json 无效 deptKey: ${row.deptKey}`)
    }
    if (!Array.isArray(row.positionKeys) || row.positionKeys.length === 0) {
      throw new Error(`dept-position-assignments.json/${row.deptKey} positionKeys 不能为空`)
    }
    for (const positionKey of row.positionKeys) {
      if (!keys.has(positionKey)) {
        throw new Error(`dept-position-assignments.json/${row.deptKey} 未知 positionKey: ${positionKey}`)
      }
      deptPositionPairs.add(`${row.deptKey}:${positionKey}`)
    }
  }

  /**
   * 检查用户选择的岗位已与指定部门关联
   *
   * @param {string} userKey 用户引用键，用于标识校验失败的记录
   * @param {string} deptKey 部门引用键
   * @param {string} positionKey 岗位引用键
   */
  function assertUserPositionInDept(userKey, deptKey, positionKey) {
    if (!deptPositionPairs.has(`${deptKey}:${positionKey}`)) {
      throw new Error(
        `users.json/${userKey} 岗位 ${positionKey} 未在部门 ${deptKey} 的 dept-position-assignments 中绑定`,
      )
    }
  }

  checkFile('users.json', userRows, (row) => {
    // 1. 检查账号、密码和角色引用，两种归属格式共用这些校验
    if (!row.account || !row.password) {
      throw new Error(`users.json/${row._key} 缺少 account/password`)
    }
    for (const roleKey of row.roleKeys ?? []) {
      if (!keys.has(roleKey)) {
        throw new Error(`users.json/${row._key} roleKeys 未定义: ${roleKey}`)
      }
    }

    // 2. 使用 context 时逐项检查组织、部门和岗位归属，再核对部门内主岗位数量
    const context = row.context
    if (context && typeof context === 'object') {
      for (const orgRow of context.orgs ?? []) {
        if (!orgRow.orgKey || !keys.has(orgRow.orgKey)) {
          throw new Error(`users.json/${row._key} context.orgs 无效 orgKey: ${orgRow.orgKey}`)
        }
      }

      for (const deptRow of context.depts ?? []) {
        if (!deptRow.deptKey || !keys.has(deptRow.deptKey)) {
          throw new Error(`users.json/${row._key} context.depts 无效 deptKey: ${deptRow.deptKey}`)
        }
      }

      const primaryCountByDept = new Map()
      for (const positionRow of context.positions ?? []) {
        if (!positionRow.positionKey || !keys.has(positionRow.positionKey)) {
          throw new Error(`users.json/${row._key} context.positions 无效 positionKey: ${positionRow.positionKey}`)
        }
        if (!positionRow.deptKey || !keys.has(positionRow.deptKey)) {
          throw new Error(`users.json/${row._key} context.positions 无效 deptKey: ${positionRow.deptKey}`)
        }
        assertUserPositionInDept(row._key, String(positionRow.deptKey), String(positionRow.positionKey))
        if (positionRow.primaryFlag === 1) {
          const deptKey = String(positionRow.deptKey)
          primaryCountByDept.set(deptKey, (primaryCountByDept.get(deptKey) ?? 0) + 1)
        }
      }

      for (const [deptKey, count] of primaryCountByDept) {
        if (count !== 1) {
          throw new Error(`users.json/${row._key} 部门 ${deptKey} 的主岗位必须恰好 1 个（当前 ${count}）`)
        }
      }
      return
    }

    // 3. 不含 context 对象时，检查顶层 orgKey、deptKey、positionKey 的引用和归属组合
    for (const refKey of ['orgKey', 'deptKey', 'positionKey']) {
      if (row[refKey] && !keys.has(row[refKey])) {
        throw new Error(`users.json/${row._key} ${refKey} 未定义: ${row[refKey]}`)
      }
    }
    if (row.positionKey && !row.deptKey) {
      throw new Error(`users.json/${row._key} 使用 positionKey 时必须同时提供 deptKey`)
    }
    if (row.positionKey && row.deptKey) {
      assertUserPositionInDept(row._key, String(row.deptKey), String(row.positionKey))
    }
  })

  for (const row of roleMenuRows) {
    if (!row.roleKey || !keys.has(row.roleKey)) {
      throw new Error(`role-menu-assignments.json 无效 roleKey: ${row.roleKey}`)
    }
    if (row.menuRefs !== 'ALL_MENUS_AND_BUTTONS' && !Array.isArray(row.menuRefs)) {
      throw new Error(`role-menu-assignments.json/${row.roleKey} menuRefs 格式错误`)
    }
    if (Array.isArray(row.menuRefs)) {
      assertMenuRefs(`role-menu-assignments.json/${row.roleKey}`, row.menuRefs)
    }
  }

  const fileTemplateRows = parts.flatMap(part => part.fileTemplates ?? [])
  if (fileTemplateRows.length)
    validateFileTemplates(checkFile, fileTemplateRows)

  checkFile('tenants.json', tenantRows, (row) => {
    if (!BUILTIN_PLAN_CODES.has(row.planCode)) {
      throw new Error(`tenants.json/${row._key} planCode 只能是内置套餐: ${[...BUILTIN_PLAN_CODES].join(' / ')}`)
    }

    if (!row.name || !row.code || !row.ownerKey) {
      throw new Error(`tenants.json/${row._key} 缺少 name/code/ownerKey`)
    }
    if (!keys.has(row.ownerKey)) {
      throw new Error(`tenants.json/${row._key} ownerKey 未定义: ${row.ownerKey}`)
    }
  })

  if (!Array.isArray(tenantScenarioRows) || tenantScenarioRows.length === 0) {
    throw new Error('tenant-scenarios.json 必须是非空数组')
  }

  // 4. 校验租户独立的组织、角色和成员，场景内引用不能跨租户
  const tenantRowsByKey = new Map(tenantRows.map(row => [row._key, row]))
  const userRowsByKey = new Map(userRows.map(row => [row._key, row]))
  const tenantMembershipCountByUser = new Map()

  /**
   * 登记租户场景内的引用键，同时检查它在全部基线中唯一
   *
   * @param {string} scenarioKey 租户场景引用键，用于定位校验错误
   * @param {Record<string, unknown>} row 基线记录
   * @param {Set<string>} scenarioKeys 当前场景已登记的引用键
   */
  function registerScenarioKey(scenarioKey, row, scenarioKeys) {
    if (!row._key) {
      throw new Error(`tenant-scenarios.json/${scenarioKey} 子项缺少 _key`)
    }
    if (keys.has(row._key)) {
      throw new Error(`重复 _key: ${row._key}`)
    }
    keys.add(row._key)
    scenarioKeys.add(row._key)
  }

  for (const scenario of tenantScenarioRows) {
    if (!scenario || typeof scenario !== 'object' || !scenario._key) {
      throw new Error('tenant-scenarios.json 每个场景必须包含 _key')
    }
    if (keys.has(scenario._key)) {
      throw new Error(`重复 _key: ${scenario._key}`)
    }
    keys.add(scenario._key)
    const scenarioKeys = new Set()

    const tenant = tenantRowsByKey.get(scenario.tenantKey)
    if (!tenant) {
      throw new Error(`tenant-scenarios.json/${scenario._key} tenantKey 未定义: ${scenario.tenantKey}`)
    }
    const operator = userRowsByKey.get(scenario.operatorKey)
    if (!operator) {
      throw new Error(`tenant-scenarios.json/${scenario._key} operatorKey 未定义: ${scenario.operatorKey}`)
    }
    if (tenant.ownerKey !== scenario.operatorKey) {
      throw new Error(`tenant-scenarios.json/${scenario._key} operatorKey 必须是该租户所有者`)
    }

    const scenarioOrgRows = requireScenarioRows(scenario._key, 'orgs', scenario.orgs)
    const scenarioDeptRows = requireScenarioRows(scenario._key, 'depts', scenario.depts)
    const scenarioPositionRows = requireScenarioRows(scenario._key, 'positions', scenario.positions)
    const scenarioDeptPositionRows = requireScenarioRows(
      scenario._key,
      'deptPositionAssignments',
      scenario.deptPositionAssignments,
    )
    const scenarioRoleRows = scenario.roles === undefined ? [] : requireScenarioRows(scenario._key, 'roles', scenario.roles)
    const scenarioMemberRows = requireScenarioRows(scenario._key, 'members', scenario.members)

    for (const row of scenarioOrgRows) {
      if (!row.name || !row.code || !isNotNil(row.orgType)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.orgs/${row._key} 缺少 name/code/orgType`)
      }
      if (row.parentKey && !scenarioKeys.has(row.parentKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.orgs/${row._key} parentKey 未定义`)
      }
      registerScenarioKey(scenario._key, row, scenarioKeys)
    }
    assertOrgTypeHierarchy(`tenant-scenarios.json/${scenario._key}.orgs`, scenarioOrgRows)

    for (const row of scenarioDeptRows) {
      if (!row.orgKey || !row.name || !row.code || !scenarioKeys.has(row.orgKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.depts/${row._key} 组织引用或必填字段无效`)
      }
      if (row.parentKey && !scenarioKeys.has(row.parentKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.depts/${row._key} parentKey 未定义`)
      }
      registerScenarioKey(scenario._key, row, scenarioKeys)
    }

    for (const row of scenarioPositionRows) {
      if (!row.name || !row.code || !row.orgKey || !scenarioKeys.has(row.orgKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.positions/${row._key} 组织引用或必填字段无效`)
      }
      registerScenarioKey(scenario._key, row, scenarioKeys)
    }

    const scenarioDeptPositionPairs = new Set()
    for (const row of scenarioDeptPositionRows) {
      if (!row.deptKey || !scenarioKeys.has(row.deptKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key} 无效 deptKey: ${row.deptKey}`)
      }
      if (!Array.isArray(row.positionKeys) || row.positionKeys.length === 0) {
        throw new Error(`tenant-scenarios.json/${scenario._key}/${row.deptKey} positionKeys 不能为空`)
      }
      for (const positionKey of row.positionKeys) {
        if (!scenarioKeys.has(positionKey)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}/${row.deptKey} 未知岗位: ${positionKey}`)
        }
        scenarioDeptPositionPairs.add(`${row.deptKey}:${positionKey}`)
      }
    }

    for (const row of scenarioRoleRows) {
      if (!row.name || !row.code || !Array.isArray(row.menuRefs) || row.menuRefs.length === 0) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} 缺少角色字段或菜单`)
      }
      if (BUILTIN_ROLE_CODES.has(row.code) || (isNotNil(row.builtin) && row.builtin !== 0)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} 只能定义业务角色，内置角色由系统创建`)
      }
      assertMenuRefs(`tenant-scenarios.json/${scenario._key}.roles/${row._key}`, row.menuRefs)
      if (row.dataScopeType) {
        if (!row.resourceCode)
          throw new Error(`角色 ${row._key} 缺少数据范围的资源编码`)
        if (!DATA_SCOPE_TYPES.has(row.dataScopeType)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} 未知 dataScopeType: ${row.dataScopeType}`)
        }
        if (row.dataScopeType === 'CUSTOM_FILTER') {
          if (!row.dataScopeFilter) {
            throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} CUSTOM_FILTER 必须提供 dataScopeFilter`)
          }
          if (collectFilterFieldKeys(row.dataScopeFilter).length === 0) {
            throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} CUSTOM_FILTER 表达式必须包含 fieldKey`)
          }
        }
        if (row.dataScopeType === 'CUSTOM_USER') {
          if (!Array.isArray(row.dataScopeUserKeys) || row.dataScopeUserKeys.length === 0) {
            throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} CUSTOM_USER 必须提供 dataScopeUserKeys`)
          }
        }
      }
      registerScenarioKey(scenario._key, row, scenarioKeys)
    }

    for (const row of scenarioMemberRows) {
      if (!row.userKey || !userRowsByKey.has(row.userKey)) {
        throw new Error(`tenant-scenarios.json/${scenario._key}.members 无效 userKey: ${row.userKey}`)
      }
      if (!row.context || typeof row.context !== 'object') {
        throw new Error(`tenant-scenarios.json/${scenario._key}.members/${row.userKey} 缺少 context`)
      }
      for (const orgRow of row.context.orgs ?? []) {
        if (!orgRow.orgKey || !scenarioKeys.has(orgRow.orgKey)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.members/${row.userKey} 无效 orgKey`)
        }
      }
      for (const deptRow of row.context.depts ?? []) {
        if (!deptRow.deptKey || !scenarioKeys.has(deptRow.deptKey)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.members/${row.userKey} 无效 deptKey`)
        }
      }
      for (const positionRow of row.context.positions ?? []) {
        const pair = `${positionRow.deptKey}:${positionRow.positionKey}`
        if (!scenarioDeptPositionPairs.has(pair)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.members/${row.userKey} 岗位未绑定到部门: ${pair}`)
        }
      }
      for (const roleKey of row.roleKeys ?? []) {
        if (!scenarioKeys.has(roleKey)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.members/${row.userKey} 未知角色: ${roleKey}`)
        }
      }
      tenantMembershipCountByUser.set(
        row.userKey,
        (tenantMembershipCountByUser.get(row.userKey) ?? 0) + 1,
      )
    }

    for (const row of scenarioRoleRows) {
      if (row.dataScopeType !== 'CUSTOM_USER') {
        continue
      }
      const memberKeys = new Set(scenarioMemberRows.map(item => item.userKey))
      memberKeys.add(scenario.operatorKey)
      for (const userKey of row.dataScopeUserKeys ?? []) {
        if (!memberKeys.has(userKey)) {
          throw new Error(`tenant-scenarios.json/${scenario._key}.roles/${row._key} dataScopeUserKeys 必须是本租户场景成员: ${userKey}`)
        }
      }
    }
  }

  if (![...tenantMembershipCountByUser.values()].some(count => count > 1)) {
    throw new Error('tenant-scenarios.json 至少需要一个用户加入两个租户')
  }

  // 5. 检查启用账号有可进入的工作区，COMMON_USER 本身不赋予平台身份
  const tenantUserKeys = new Set([
    ...tenantRows.map(row => row.ownerKey),
    ...tenantMembershipCountByUser.keys(),
  ])
  for (const row of userRows) {
    if (row.status === 0 || String(row.account).toLowerCase() === 'admin') {
      continue
    }
    const hasPlatformRole = (row.roleKeys ?? []).some((roleKey) => {
      const role = roleRows.find(item => item._key === roleKey)
      return role && role.code !== 'COMMON_USER' && role.status !== 0
    })
    if (!hasPlatformRole && !tenantUserKeys.has(row._key)) {
      throw new Error(`users.json/${row._key} 没有可进入的工作区：需分配平台业务角色或加入租户`)
    }
  }

  // 6. 校验公告和手动消息，引用范围按数据所在的平台或租户工作区区分
  const platformUserKeys = userRows
    .filter(row => String(row.account).toLowerCase() === 'admin' || (row.roleKeys ?? []).some((roleKey) => {
      const role = roleRows.find(item => item._key === roleKey)
      return role && role.code !== 'COMMON_USER'
    }))
    .map(row => String(row._key))
  const messageCounts = validateMessageBaseline({
    keys,
    platformRefs: {
      users: new Set(platformUserKeys),
      depts: new Set(deptRows.map(row => String(row._key))),
      orgs: new Set(orgRows.map(row => String(row._key))),
    },
    tenantRefs: new Map(tenantScenarioRows.map(scenario => [String(scenario.tenantKey), {
      users: new Set([String(scenario.operatorKey), ...(scenario.members ?? []).map(item => String(item.userKey))]),
      depts: new Set((scenario.depts ?? []).map(row => String(row._key))),
      orgs: new Set((scenario.orgs ?? []).map(row => String(row._key))),
    }])),
    sectionCodes: ANNOUNCEMENT_SECTION_VALUES,
  })

  for (const part of parts)
    part.validate({ checkFile, keys, userRows, positionRows, tenantScenarioRows, parts })

  console.log('✓ 公共基线与已安装插件的演示数据校验通过')
  console.log(`  组织 ${orgRows.length} · 部门 ${deptRows.length} · 岗位 ${positionRows.length}`)
  console.log(`  单据模板格式 ${fileTemplateRows.length}`)
  console.log(
    `  角色 ${roleRows.length} · 用户 ${userRows.length} · 部门岗位 ${deptPositionRows.length} 组 · 租户 ${tenantRows.length} · 租户场景 ${tenantScenarioRows.length}`,
  )
  console.log(`  公告 ${messageCounts.announcements} · 手动消息 ${messageCounts.messages}`)
  return fileTemplateRows
}

/**
 * 运行基线校验，并按命令行模式执行完整导入或单项补录
 * `dry-run` 使用本地模拟结果，不登录、不读库
 */
async function main() {
  // 1. 解析参数并校验基线文件，只校验模式在这里结束
  const args = parseArgs(process.argv.slice(2))
  const parts = await replayParts()
  if (args.help) {
    printHelp(parts)
    process.exit(0)
  }

  const only = parts.find(part => (part.only ?? part.id) === args.partOnly)
  if (args.partOnly && args.messagesOnly) {
    console.error(`错误: --messages-only 不能与 --${args.partOnly}-only 同时使用，补录消息和补录插件数据请分两次执行`)
    process.exit(1)
  }
  if (args.messagesOnly && args.dryRun) {
    console.error('错误: --messages-only 需要真实读库查 ID，不能与 --dry-run 同时使用')
    process.exit(1)
  }
  if (args.partOnly && !only?.replayOnly && !only?.afterBaseline)
    throw new Error('未安装该插件或不支持此回灌模式')
  const fileTemplateRows = validateBaseline(parts)
  if (args.validateOnly) {
    return
  }

  // 2. 确定连接参数并校验导入模式组合，避免参数冲突时登录
  const baseUrl = String(args.baseUrl ?? process.env.RBAC_REPLAY_BASE_URL ?? 'http://127.0.0.1:8080')
  // 浏览器请求经过 Vite 代理时会去掉 `/api`；脚本直接请求 `baseUrl` 时不要再加这个前缀
  const apiPrefix = String(args.apiPrefix ?? process.env.RBAC_REPLAY_API_PREFIX ?? '')
  const account = String(args.account ?? process.env.RBAC_REPLAY_ACCOUNT ?? 'admin')
  const password = String(args.password ?? process.env.RBAC_REPLAY_PASSWORD ?? '')

  if (!password && !args.dryRun && !only?.afterBaseline) {
    console.error('错误: 请通过 --password 或 RBAC_REPLAY_PASSWORD 提供登录密码')
    process.exit(1)
  }

  const client = createClient({
    baseUrl,
    apiPrefix,
    dryRun: Boolean(args.dryRun),
  })

  console.log(`目标: ${baseUrl}${apiPrefix}`)
  if (args.dryRun) {
    console.log('模式: dry-run（未读库，不登录比对）\n')
  }

  if (only?.afterBaseline) {
    await only.afterBaseline({ parts, root: client.root, dryRun: client.dryRun, sharedIdMap: {}, userRows: loadJson('users.json') })
    return
  }
  await client.login(account, password || 'dry-run')
  if (only) {
    await only.replayOnly({ client })
    return
  }
  if (args.messagesOnly) {
    await replayAnnouncementsAndMessagesOnly({ client })
    return
  }
  await replayBaseline({
    client,
    bootstrapAccount: account,
    parts,
    fileTemplateRows,
  })
}

main().catch((error) => {
  console.error('\n✗ 回灌失败:', error instanceof Error ? error.message : error)
  process.exit(1)
})
