import type { Plugin } from 'vite'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite'
import { createFileViewerVitePlugins } from '../../packages/file-viewer/src/vite.ts'
import { createPageGroups, createSharedSourceGroups } from '../../scripts/code-splitting.ts'
import { enumSyncPlugin } from '../../scripts/enum-sync/index.mjs'
import { createPackageSubpathPlugin } from '../../scripts/plugin-build/package-subpath-vite-plugin.ts'
import pkg from './package.json' with { type: 'json' }

/**
 * 把 `@unovis/vue` 主入口标为无副作用
 * 主入口在 package.json 中声明了副作用，只为注入几条容器样式；按副作用保留后，`ui/chart` 与图表页从主入口取用的
 * 少数组件会带上全部组件，Graph、地图、Sankey 连同 elkjs、maplibre-gl、leaflet、three 都进入产物
 * 依赖解析阶段读取的 package.json 优先于 `treeshake.moduleSideEffects`，只能在 transform 阶段覆盖；
 * 容器样式改由 `packages/ui/src/styles/components.css` 提供
 */
const UNOVIS_VUE_ENTRY_PLUGIN: Plugin = {
  name: 'panova:unovis-vue-entry',
  apply: 'build',
  transform: {
    filter: { id: /node_modules[\\/]@unovis[\\/]vue[\\/]index\.js$/ },
    handler: code => ({ code, moduleSideEffects: false }),
  },
}

/** 应用根目录，确保在不同工作目录下都能读取到 `apps/admin` 的环境变量与入口 */
const APP_ROOT = fileURLToPath(new URL('.', import.meta.url))

/** 东八区相对 UTC 的毫秒偏移量 */
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * 生成固定东八区的 ISO 构建时间串，与打包机时区无关且便于人工核对
 * @param date 构建触发时间，默认取当前时间
 * @returns 形如 `2026-12-10T10:33:31.833+08:00` 的时间字符串
 */
function formatBeijingBuildId(date = new Date()): string {
  return `${new Date(date.getTime() + BEIJING_OFFSET_MS).toISOString().slice(0, -1)}+08:00`
}

export default defineConfig(({ mode }) => {
  // `vite.config.ts` 里不能直接读取 `import.meta.env`，这里用 `loadEnv` 读取当前模式的环境变量文件
  const env = loadEnv(mode, APP_ROOT, 'VITE_')
  const baseUrl = env.VITE_APP_BASE_URL
  const baseApi = env.VITE_APP_BASE_API ?? '/api'

  // 页面代码和版本文件共用同一个固定东八区构建时间
  const buildId = formatBeijingBuildId()

  const versionJson = JSON.stringify({ version: pkg.version, buildId })

  // `pnpm dev:https` 用自签名证书启动开发服务；手机经局域网 IP 访问时 http 不算安全上下文，登录安全校验依赖的 `crypto.subtle` 不可用
  const devHttps = process.env.DEV_HTTPS === 'true'

  return {
    root: APP_ROOT,
    // ALTCHA 以 Web Component 形式渲染，告诉 Vue 编译器不要把 `altcha-widget` 当成 Vue 组件解析
    plugins: [
      createPackageSubpathPlugin(),
      vue({
        template: {
          compilerOptions: {
            isCustomElement: tag => tag === 'altcha-widget',
          },
        },
      }),
      ...createFileViewerVitePlugins(),
      tailwindcss(),
      devHttps && basicSsl(),
      UNOVIS_VUE_ENTRY_PLUGIN,
      {
        name: 'panova:build-version',
        // 开发服务没有构建产物，手动检查时返回本次启动的版本信息
        configureServer(server) {
          server.middlewares.use('/version.json', (_request, response) => {
            response.setHeader('Content-Type', 'application/json')
            response.setHeader('Cache-Control', 'no-store')
            response.end(versionJson)
          })
        },
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: versionJson,
          })
        },
      },
      {
        name: 'panova:release-licenses',
        apply: 'build',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'LICENSE',
            source: readFileSync(new URL('../../LICENSE', import.meta.url)),
          })
          const pluginsDir = new URL('../../plugins/', import.meta.url)
          for (const name of readdirSync(pluginsDir).toSorted()) {
            const license = new URL(`${name}/LICENSE`, pluginsDir)
            if (name !== 'playground' && existsSync(license)) {
              this.emitFile({
                type: 'asset',
                fileName: `licenses/plugin-${name}/LICENSE`,
                source: readFileSync(license),
              })
            }
          }
        },
      },
      // 开发时从本地后端同步框架和各插件的 `enums/generated/`，构建时不运行
      enumSyncPlugin(),
    ],

    // `vue-i18n` 使用完整功能，关闭 Options API 兼容模式与生产环境调试工具
    // 从 `package.json` 读取版本号，登录页等位置可以通过 `__APP_VERSION__` 展示
    define: {
      __VUE_I18N_FULL_INSTALL__: true,
      __VUE_I18N_LEGACY_API__: false,
      __INTLIFY_PROD_DEVTOOLS__: false,
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@workspace/tailwind.css': join(searchForWorkspaceRoot(APP_ROOT), 'tailwind.css'),
      },
    },

    optimizeDeps: {
      // 只从应用入口扫描依赖，避免 tasks 中的历史验证页面参与扫描
      entries: ['index.html'],
    },

    build: {
      outDir: '../../dist',
      emptyOutDir: true,
      // 动态图标名称要求保留完整 lucide 映射，其余业务和公共源码仍按 500 KB 内拆分
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        // 配合上面的 `@unovis/vue` 主入口声明：无副作用的再导出入口只编译实际用到的模块，
        // 未使用的地图组件不再被解析，也就不会额外产出 maplibre-gl 的 Worker 文件
        experimental: {
          lazyBarrel: true,
          chunkOptimization: {
            avoidRedundantChunkLoads: false,
          },
        },
        output: {
          strictExecutionOrder: true,
          // 第三方库按用途拆包；`priority` 越大越先匹配；体积大且很少更新的库单独打包，让浏览器缓存更久
          codeSplitting: {
            // 每组只收匹配模块，依赖继续按自己的职责组归档，避免业务页吸入全部公共代码
            includeDependenciesRecursively: false,
            groups: [
              // 预览器和解析库单独分包，打开对应预览时才加载
              {
                debugName: 'preview',
                name: id => `preview-${id.split('/node_modules/').pop()?.split('/').slice(0, id.includes('/@file-viewer/')
                  ? 2
                  : 1).join('-').replace('@', '') ?? 'engine'}`,
                test: /node_modules[\\/](@file-viewer|@xmldom|e-virt-table|jszip|styled-exceljs|utif|tinycolor2|prettier|@prettier|highlight\.js|marked|pako)[\\/]/,
                maxSize: 420_000,
                priority: 40,
              },
              // 体积较大的核心库分别打包
              // 导览脚本和默认样式在点击问号后才加载
              { name: 'vendor-tour', test: /node_modules[\\/]driver\.js[\\/]/, priority: 30 },
              // 表格和虚拟滚动只在列表页使用，单独打包；请求库首屏就要用，留在 `vendor-tanstack`
              { name: 'vendor-table', test: /node_modules[\\/]@tanstack[\\/](vue-table|table-core|vue-virtual|virtual-core)[\\/]/, priority: 31 },
              // 表单状态库只在表单弹层和编辑页使用，单独打包，不随请求库进入首屏
              { name: 'vendor-tanstack-form', test: /node_modules[\\/]@tanstack[\\/](vue-form|form-core|vue-store|store|pacer-lite|devtools-event-client)[\\/]/, priority: 31 },
              { name: 'vendor-tanstack', test: /node_modules[\\/]@tanstack[\\/]/, priority: 30 },
              // `@floating-ui` 是 reka-ui 弹层定位依赖，tiptap 也会用到；归入 UI 包，避免首屏为它加载整个编辑器包
              { name: 'vendor-ui', test: /node_modules[\\/](reka-ui|@floating-ui)[\\/]/, priority: 30 },
              { name: 'vendor-i18n', test: /node_modules[\\/](vue-i18n|@intlify)[\\/]/, priority: 30 },
              // 常用图标合并为一个共享包，其余图标留给登录后加载的 lucide-icons
              {
                name: 'lucide-base',
                test: /node_modules[\\/]@lucide[\\/]vue[\\/]/,
                minShareCount: 2,
                priority: 30,
              },
              // 富文本编辑器只在消息模板等编辑页使用，单独打包后其他页面不加载
              { name: 'vendor-editor', test: /node_modules[\\/](@tiptap|prosemirror-[\w-]+|orderedmap|rope-sequence|w3c-keyname|linkifyjs)[\\/]/, priority: 30 },
              // 水印库在开启水印后才按需加载，单独打包，避免并入下方的 `vendor` 包后随首屏加载
              { name: 'vendor-watermark', test: /node_modules[\\/]watermark-js-plus[\\/]/, priority: 30 },
              // 登录安全校验组件只在登录页按需加载，单独打包，避免进入公共 vendor
              { name: 'vendor-altcha', test: /node_modules[\\/](altcha|hash-wasm)[\\/]/, priority: 30 },
              // 单独打包流程图画布，未安装工作流插件时此分组不命中
              // d3-zoom、d3-drag 只有画布用到，优先级高于下方图表组的 d3 规则；d3-selection 等与图表共用的仍归图表组
              { name: 'vendor-flow', test: /node_modules[\\/](@xyflow|d3-zoom|d3-drag)[\\/]/, priority: 31 },
              // 图表库及其 d3 / emotion 依赖只在数据概览等图表页使用，单独打包
              { name: 'vendor-chart', test: /node_modules[\\/](@unovis|d3-[\w-]+|internmap|@emotion|stylis|@juggle[\\/]resize-observer|throttle-debounce)[\\/]/, priority: 30 },

              // 其余常用库按用途合并打包
              { name: 'vendor-vue', test: /node_modules[\\/](@vue|vue|vue-router|pinia)[\\/]/, priority: 20 },
              { name: 'vendor-form', test: /node_modules[\\/](zod|vee-validate|@vee-validate|valibot)[\\/]/, priority: 20 },
              { name: 'vendor-utils', test: /node_modules[\\/](axios|dayjs|@vueuse|es-toolkit|clsx|tailwind-merge|class-variance-authority|defu|klona|vue-sonner|vue-draggable-plus)[\\/]/, priority: 20 },

              ...createPageGroups(),
              ...createSharedSourceGroups(),

              // 剩余的 `node_modules` 依赖统一打进 `vendor` 包
              { name: 'vendor', test: /^(?!.*[\\/]@lucide[\\/]vue[\\/]).*node_modules[\\/]/, priority: 1 },
            ],
          },
        },
      },
    },

    server: {
      host: '0.0.0.0',
      port: 3200,
      open: false,
      // Panova API 按配置去掉 `/api` 前缀；调度协议由后端直接提供
      proxy: baseUrl
        ? {
            [baseApi]: {
              target: baseUrl,
              changeOrigin: true,
              rewrite: (path: string) => path.replace(new RegExp(`^${baseApi}`), ''),
            },
          }
        : {},
    },
  }
})
