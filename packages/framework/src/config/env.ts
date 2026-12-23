import { z } from 'zod'

/** 构建环境变量的校验与缺省值，入口缺少 API 地址时拒绝启动 */
const appEnvSchema = z.object({
  /** Vite 内置：应用部署基路径，默认为 / */
  BASE_URL: z.string().default('/'),
  /** 应用标题 */
  VITE_APP_TITLE: z.string().trim().min(1).default('Panova Admin'),
  /** 浏览器存储键前缀，例如配置后会生成 `panova_token`；留空时不加前缀 */
  VITE_APP_STORAGE_PREFIX: z.string().trim().optional(),
  /** 开发环境的后端地址，Vite 会把接口请求转发到这里，例如 `http://127.0.0.1:8080` */
  VITE_APP_BASE_URL: z.string().trim().optional(),
  /** 所有接口请求共用的路径前缀，也就是 Axios 的 `baseURL`，例如 `/api` */
  VITE_APP_BASE_API: z.string().trim().min(1),
  /** 顶栏书本按钮打开的文档地址；留空时隐藏文档入口 */
  VITE_APP_DOCS_URL: z.string().trim().optional(),
  /** 当前环境 */
  VITE_APP_ENV: z.enum(['development', 'production']).default(
    import.meta.env.PROD
      ? 'production'
      : 'development',
  ),
})

/**
 * 把 Zod 的环境变量校验错误整理成可直接显示的多行文本
 *
 * @param error 环境变量校验失败时拿到的 Zod 错误
 * @returns 每行一个“变量路径：错误原因”的诊断文本
 */
function formatEnvError(error: z.ZodError) {
  return error.issues
    .map(issue => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n')
}

/** 当前 Vite 环境变量的校验结果 */
const parsedEnv = appEnvSchema.safeParse(import.meta.env)

if (!parsedEnv.success) {
  throw new Error(`[环境配置] Vite 环境变量配置无效：\n${formatEnvError(parsedEnv.error)}`)
}

/** 通过校验后供应用使用的环境配置 */
export const appEnv = parsedEnv.data
