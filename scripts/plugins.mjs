import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const plugins = []
for (const dir of readdirSync(join(root, 'plugins')).toSorted()) {
  const pkgFile = join(root, 'plugins', dir, 'package.json')
  if (!existsSync(pkgFile))
    continue
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'))
  if (!pkg.name.startsWith('@panova/plugin-'))
    continue
  if (!/^[a-z][a-z0-9-]*$/.test(dir) || pkg.name !== `@panova/plugin-${dir}` || pkg.exports?.['.']?.default !== './src/index.ts')
    throw new Error(`插件 ${dir} 不符合约定：目录名限小写字母、数字和连字符，name 须为 @panova/plugin-${dir}，exports['.'].default 须为 ./src/index.ts`)
  const symbol = `${dir.replace(/-([a-z])/g, (_, c) => c.toUpperCase())}Plugin`
  plugins.push({ dir, symbol })
}

const regular = plugins.filter(p => p.dir !== 'playground')
const lines = [
  'import type { PanovaPlugin } from \'@panova/kit\'',
  ...regular.map(p => `import { ${p.symbol} } from '../../plugins/${p.dir}/src/index'`),
  '',
  'export const installedPlugins: PanovaPlugin[] = [',
  ...regular.map(p => `  ${p.symbol},`),
  '] satisfies PanovaPlugin[]',
  '',
  'export async function loadInstalledPlugins(): Promise<PanovaPlugin[]> {',
]
if (plugins.some(p => p.dir === 'playground')) {
  lines.push('  if (import.meta.env.DEV) {', '    const { playgroundPlugin } = await import(\'../../plugins/playground/src/index\')', '', '    return [...installedPlugins, playgroundPlugin]', '  }')
}
lines.push('  return installedPlugins', '}', '')
const target = join(root, 'apps/admin/plugins.generated.ts')
if (!existsSync(target) || readFileSync(target, 'utf8') !== lines.join('\n'))
  writeFileSync(target, lines.join('\n'))
