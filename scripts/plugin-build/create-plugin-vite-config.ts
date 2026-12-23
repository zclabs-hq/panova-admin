import type { PluginOption } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { createPackageSubpathPlugin } from './package-subpath-vite-plugin.ts'

/**
 * 当独立构建产出插件自身的 CSS 文件时，在入口 JS 顶部自动注入相对路径样式导入
 * 导入插件 JS 时会同时加载布局样式，也可以单独导入 CSS
 *
 * @returns Vite 构建插件
 */
function createPluginStyleImportPlugin(): PluginOption {
  return {
    name: 'panova:plugin-style-import',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const cssAssets = Object.values(bundle)
        .filter(item => item.type === 'asset' && item.fileName.endsWith('.css'))
        .map(item => item.fileName)
        .toSorted()

      if (cssAssets.length === 0)
        return

      const entryChunk = Object.values(bundle).find(
        item => item.type === 'chunk' && item.isEntry,
      )

      if (!entryChunk || entryChunk.type !== 'chunk')
        return

      const imports = cssAssets
        .map(fileName => `import './${fileName}';`)
        .join('\n')

      entryChunk.code = `${imports}\n${entryChunk.code}`
    },
  }
}

/**
 * 构建插件的共享 Vite 库模式配置，统一输出 ESM 产物并将宿主提供的对等依赖标记为外部引用
 *
 * @param entryUrl 插件 `vite.config.ts` 的 `import.meta.url`
 * @param externalPackages 交由宿主提供的外部包前缀列表
 * @param plugins 插件构建使用的 Vite 插件列表，由各自包的依赖注入
 * @returns Vite 配置对象
 */
export function createPluginViteConfig(
  entryUrl: string,
  externalPackages: readonly string[],
  plugins: PluginOption[],
) {
  /**
   * 判断导入标识是否属于插件的外部对等依赖
   *
   * @param id 模块解析标识
   * @returns 需要外部化时返回 true
   */
  function isExternalDependency(id: string): boolean {
    return externalPackages.some(pkg => id === pkg || id.startsWith(`${pkg}/`))
  }

  return defineConfig({
    plugins: [
      createPackageSubpathPlugin(),
      createPluginStyleImportPlugin(),
      ...plugins,
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      lib: {
        entry: fileURLToPath(new URL('./src/index.ts', entryUrl)),
        formats: ['es'],
        fileName: 'index',
      },
      rolldownOptions: {
        external: isExternalDependency,
      },
    },
  })
}
