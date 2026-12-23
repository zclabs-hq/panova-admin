import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import ts from 'typescript'

/**
 * 为插件包生成公共 TypeScript 声明文件（`.d.ts`）
 * `dist/` 只收录该插件公共模块的声明，跳过 `views/` 和已有的 `.d.ts` 文件
 */

const pluginRoot = process.cwd()
const pluginSrcDir = `${path.join(pluginRoot, 'src').replaceAll('\\', '/')}/`
const pluginDistDir = `${path.join(pluginRoot, 'dist').replaceAll('\\', '/')}/`
const pluginViewsDir = `${pluginSrcDir}views/`
const tsconfigPath = path.join(pluginRoot, 'tsconfig.json')

const configResult = ts.readConfigFile(tsconfigPath, ts.sys.readFile)
if (configResult.error) {
  console.error(ts.formatDiagnostic(configResult.error, ts.createCompilerHost({})))
  process.exit(1)
}

const parsed = ts.parseJsonConfigFileContent(configResult.config, ts.sys, pluginRoot)
const options = {
  ...parsed.options,
  noEmit: false,
  declaration: true,
  emitDeclarationOnly: true,
  declarationMap: false,
}

const program = ts.createProgram(parsed.fileNames, options)
const diagnostics = []

for (const sourceFile of program.getSourceFiles()) {
  const normalized = sourceFile.fileName.replaceAll('\\', '/')
  if (!normalized.startsWith(pluginSrcDir) || normalized.startsWith(pluginViewsDir) || sourceFile.isDeclarationFile)
    continue

  const emitResult = program.emit(sourceFile, (fileName, data) => {
    const normalizedOut = fileName.replaceAll('\\', '/')
    if (!normalizedOut.endsWith('.d.ts') || !normalizedOut.startsWith(pluginSrcDir))
      return

    const targetPath = `${pluginDistDir}${normalizedOut.slice(pluginSrcDir.length)}`
    const targetDir = path.dirname(targetPath)
    if (!existsSync(targetDir))
      mkdirSync(targetDir, { recursive: true })
    writeFileSync(targetPath, data, 'utf8')
  })

  diagnostics.push(...emitResult.diagnostics)
}

if (diagnostics.length > 0) {
  const host = ts.createCompilerHost(options)
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, host))
  process.exit(1)
}
