import type { Plugin } from 'vite'
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileViewerRenderers } from '@file-viewer/vite-plugin'

/** 预览器按需加载 PDF Worker 和源码格式化模块 */
const PREVIEW_MODULE_ASSETS: Plugin = {
  name: 'panova:preview-module-assets',
  enforce: 'pre',
  transform: {
    filter: {
      id: /\/(?:renderer-pdf\/dist\/pdf\.js|renderer-text\/dist\/prettyPrint\.js)/,
    },
    /**
     * 改写预览器动态加载的资源路径
     *
     * @param code 源码内容
     * @param id 模块路径
     * @returns 改写后的模块代码
     */
    handler(code, id) {
      if (id.endsWith('/renderer-pdf/dist/pdf.js')) {
        return code.replace('import(\'./vendor/pdfjs/legacy/build/pdf.worker.mjs\')', 'import(/* @vite-ignore */ (import.meta.env.BASE_URL + \'vendor/pdf/pdf.worker.mjs\'))')
      }
      if (id.endsWith('/renderer-text/dist/prettyPrint.js')) {
        // 预览器内置的 TypeScript 解析器超过分包上限，改为按需加载项目的 Prettier 解析器
        return `import parserUrl from 'prettier/plugins/typescript.mjs?url';\n${code.replace(
          /import\((['"])\.\/prettyPrintPlugins\/typescript\.js\1\)/,
          'import(/* @vite-ignore */ parserUrl)',
        )}`
      }
    },
  },
}

/**
 * 创建文件预览器的 Vite 插件，复制静态资源并改写加载路径
 *
 * @returns Vite 插件列表
 */
export function createFileViewerVitePlugins(): Plugin[] {
  return [
    fileViewerRenderers({
      formats: ['xlsx', 'docx', 'html', 'pdf'],
      copyAssets: true,
      inject: false,
      chunkStrategy: 'none',
      scan: false,
    }),
    PREVIEW_MODULE_ASSETS,
    {
      name: 'panova:preview-asset-manifest',
      apply: 'build',
      closeBundle: {
        order: 'post',
        /** File Viewer 复制完资源后删除清单文件，其中记录了本机绝对路径，运行时也不读取 */
        async handler() {
          const { root, build } = this.environment.config

          await rm(resolve(root, build.outDir, 'flyfish-viewer-assets.json'), { force: true })
        },
      },
    },
  ]
}
