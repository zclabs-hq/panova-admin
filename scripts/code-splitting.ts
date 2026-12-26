import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 页面打包规则：
 * - `auth` 目录统一打进 `page-auth`
 * - `(errors)` 目录统一打进 `page-errors`
 * - `(platform)`、`(workspace)`、`(shared)` 下每个包含 `index.vue` 的页面目录单独打包
 * - 不属于任何页面、带 `index.ts` 出口或直接包含子页面的目录作为复用模块单独打包，如 `(shared)/system/menu` -> module-shared-system-menu
 *
 * 示例：
 * - views/(workspace)/system/user/index.vue -> page-workspace-system-user
 * - views/(platform)/tenant-center/tenant/index.vue -> page-platform-tenant-center-tenant
 *
 * 新增业务页面时只要保留 `index.vue` 入口，不需要再修改 `vite.config.ts`
 */
interface CodeSplittingGroup {
  name: string
  test: RegExp
  priority: number
  /** 至少被几个 chunk 共用才归入本组；未达到时留在使用它的页面或异步组件里 */
  minShareCount?: number
}

/** 把路径分隔符统一为 `/`，避免 Windows 路径影响打包文件名 */
function normalizePath(path: string) {
  return path.replaceAll('\\', '/')
}

/** 将目录名转成安全的正则片段，避免括号等特殊字符被当成正则语法 */
function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 把目录路径转为跨平台正则片段 */
function toPathPattern(dirPath: string) {
  return normalizePath(dirPath)
    .replace(/\/$/, '')
    .split('/')
    .map(escapeRegExp)
    .join('[\\\\/]')
}

/** 仓库根目录的路径正则片段，避免误收 `node_modules/<pkg>/src/` 下的第三方文件 */
const REPO_ROOT_PATTERN = toPathPattern(fileURLToPath(new URL('..', import.meta.url)))

/** 匹配框架 `src` 目录的路径表达式 */
const FRAMEWORK_SRC_PATTERN = toPathPattern(fileURLToPath(new URL('../packages/framework/src', import.meta.url)))

/** UI 组件包 `src` 目录的路径正则片段 */
const UI_SRC_PATTERN = toPathPattern(fileURLToPath(new URL('../packages/ui/src', import.meta.url)))

/** 富文本编辑器包 `src` 目录的路径正则片段 */
const RICH_TEXT_SRC_PATTERN = toPathPattern(fileURLToPath(new URL('../packages/rich-text/src', import.meta.url)))

/** 文件预览适配包 `src` 目录的路径正则片段 */
const FILE_VIEWER_SRC_PATTERN = toPathPattern(fileURLToPath(new URL('../packages/file-viewer/src', import.meta.url)))

/**
 * 生成只匹配指定工作区包源码的正则
 * @param pathPattern 相对目标包 `src` 的路径正则片段，目录分隔符统一写 `/`；传空字符串时匹配整个 `src` 目录
 * @param packageSrcPattern 目标包 `src` 目录的路径正则片段，默认 `FRAMEWORK_SRC_PATTERN`
 */
function createSourceTest(pathPattern: string, packageSrcPattern = FRAMEWORK_SRC_PATTERN) {
  return pathPattern
    ? new RegExp(`${packageSrcPattern}[\\\\/]${pathPattern.replaceAll('/', '[\\\\/]')}`)
    : new RegExp(`${packageSrcPattern}[\\\\/]`)
}

/** 生成匹配任意工作区包（`apps/*`、`packages/*`、`plugins/*`）源码的正则 */
function createWorkspaceSourceTest() {
  return new RegExp(`${REPO_ROOT_PATTERN}[\\\\/](?:apps|packages|plugins)[\\\\/][^\\\\/]+[\\\\/]src[\\\\/]`)
}

/** 根据业务页面的相对目录生成打包文件名 */
function createPageName(relativeDir: string) {
  return `page-${relativeDir.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`
}

type PageScope = 'platform' | 'workspace' | 'shared'

/** 生成正则，用来匹配当前页面目录及其内部文件 */
function createPageTest(scope: PageScope, relativeDir: string) {
  const pathPattern = relativeDir.split('/').map(escapeRegExp).join('[\\\\/]')
  return new RegExp(`[\\\\/]views[\\\\/]\\(${scope}\\)[\\\\/]${pathPattern}(?:[\\\\/]|$)`)
}

/** 扫描一个视图作用域目录，生成页面和跨页面复用模块分组 */
function scanScopeGroups(
  root: string,
  pagePrefix: string,
  modulePrefix: string,
  createTest: (relativeDir: string) => RegExp,
): CodeSplittingGroup[] {
  const groups: CodeSplittingGroup[] = []

  if (!existsSync(root))
    return groups

  /**
   * 找到页面入口后继续向下扫描，子页面会用更高优先级单独成组
   * @param dir 当前扫描的目录
   * @param grouped 祖先目录是否已经是页面或复用模块，已归组时不再生成复用模块组
   */
  function walk(dir: string, grouped: boolean) {
    const relativeDir = normalizePath(relative(root, dir))
    const isPage = existsSync(join(dir, 'index.vue'))
    const isModule = !isPage && !grouped && relativeDir !== '' && isViewModuleRoot(dir)

    if (relativeDir && isPage) {
      groups.push({
        name: `${pagePrefix}-${createPageName(relativeDir).slice('page-'.length)}`,
        test: createTest(relativeDir),
        // 子页面目录要先匹配，避免 `system/user` 被 `system` 这类父目录提前匹配
        priority: 10 + relativeDir.split('/').length,
      })
    }
    else if (isModule) {
      // 跨页面复用的视图模块（如 `(shared)/system/menu`）单独成组；优先级低于所有页面组，目录下的子页面仍归各自页面
      groups.push({
        name: `${modulePrefix}-${createPageName(relativeDir).slice('page-'.length)}`,
        test: createTest(relativeDir),
        priority: 9,
      })
    }

    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory())
        walk(join(dir, entry.name), grouped || isPage || isModule)
    }
  }

  walk(root, false)
  return groups
}

/** 扫描指定页面命名空间下的所有 `index.vue`，并为每个页面目录生成打包配置 */
function createNamespacePageGroups(scope: PageScope) {
  const root = fileURLToPath(new URL(`../apps/admin/src/views/(${scope})`, import.meta.url))

  return scanScopeGroups(
    root,
    `page-${scope}`,
    `module-${scope}`,
    relativeDir => createPageTest(scope, relativeDir),
  )
}

/** 自动扫描 `plugins/<id>/src/views/` 与插件共享源码，生成各插件独立分包配置 */
function createPluginPageGroups(): CodeSplittingGroup[] {
  const pluginsRoot = fileURLToPath(new URL('../plugins', import.meta.url))

  if (!existsSync(pluginsRoot))
    return []

  const groups: CodeSplittingGroup[] = []
  const scopes: PageScope[] = ['platform', 'workspace', 'shared']

  for (const entry of readdirSync(pluginsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory())
      continue

    const pluginId = entry.name
    const pluginSrcRoot = join(pluginsRoot, pluginId, 'src')
    const pluginSrcPattern = toPathPattern(pluginSrcRoot)

    for (const scope of scopes) {
      const scopeRoot = join(pluginSrcRoot, 'views', `(${scope})`)

      groups.push(...scanScopeGroups(
        scopeRoot,
        `plugin-${pluginId}-${scope}`,
        `plugin-${pluginId}-module-${scope}`,
        (relativeDir) => {
          const pathPattern = relativeDir.split('/').map(escapeRegExp).join('[\\\\/]')
          return new RegExp(`${pluginSrcPattern}[\\\\/]views[\\\\/]\\(${scope}\\)[\\\\/]${pathPattern}(?:[\\\\/]|$)`)
        },
      ))
    }

    if (existsSync(pluginSrcRoot)) {
      groups.push({
        name: `plugin-${pluginId}-shared`,
        test: new RegExp(`${pluginSrcPattern}[\\\\/]`),
        priority: 3,
        minShareCount: 2,
      })
    }
  }

  return groups
}

/**
 * 判断目录是否为跨页面复用的视图模块：带公共 `index.ts` 出口，或直接包含多个子页面的共用代码
 * @param dir 待判断的目录
 */
function isViewModuleRoot(dir: string) {
  if (existsSync(join(dir, 'index.ts')))
    return true
  return readdirSync(dir, { withFileTypes: true })
    .some(entry => entry.isDirectory() && existsSync(join(dir, entry.name, 'index.vue')))
}

/** 返回 `vite.config.ts` 需要的页面打包配置 */
export function createPageGroups(): CodeSplittingGroup[] {
  return [
    { name: 'page-auth', test: /[\\/]views[\\/]auth[\\/]/, priority: 10 },
    { name: 'page-errors', test: /[\\/]views[\\/]\(errors\)[\\/]/, priority: 10 },
    ...createNamespacePageGroups('platform'),
    ...createNamespacePageGroups('workspace'),
    ...createNamespacePageGroups('shared'),
    ...createPluginPageGroups(),
  ]
}

/** 把跨页面源码按职责拆包，避免公共模块被归入第一个业务页 chunk */
export function createSharedSourceGroups(): CodeSplittingGroup[] {
  return [
    // 图表和富文本只在少数页面使用，单独成组后外壳公共包不会把 `vendor-chart` / `vendor-editor` 带进首屏
    {
      name: 'app-chart',
      test: createSourceTest('components/ui/chart/', UI_SRC_PATTERN),
      priority: 9,
    },
    {
      name: 'app-rich-text',
      test: createSourceTest('', RICH_TEXT_SRC_PATTERN),
      priority: 9,
    },
    {
      name: 'app-file-viewer',
      test: createSourceTest('', FILE_VIEWER_SRC_PATTERN),
      priority: 9,
    },
    // 预览组件也在附件目录下，不能被普通附件操作提前加载
    {
      name: 'app-file-viewer',
      test: createSourceTest('components/business-file/components/FileContentPreview\\.vue'),
      priority: 10,
    },
    // 验证码只有登录页用，附件和偏好设置只在业务页、个人中心和设置页用；单独成组后不再随外壳公共包进入首屏
    {
      name: 'app-captcha',
      test: createSourceTest('components/captcha/'),
      priority: 9,
    },
    {
      name: 'app-attachment',
      test: createSourceTest('components/business-file/'),
      priority: 9,
    },
    {
      name: 'app-file-template',
      test: createSourceTest('components/file-template/'),
      priority: 9,
    },
    {
      name: 'app-tenant-quota',
      test: createSourceTest('components/tenant-quota/'),
      priority: 9,
    },
    {
      name: 'app-preferences',
      test: createSourceTest('components/preferences/'),
      priority: 9,
    },
    {
      name: 'app-data-table',
      test: createSourceTest('(?:components/data-table|composables/(?:table-filter|table-page))/'),
      priority: 8,
    },
    // 表单只在弹层和编辑页使用；扩展控件外壳也会用到，两者分开后表单不再随扩展控件进入首屏
    {
      name: 'app-form',
      test: createSourceTest('components/form/'),
      priority: 7,
    },
    {
      name: 'app-ui-ext',
      test: createSourceTest('components/ui-ext/', UI_SRC_PATTERN),
      priority: 7,
    },
    // 只收至少两处共用的源码；只有一处使用的异步组件、页面专用工具留在使用方，避免它们把表单等依赖静态带进首屏
    // 语言包按语言动态加载，同样不并入这里，每种语言各自成包
    {
      name: 'app-shared',
      test: createWorkspaceSourceTest(),
      priority: 2,
      minShareCount: 2,
    },
  ]
}
