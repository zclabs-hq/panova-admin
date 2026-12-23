import type { Plugin } from 'vite'

// 工作区子包的 `#/` 路径别名解析插件：
// 1. `apps/admin` 与 `plugins` 下各子包源码直接联调（热更新直连 `src/`，无需预编译 `dist/`）；
// 2. 仓库禁止超过两层的相对路径导入（`../../../`），且模块导入默认省略 `.ts` 后缀与 `/index.ts`；
// 3. TypeScript 靠各子包 `package.json` 的 `"#/*": ["./src/*.ts", "./src/*.tsx", "./src/*/index.ts", "./src/*"]` 完成类型检查，
//    但 Vite 8 内置的 `package.json` `exports` 子路径匹配既不支持数组按文件存在回退，也会把 `(shared)` 括号目录当成正则分组导致匹配失败
// 本插件在开发与构建期拦截 `#/` 前缀，将其定位到「导入方所在子包的 `src/`」后交还 Vite 原生解析流程，新增目录无需改 `package.json`
/**
 * 创建工作区子包 `#/` 路径别名 Vite 插件
 *
 * @returns Vite 插件实例
 */
export function createPackageSubpathPlugin(): Plugin {
  return {
    name: 'panova:package-subpath',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source.startsWith('#/') || !importer)
        return null

      const normalized = importer.replaceAll('\\', '/').split('?')[0]
      const srcIndex = normalized.lastIndexOf('/src/')

      if (srcIndex === -1)
        return null

      const target = `${normalized.slice(0, srcIndex)}/src/${source.slice(2)}`

      return this.resolve(target, importer, { ...options, skipSelf: true })
    },
  }
}
