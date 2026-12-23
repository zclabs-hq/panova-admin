import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isPlainObject } from 'es-toolkit'
import ts from 'typescript'
import { loadEnv } from 'vite'

/**
 * 把后端 @ContractEnum 枚举同步到前端
 * 从本地后端的 `/sys/contract-enum` 或 `--contract` 指定的 JSON 文件读取枚举定义，写入核心模块（common/file/log/message/system）和已安装插件的 `enums/generated/`，跳过未安装插件的模块
 * 只在本地开发时运行，构建和类型检查直接用已提交的生成文件
 */

const APP_ROOT = fileURLToPath(new URL('../../apps/admin', import.meta.url))
const OUTPUT_DIR = fileURLToPath(new URL('../../packages/framework/src/enums/generated', import.meta.url))
const PLUGINS_ROOT = fileURLToPath(new URL('../../plugins', import.meta.url))
const CORE_MODULES = new Set([
  'common',
  'file',
  'log',
  'message',
  'system',
])
const MODULE_PLUGIN_MAP = {
  job: 'job',
  sales: 'sales',
}
const CONTRACT_PATH = '/sys/contract-enum'
const FETCH_TIMEOUT_MS = 3000
const PLUGIN_MERGE_WINDOW_MS = 2000
const LOG_PREFIX = '[enum-sync]'
const FILE_HEADER = '// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改'
const MODULE_PATTERN = /^[a-z][a-z0-9-]*$/
const KEY_PATTERN = /^[a-z][a-z0-9_]*$/
const JAVA_NAME_PATTERN = /^[A-Z]\w*$/
const ITEM_NAME_PATTERN = /^[A-Z][A-Z0-9_]*$/

/**
 * 判断路径是否存在且为目录
 *
 * @param {string} dirPath 目录路径
 * @returns {boolean} 是否为已存在目录
 */
function hasDirectory(dirPath) {
  try {
    return statSync(dirPath).isDirectory()
  }
  catch {
    return false
  }
}

/**
 * 插件有 `src/enums` 目录时，枚举写到该插件，否则写到默认目录
 *
 * @param {string} moduleName 后端契约模块名
 * @param {string} defaultOutputDir 默认的框架枚举目录
 * @param {string} pluginsRoot 插件根目录
 * @returns {string} 目标枚举生成目录
 */
function findModuleOutputDir(moduleName, defaultOutputDir, pluginsRoot) {
  const pluginId = MODULE_PLUGIN_MAP[moduleName] ?? moduleName
  const pluginEnumRoot = join(pluginsRoot, pluginId, 'src', 'enums')
  if (hasDirectory(pluginEnumRoot))
    return join(pluginEnumRoot, 'generated')
  return defaultOutputDir
}

/**
 * 按后端枚举定义更新框架和插件的 `enums/generated/`
 *
 * @param {object} [options] 同步选项
 * @param {string} [options.root] 读取环境变量的应用根目录，默认是 `apps/admin`
 * @param {string} [options.outputDir] 指定后所有枚举写入此目录，省略时按框架和插件分目录生成
 * @param {string} [options.pluginsRoot] 插件根目录，默认是 `plugins`
 * @param {boolean} [options.includeCore] 是否同步核心模块到框架枚举目录，默认 `true`
 * @param {string} [options.mode] 读取环境变量的模式，默认 development
 * @param {string} [options.contractFile] 保存枚举定义的本地 JSON 文件，传入时不请求后端
 * @param {boolean} [options.full] 使用完整契约覆盖生成目录，同时删除已撤销的枚举和成员
 * @param {boolean} [options.quiet] 没有文件变化时不输出摘要
 * @param {{ info: (message: string) => void }} [options.logger] 输出摘要的日志对象
 * @returns {Promise<{ added: string[], changed: string[], removed: string[] }>} 新增、修改、删除的文件
 */
export async function syncEnums(options = {}) {
  const root = options.root ?? APP_ROOT
  const outputDir = options.outputDir ?? OUTPUT_DIR
  const pluginsRoot = options.pluginsRoot ?? PLUGINS_ROOT
  const includeCore = options.includeCore ?? true
  const logger = options.logger ?? {
    info: message => console.warn(message),
  }

  // 1. 从本地文件或后端读取枚举定义，检查结构和取值，校验失败时不修改生成目录
  const contract = options.contractFile
    ? readContractFile(toAbsolutePath(options.contractFile))
    : await fetchContract(readBaseUrl(root, options.mode ?? 'development'))
  validateContract(contract)

  // 2. 按目录生成枚举和 index.ts，默认合并已有声明，完整同步时以本次契约为准
  const groupedEntries = groupEntriesByTargetDir(contract, outputDir, Boolean(options.outputDir), pluginsRoot, includeCore)
  const combinedResult = { added: [], changed: [], removed: [] }

  for (const [targetDir, entries] of groupedEntries) {
    const files = renderFiles(options.full
      ? entries
      : mergeExistingEnums(targetDir, entries))
    const dirResult = writeChangedFiles(targetDir, files, options.full)
    combinedResult.added.push(...dirResult.added)
    combinedResult.changed.push(...dirResult.changed)
    combinedResult.removed.push(...dirResult.removed)
  }

  // 3. 汇总本次文件变化；静默模式下没有变化就不输出
  const summary = formatSummary(combinedResult)
  if (summary || !options.quiet)
    logger.info(`${LOG_PREFIX} ${summary || '没有变化'}`)
  return combinedResult
}

/**
 * 按输出目录分组，即使本次没有收到某个插件的枚举，也保留其目录，以便完整同步时清理旧文件
 *
 * @param {Array<{ module: string, key: string, dict: boolean, javaName: string, items: Array<{ name: string, value: number | string }> }>} contract 已校验的枚举定义
 * @param {string} defaultOutputDir 默认的框架枚举目录
 * @param {boolean} forceSingleDir 是否强制只写入传入的 `outputDir`
 * @param {string} pluginsRoot 插件根目录
 * @param {boolean} includeCore 是否包含核心模块到框架枚举目录
 * @returns {Map<string, typeof contract>} 输出目录到对应枚举条目的映射
 */
function groupEntriesByTargetDir(contract, defaultOutputDir, forceSingleDir, pluginsRoot, includeCore) {
  const groups = new Map()
  if (forceSingleDir || includeCore)
    groups.set(defaultOutputDir, [])

  if (!forceSingleDir && hasDirectory(pluginsRoot)) {
    for (const pluginId of readdirSync(pluginsRoot).toSorted(compareText)) {
      const pluginEnumRoot = join(pluginsRoot, pluginId, 'src', 'enums')
      if (hasDirectory(pluginEnumRoot))
        groups.set(join(pluginEnumRoot, 'generated'), [])
    }
  }

  for (const entry of contract) {
    const targetDir = forceSingleDir
      ? defaultOutputDir
      : findModuleOutputDir(entry.module, defaultOutputDir, pluginsRoot)
    if (!forceSingleDir && targetDir === defaultOutputDir && (!includeCore || !CORE_MODULES.has(entry.module)))
      continue
    const list = groups.get(targetDir) ?? []
    list.push(entry)
    groups.set(targetDir, list)
  }

  return groups
}

/**
 * 开发服务器插件：启动时同步一次，之后每次刷新页面同步一次
 *
 * @returns {import('vite').Plugin} Vite 插件
 */
export function enumSyncPlugin() {
  let root = APP_ROOT
  let mode = 'development'
  let logger = {
    info: message => console.warn(message),
    warn: message => console.warn(message),
  }
  let running = null
  let lastStartedAt = 0

  /** 2 秒内的重复触发合并为一次；同步失败只记录提示，不中断页面加载 */
  function run() {
    if (running || Date.now() - lastStartedAt < PLUGIN_MERGE_WINDOW_MS)
      return
    lastStartedAt = Date.now()
    running = syncEnums({ root, mode, quiet: true, logger })
      .catch(error => logger.warn(`${LOG_PREFIX} 同步失败，沿用现有文件：${describeError(error)}`))
      .finally(() => {
        running = null
      })
  }

  return {
    name: 'panova:enum-sync',
    apply: 'serve',
    // 开发服务器创建后配置已经确定，从这里取项目根目录、模式和 Vite 的日志对象
    configureServer(server) {
      root = server.config.root
      mode = server.config.mode
      logger = server.config.logger
      run()
    },
    // 不等待同步结果，页面照常返回；生成文件有变化时由 Vite 热更新
    transformIndexHtml() {
      run()
    },
  }
}

/**
 * 读取后端地址
 *
 * @param {string} root 前端项目根目录
 * @param {string} mode 环境变量模式
 * @returns {string} 去掉末尾斜杠的后端地址
 */
function readBaseUrl(root, mode) {
  const baseUrl = loadEnv(mode, root, 'VITE_').VITE_APP_BASE_URL
  if (!baseUrl)
    throw new Error(`.env.${mode} 没有配置 VITE_APP_BASE_URL`)
  return baseUrl.replace(/\/+$/, '')
}

/**
 * 从后端读取枚举定义，取统一响应结构中的 data
 *
 * @param {string} baseUrl 后端地址
 * @returns {Promise<unknown>} 待校验的枚举定义
 */
async function fetchContract(baseUrl) {
  const url = `${baseUrl}${CONTRACT_PATH}`
  let response
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
  }
  catch (error) {
    throw new Error(`无法访问 ${url}`, { cause: error })
  }
  if (!response.ok)
    throw new Error(`${url} 返回 HTTP ${response.status}，后端可能没有开启 panova.contract-enum.enabled`)

  const body = await response.json()
  if (!isPlainObject(body))
    throw new Error(`${url} 的响应不是 JSON 对象`)
  if (body.success === false)
    throw new Error(`${url} 返回失败：${String(body.message ?? body.code)}`)
  return body.data
}

/**
 * 读取本地枚举定义，文件内容可以是定义数组，也可以是带 data 的统一响应结构
 *
 * @param {string} file 枚举定义文件路径
 * @returns {unknown} 待校验的枚举定义
 */
function readContractFile(file) {
  const content = JSON.parse(readFileSync(file, 'utf8'))
  return isPlainObject(content) && 'data' in content
    ? content.data
    : content
}

/**
 * 校验枚举定义的结构，任何一处不合法都抛错
 *
 * @param {unknown} contract 待校验的枚举定义
 */
function validateContract(contract) {
  if (!Array.isArray(contract))
    throw new TypeError('契约应为数组')

  const keys = new Set()
  for (const [index, entry] of contract.entries()) {
    const where = `契约第 ${index + 1} 项`
    if (!isPlainObject(entry))
      throw new Error(`${where}不是对象`)
    if (typeof entry.module !== 'string' || !MODULE_PATTERN.test(entry.module))
      throw new Error(`${where}的 module 不合法：${String(entry.module)}`)
    if (typeof entry.key !== 'string' || !KEY_PATTERN.test(entry.key))
      throw new Error(`${where}的 key 不合法：${String(entry.key)}`)
    if (keys.has(entry.key))
      throw new Error(`枚举键 ${entry.key} 重复`)
    keys.add(entry.key)
    if (typeof entry.dict !== 'boolean')
      throw new TypeError(`${entry.key} 的 dict 应为布尔值：${String(entry.dict)}`)
    if (typeof entry.javaName !== 'string' || !JAVA_NAME_PATTERN.test(entry.javaName))
      throw new Error(`${entry.key} 的 javaName 不合法：${String(entry.javaName)}`)
    validateItems(entry.key, entry.items)
  }
}

/**
 * 校验一个枚举的常量列表
 *
 * @param {string} key 枚举键
 * @param {unknown} items 常量列表
 */
function validateItems(key, items) {
  if (!Array.isArray(items) || items.length === 0)
    throw new Error(`${key} 的 items 应为非空数组`)

  const names = new Set()
  const values = new Set()
  // 同一个枚举的值要么全是数字，要么全是字符串，TS 枚举不混用两种成员
  const valueType = typeof items[0]?.value
  for (const item of items) {
    if (!isPlainObject(item) || typeof item.name !== 'string' || !ITEM_NAME_PATTERN.test(item.name))
      throw new Error(`${key} 的常量名不合法：${JSON.stringify(item)}`)
    if (names.has(item.name))
      throw new Error(`${key} 的常量名 ${item.name} 重复`)
    names.add(item.name)
    const validValue = typeof item.value === 'string'
      ? item.value.length > 0
      : Number.isInteger(item.value)
    if (!validValue || typeof item.value !== valueType)
      throw new Error(`${key}.${item.name} 的值不合法：${JSON.stringify(item.value)}`)
    if (values.has(item.value))
      throw new Error(`${key} 的值 ${JSON.stringify(item.value)} 重复`)
    values.add(item.value)
  }
}

/**
 * 从已提交的 TS 枚举恢复上次同步内容，局部后端可能缺少整个模块、单个枚举或某个成员
 * 同名成员取本次契约值；只有显式全量同步才移除后端不再提供的声明
 *
 * @param {string} dir 当前包的生成目录
 * @param {Array} incoming 后端本次提供的枚举
 * @returns {Array} 当前包合并后的枚举
 */
function mergeExistingEnums(dir, incoming) {
  const entries = new Map(incoming.map(entry => [entry.key, entry]))
  if (!existsSync(dir))
    return incoming

  for (const file of readdirSync(dir)) {
    if (file === 'index.ts' || !file.endsWith('.ts'))
      continue
    const source = ts.createSourceFile(file, readFileSync(join(dir, file), 'utf8'), ts.ScriptTarget.Latest, true)
    for (const declaration of source.statements.filter(ts.isEnumDeclaration)) {
      const key = declaration.name.text.toLowerCase()
      const current = entries.get(key)
      const items = new Map(current?.items.map(item => [item.name, item]))
      for (const member of declaration.members) {
        const name = member.name.getText(source)
        if (!items.has(name)) {
          const literal = member.initializer
          const value = ts.isStringLiteral(literal)
            ? literal.text
            : Number(literal.getText(source))
          items.set(name, { name, value })
        }
      }
      const comment = ts.getJSDocCommentsAndTags(declaration)[0]?.comment
      const metadata = /^同后端 (\w+)(，字典 \w+)?$/u.exec(comment ?? '')
      if (!metadata)
        throw new Error(`无法识别已生成的枚举 ${file}/${key}`)
      entries.set(key, {
        module: file.slice(0, -3),
        javaName: metadata[1],
        dict: Boolean(metadata[2]),
        ...current,
        key,
        items: [
          ...items.values(),
        ],
      })
    }
  }
  return [
    ...entries.values(),
  ]
}

/**
 * 生成全部文件内容
 *
 * @param {Array<{ module: string, key: string, dict: boolean, javaName: string, items: Array<{ name: string, value: number | string }> }>} contract 已校验的枚举定义
 * @returns {Map<string, string>} 文件名到内容的映射
 */
function renderFiles(contract) {
  const entries = contract.toSorted((a, b) => compareText(a.key, b.key))
  const modules = Map.groupBy(entries, entry => entry.module)
  const moduleNames = [
    ...modules.keys(),
  ].toSorted(compareText)

  const files = new Map()
  for (const module of moduleNames)
    files.set(`${module}.ts`, renderModule(modules.get(module)))
  files.set('index.ts', renderIndex(moduleNames, entries))
  return files
}

/**
 * 生成一个模块的枚举文件
 *
 * @param {Array<{ key: string, dict: boolean, javaName: string, items: Array<{ name: string, value: number | string }> }>} entries 模块内的枚举
 * @returns {string} 文件内容
 */
function renderModule(entries) {
  const blocks = entries.map((entry) => {
    const enumName = toEnumName(entry.key)
    const members = entry.items.map(item => `  ${item.name} = ${formatValue(item.value)},`)
    const source = entry.dict
      ? `同后端 ${entry.javaName}，字典 ${entry.key}`
      : `同后端 ${entry.javaName}`
    return [
      `/** ${source} */`,
      `export enum ${enumName} {`,
      ...members,
      '}',
      '',
      `/** ${enumName} 的取值 */`,
      `export type ${toTypeName(entry.key)} = ${typeOf(enumName, entry.items)}`,
    ].join('\n')
  })
  return `${FILE_HEADER}\n\n${blocks.join('\n\n')}\n`
}

/**
 * 类型别名的写法：字符串枚举按项目规范写成模板字面量，接口返回的字符串和字面量可以直接赋值；数字枚举直接用枚举类型
 *
 * @param {string} enumName 枚举名
 * @param {Array<{ value: number | string }>} items 常量列表
 * @returns {string} 类型别名右侧的写法
 */
function typeOf(enumName, items) {
  return typeof items[0].value === 'string'
    ? `\`\${${enumName}}\``
    : enumName
}

/**
 * 生成汇总导出文件，附带同步到字典的枚举的字典编码
 *
 * @param {string[]} moduleNames 模块名
 * @param {Array<{ key: string, dict: boolean }>} entries 全部枚举
 * @returns {string} 文件内容
 */
function renderIndex(moduleNames, entries) {
  const exports = moduleNames.map(module => `export * from './${module}'`)
  const dictEntries = entries.filter(entry => entry.dict)
  const keys = dictEntries.map(entry => toEnumName(entry.key))
  const type = keys.length > 0
    ? [
        'Readonly<{',
        ...keys.map(key => `  ${key}: string`),
        '}>',
      ].join('\n')
    : 'Readonly<Record<string, never>>'
  const value = keys.length > 0
    ? [
        'Object.freeze({',
        ...dictEntries.map(entry => `  ${toEnumName(entry.key)}: '${entry.key}',`),
        '})',
      ].join('\n')
    : 'Object.freeze({})'
  const lines = [FILE_HEADER, '']
  if (exports.length > 0)
    lines.push(...exports, '')
  lines.push('/** 绑定枚举的字典编码 */', `export const ENUM_DICT_CODES: ${type} = ${value}`)
  return `${lines.join('\n')}\n`
}

/**
 * 只写入内容有变化的文件，并删除已不再导出枚举的模块文件
 *
 * @param {string} dir 生成目录
 * @param {Map<string, string>} files 文件名到内容的映射
 * @param {boolean} full 显式全量同步时才删除多余文件
 * @returns {{ added: string[], changed: string[], removed: string[] }} 新增、修改、删除的文件
 */
function writeChangedFiles(dir, files, full = false) {
  const result = { added: [], changed: [], removed: [] }
  mkdirSync(dir, { recursive: true })

  // 1. 新增缺少的文件，更新内容不同的文件，保持未变化文件的修改时间
  for (const [name, content] of files) {
    const file = join(dir, name)
    if (!existsSync(file)) {
      result.added.push(name)
    }
    else if (readFileSync(file, 'utf8') !== content) {
      result.changed.push(name)
    }
    else {
      continue
    }
    writeFileSync(file, content)
  }

  if (!full)
    return result

  // 2. 目录专用于生成文件，本次没有生成的 .ts 对应已不再导出枚举的模块
  for (const name of readdirSync(dir)) {
    if (name.endsWith('.ts') && !files.has(name)) {
      rmSync(join(dir, name))
      result.removed.push(name)
    }
  }
  return result
}

/**
 * 拼出一行变化摘要
 *
 * @param {{ added: string[], changed: string[], removed: string[] }} result 写入结果
 * @returns {string} 摘要，没有变化时为空字符串
 */
function formatSummary(result) {
  return [
    ['新增', result.added],
    ['修改', result.changed],
    ['删除', result.removed],
  ]
    .filter(([, names]) => names.length > 0)
    .map(([label, names]) => `${label} ${names.join('、')}`)
    .join('；')
}

/**
 * 枚举键转 TS 枚举名，menu_type → MENU_TYPE
 *
 * @param {string} key 枚举键
 * @returns {string} 枚举名
 */
function toEnumName(key) {
  return key.toUpperCase()
}

/**
 * 枚举键转类型别名，menu_type → MenuType
 *
 * @param {string} key 枚举键
 * @returns {string} 类型别名
 */
function toTypeName(key) {
  return key
    .split('_')
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join('')
}

/**
 * 把常量值写成 TS 字面量，字符串用单引号
 *
 * @param {number | string} value 常量值
 * @returns {string} TS 字面量
 */
function formatValue(value) {
  if (typeof value === 'number')
    return String(value)
  return `'${value.replaceAll('\\', '\\\\').replaceAll('\'', '\\\'')}'`
}

/**
 * 按码点比较，排序结果不受系统语言影响
 *
 * @param {string} a 左侧文本
 * @param {string} b 右侧文本
 * @returns {number} 比较结果
 */
function compareText(a, b) {
  if (a === b)
    return 0
  return a < b
    ? -1
    : 1
}

/**
 * 取错误的简短说明，沿 cause 带上底层原因，如连接被拒绝、请求超时
 *
 * @param {unknown} error 捕获到的错误
 * @returns {string} 错误说明
 */
export function describeError(error) {
  const messages = []
  let current = error
  while (current instanceof Error) {
    messages.push(current.message)
    current = current.cause
  }
  if (current !== undefined)
    messages.push(String(current))
  return messages.join('：')
}

/**
 * 把命令行传入的路径转成绝对路径，相对路径按执行命令时所在目录计算
 *
 * @param {string} file 文件路径
 * @returns {string} 绝对路径
 */
function toAbsolutePath(file) {
  return isAbsolute(file)
    ? file
    : join(process.env.INIT_CWD ?? process.cwd(), file)
}

/**
 * 解析命令行参数，支持 `--contract <file>` 和 `--full`
 *
 * @param {string[]} args 命令行参数
 * @returns {{ contractFile?: string, full?: boolean }} 同步选项
 */
export function parseArgs(args) {
  const options = {}
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === '--') {
      continue
    }
    if (arg === '--full') {
      options.full = true
    }
    else if (arg === '--contract') {
      options.contractFile = args[++index]
      if (!options.contractFile)
        throw new Error('--contract 后面需要契约文件路径')
    }
    else if (arg.startsWith('--contract=')) {
      options.contractFile = arg.slice('--contract='.length)
    }
    else {
      throw new Error(`不认识的参数：${arg}`)
    }
  }
  return options
}

/**
 * 判断脚本是否作为命令行入口直接运行，兼容软链接路径差异
 *
 * @returns {boolean} 是否直接运行
 */
function isDirectRun() {
  if (!process.argv[1])
    return false
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
  }
  catch {
    return pathToFileURL(process.argv[1]).href === import.meta.url
  }
}

if (isDirectRun()) {
  try {
    await syncEnums(parseArgs(process.argv.slice(2)))
  }
  catch (error) {
    console.error(`${LOG_PREFIX} 同步失败，沿用现有文件：${describeError(error)}`)
    process.exitCode = 1
  }
}
