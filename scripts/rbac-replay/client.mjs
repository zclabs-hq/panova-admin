import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { create, isAxiosError } from 'axios'
import { isNotNil } from 'es-toolkit'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const BASELINE_DIR = join(SCRIPT_DIR, '../../mock/rbac-baseline')

const pluginRoot = join(SCRIPT_DIR, '../../plugins')
const parts = readdirSync(pluginRoot).toSorted()
  .map(id => ({ id, dir: join(pluginRoot, id, 'mock') }))
  .filter(part => existsSync(join(part.dir, 'rbac-replay.mjs')))

/** 延迟加载，允许插件复用公共回灌步骤 */
export async function replayParts() {
  return Promise.all(parts.map(async part => ({
    id: part.id,
    ...await import(pathToFileURL(join(part.dir, 'rbac-replay.mjs')).href),
  })))
}

/** 读取各插件 mock 目录下的同名 JSON 清单并合并为数组 */
export function pluginRows(name) {
  return parts.flatMap(({ dir }) => {
    const file = join(dir, name)
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
  })
}

/** 读取基线或插件 JSON；读取公共 tenant-scenarios.json / role-menu-assignments.json 时自动合并各插件清单 */
export function loadJson(name, source) {
  const dir = source ? dirname(fileURLToPath(source)) : BASELINE_DIR
  const rows = JSON.parse(readFileSync(join(dir, name), 'utf8'))
  if (!source && name === 'tenant-scenarios.json') {
    for (const { tenantKey, userKeys, ...role } of pluginRows('tenant-roles.json')) {
      const tenant = rows.find(row => row.tenantKey === tenantKey)
      if (!tenant || !Array.isArray(userKeys) || new Set(userKeys).size !== userKeys.length)
        throw new Error(`插件的租户角色无效 ${role._key}`)
      tenant.roles ??= []
      tenant.roles.push(role)
      for (const key of userKeys) {
        const member = tenant.members.find(row => row.userKey === key)
        if (!member)
          throw new Error(`租户 ${tenantKey} 没有成员 ${key}`)
        member.roleKeys ??= []
        member.roleKeys.push(role._key)
      }
    }
  }
  if (source || name !== 'role-menu-assignments.json')
    return rows

  for (const extra of pluginRows(name)) {
    const role = rows.find(row => row.roleKey === extra.roleKey)
    if (!role || !Array.isArray(role.menuRefs) || !Array.isArray(extra.menuRefs))
      throw new Error(`插件的角色菜单引用无效 ${extra.roleKey}`)
    role.menuRefs.push(...extra.menuRefs)
  }
  return rows
}

/**
 * 读取插件中的 Excel、CSV 或 Word 模板原件
 * @param {string} plugin 模板所属插件
 * @param {string} fileName 模板文件名
 */
export function loadFileTemplateAsset(plugin, fileName) {
  if (!parts.some(part => part.id === plugin))
    throw new Error(`缺少单据模板所属插件 ${plugin}`)
  if (typeof fileName !== 'string' || fileName.includes('..') || !/^[\w-][\w.-]*\.(xlsx|docx|csv)$/.test(fileName)) {
    throw new Error(`单据模板文件名无效：${fileName}`)
  }
  const templateDir = realpathSync(resolve(pluginRoot, plugin, 'mock/file-templates'))
  const target = realpathSync(resolve(templateDir, fileName))
  if (dirname(target) !== templateDir || !statSync(target).isFile()) {
    throw new Error(`单据模板文件名无效：${fileName}`)
  }
  return readFileSync(target)
}

/** @param {string} message */
export function sha256Hex(message) {
  return createHash('sha256').update(message, 'utf8').digest('hex')
}

/** 安全校验计算时允许尝试的最大计数器，远大于系统设置允许的难度上限 */
const POW_MAX_COUNTER = 10_000_000

/**
 * 按登录前安全校验参数执行计算（ALTCHA v2，SHA-256）：计数器按 4 字节大端拼在 nonce 后，
 * 对 salt + nonce + 计数器做 cost 轮 SHA-256，找到计算所得密钥以 keyPrefix 开头的计数器
 *
 * @param {{ parameters: { algorithm: string, nonce: string, salt: string, cost: number, keyLength: number, keyPrefix: string }, signature: string }} challenge 服务端返回的安全校验参数，参数保持原样
 * @returns {string} 登录时提交的 Base64 验证数据
 */
function solvePowChallenge(challenge) {
  const { parameters } = challenge

  // 1. 只支持服务端使用的 SHA-256；计算输入由 salt、nonce 和 4 字节大端计数器依次拼接
  if (parameters.algorithm !== 'SHA-256') {
    throw new Error(`不支持的登录安全校验算法: ${parameters.algorithm}`)
  }

  // 服务端提供的盐值，作为摘要计算的前缀
  const salt = Buffer.from(parameters.salt, 'hex')

  // 服务端提供的随机字节，每次尝试时与计数器拼接
  const nonce = Buffer.from(parameters.nonce, 'hex')

  // 摘要输入中的随机字节和计数器，末尾预留 4 字节写入计数器
  const password = Buffer.alloc(nonce.length + 4)

  nonce.copy(password)

  // 计算开始时间，答案中记录本次计算耗时
  const startedAt = performance.now()

  // 2. 从 0 开始逐个尝试计数器，计算出的密钥以 keyPrefix 开头即为答案
  for (let counter = 0; counter < POW_MAX_COUNTER; counter++) {
    password.writeUInt32BE(counter, nonce.length)
    let derived = createHash('sha256').update(salt).update(password).digest()
    for (let round = 1; round < Math.max(1, parameters.cost); round++) {
      derived = createHash('sha256').update(derived).digest()
    }

    // 按协议长度截取后的密钥，使用十六进制前缀匹配
    const derivedKey = derived.subarray(0, parameters.keyLength).toString('hex')

    if (derivedKey.startsWith(parameters.keyPrefix)) {
      // 3. 与浏览器组件相同，把原校验参数和计算结果编码成 Base64 JSON 作为 powPayload
      const solution = { counter, derivedKey, time: Math.round(performance.now() - startedAt) }

      return Buffer.from(JSON.stringify({ challenge, solution }), 'utf8').toString('base64')
    }
  }
  throw new Error('登录安全校验计算失败：超过最大尝试次数')
}

/**
 * 提取请求方法、地址和错误提示，便于定位脚本请求失败的位置
 * @param {unknown} error 请求异常
 * @returns {string} 错误说明
 */
function formatAxiosError(error) {
  if (!isAxiosError(error)) {
    return error instanceof Error ? error.message : String(error)
  }
  const method = error.config?.method?.toUpperCase() ?? 'REQUEST'
  const url = error.config?.url ?? ''
  const status = error.response?.status
  const body = error.response?.data
  const bizMessage = body && typeof body === 'object' && 'message' in body
    ? String(body.message)
    : undefined
  return status
    ? `${method} ${url} → HTTP ${status}${bizMessage ? `: ${bizMessage}` : ''}`
    : error.message
}

/**
 * 读取成功响应中的业务数据，业务失败时抛出后端提示
 * @param {import('axios').AxiosResponse<{ success: boolean, data: unknown, message?: string, code?: number }>} response 接口响应
 * @returns {unknown} 响应中的业务数据
 */
function unwrap(response) {
  const body = response.data
  if (!body?.success) {
    throw new Error(body?.message ?? `请求失败: ${response.config.method?.toUpperCase()} ${response.config.url}`)
  }
  return body.data
}

/**
 * HTTP 客户端
 *
 * dryRun：完整导入的模拟执行，不发送登录、查询或写入请求
 *
 * @param {{ baseUrl: string, apiPrefix: string, dryRun?: boolean }} options 服务地址、路径前缀及模拟执行开关
 */
export function createClient({ baseUrl, apiPrefix, dryRun = false }) {
  const root = `${baseUrl.replace(/\/$/, '')}${apiPrefix.startsWith('/') ? apiPrefix : `/${apiPrefix}`}`
  let token = ''

  const instance = create({
    baseURL: root,
    timeout: 30_000,
    headers: { 'Content-Type': 'application/json' },
  })

  instance.interceptors.request.use((config) => {
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  /** @param {string} label @param {() => Promise<unknown>} fn */
  async function run(label, fn) {
    if (dryRun) {
      console.log(`[dry-run] ${label}`)
      return undefined
    }
    console.log(`→ ${label}`)
    return fn()
  }

  return {
    root,
    dryRun,
    /** 非 dry-run 时真实读库 */
    get allowsLiveRead() {
      return !dryRun
    },
    /** 新会话客户端（同 host/模式），供租户操作员登录 */
    fork() {
      return createClient({ baseUrl, apiPrefix, dryRun })
    },
    /**
     * 获取安全校验参数并完成计算后登录，按结果保存正式令牌或等待选择租户
     * @param {string} account 登录账号
     * @param {string} plainPassword 明文密码，提交前计算 SHA-256
     */
    async login(account, plainPassword) {
      // 1. 按登录接口要求计算密码摘要，模拟模式不发送请求
      const password = sha256Hex(plainPassword)

      if (dryRun) {
        console.log(`[dry-run] POST /sys/auth/login account=${account}`)
        token = 'dry-run-token'
        return
      }
      let res
      try {
        // 2. 每次登录重新获取校验参数并计算，未启用验证时不提交安全校验数据
        const challenge = unwrap(await instance.get('/sys/auth/captcha/pow'))

        const powPayload = challenge ? solvePowChallenge(challenge) : undefined

        res = await instance.post('/sys/auth/login', { account, password, powPayload })
      }
      catch (error) {
        throw new Error(`登录失败: ${formatAxiosError(error)}`, { cause: error })
      }

      // 3. 取得正式令牌后保存；需要选租户时保留预登录结果
      const data = unwrap(res)

      if (data?.accessToken) {
        token = data.accessToken
        console.log(`✓ 已登录: ${account}`)
        return data
      }
      if (data?.preAuthToken) {
        token = ''
        console.log(`✓ 已登录（待选租户）: ${account}`)
        return data
      }
      throw new Error('登录成功但未返回 accessToken')
    },
    /**
     * 多租户成员用一次性 preAuthToken 进入指定租户
     * @param {string} preAuthToken 登录第一步返回的一次性预登录令牌
     * @param {string} tenantId 本次选择的租户 ID
     */
    async selectTenant(preAuthToken, tenantId) {
      if (dryRun) {
        console.log(`[dry-run] POST /sys/auth/select-tenant tenantId=${tenantId}`)
        token = 'dry-run-token'
        return { accessToken: token }
      }
      let res
      try {
        res = await instance.post('/sys/auth/select-tenant', { preAuthToken, tenantId })
      }
      catch (error) {
        throw new Error(`选择租户失败: ${formatAxiosError(error)}`, { cause: error })
      }
      const data = unwrap(res)
      if (!data?.accessToken) {
        throw new Error('选择租户后未返回 accessToken')
      }
      token = data.accessToken
      console.log(`✓ 已进入租户 ${tenantId}`)
      return data
    },
    /** @param {string} method @param {string} url @param {unknown} [body] */
    async request(method, url, body) {
      if (dryRun) {
        console.log(`[dry-run] ${method.toUpperCase()} ${url}`)
        if (body !== undefined) {
          console.log(JSON.stringify(body, null, 2))
        }
        return { id: `dry-${url}` }
      }
      try {
        const headers = body instanceof FormData ? { 'Content-Type': undefined } : undefined
        const res = await instance.request({ method, url, data: body, headers })
        return unwrap(res)
      }
      catch (error) {
        throw new Error(formatAxiosError(error), { cause: error })
      }
    },
    run,
  }
}

/** @param {unknown} data */
export function extractId(data) {
  if (!isNotNil(data)) {
    return undefined
  }
  if (typeof data === 'string' || typeof data === 'number') {
    return String(data)
  }
  if (typeof data === 'object' && data !== null && 'id' in data && isNotNil(data.id)) {
    return String(data.id)
  }
  return undefined
}
