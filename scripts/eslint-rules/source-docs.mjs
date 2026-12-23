import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 框架组件的根目录，供跨包引用 `@panova/framework/components/*` 时核对目录入口 */
const FRAMEWORK_COMPONENTS_ROOT = fileURLToPath(new URL('../../packages/framework/src/components', import.meta.url)).replaceAll('\\', '/')

/** 框架组件的导入路径前缀 */
const FRAMEWORK_COMPONENTS_PREFIX = '@panova/framework/components/'

/** UI 组件包的组件根目录，供跨包引用 `@panova/ui/components/*` 时核对目录入口 */
const UI_COMPONENTS_ROOT = fileURLToPath(new URL('../../packages/ui/src/components', import.meta.url)).replaceAll('\\', '/')

/** UI 组件包别名导入前缀 */
const UI_COMPONENTS_PREFIX = '@panova/ui/components/'

/** 判断节点前是否有紧贴声明且非上一条语句尾注的说明 */
function hasLeadingComment(source, node) {
  const comments = source.getCommentsBefore(node)
  const comment = comments.at(-1)
  if (!comment || !comment.value.trim() || node.loc.start.line - comment.loc.end.line > 1)
    return false
  const previous = source.getTokenBefore(comment)
  return !previous || previous.loc.end.line < comment.loc.start.line
}

/** 只检查模块级和导出的声明；函数体内的局部 const 由变量名表达用途，需要时再写注释说明原因 */
function moduleLevelDeclaration(node) {
  return node.parent.type === 'Program' || node.parent.type === 'ExportNamedDeclaration'
}

/** 框架内置调用的用途由调用名表达，返回值声明无需重复说明 */
const FRAMEWORK_CONST_CALLS = new Set([
  'useI18n',
  'defineProps',
  'defineEmits',
  'useTemplateRef',
  'useSlots',
  'useRoute',
  'useRouter',
  'useNavigation',
  'useAttrs',
])

/**
 * 判断 defineOptions 上方的职责说明是否为单行 // 注释
 * @param source 当前文件的源码对象
 * @param statement defineOptions 所在的语句
 */
function isSingleLineDuty(source, statement) {
  const comments = source.getCommentsBefore(statement)
  const last = comments.at(-1)
  if (!last)
    return true
  const previous = comments.at(-2)
  const stacked = previous?.type === 'Line' && last.loc.start.line - previous.loc.end.line === 1
  return last.type === 'Line' && !stacked
}

/** 检查组件宏及独立声明的说明；不生成注释，语义由编写者核对 */
const declarationDocs = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      declaration: '模块级或导出的 const 声明需要紧贴声明的用途说明',
      macro: '{{name}} 需要组件职责或接口语义说明',
      dutyFormat: 'defineOptions 上方的组件职责说明写成一行 // 注释',
      member: '组件接口字段或事件需要说明含义与参数边界',
      componentName: '组件名 {{actual}} 必须与文件名 {{expected}} 保持一致',
    },
  },
  create(context) {
    const source = context.sourceCode
    const file = context.filename.replaceAll('\\', '/')
    const fileStem = path.posix.basename(file, '.vue')
    const isRouteEntry = file.endsWith('.vue') && (fileStem === 'index' || /^\[.+\]$/.test(fileStem))
    const macroTypes = []
    return {
      VariableDeclaration(node) {
        if (node.kind !== 'const' || !moduleLevelDeclaration(node))
          return
        if (node.declarations.length === 1) {
          let value = node.declarations[0].init
          while (value?.type === 'AwaitExpression'
            || (value?.type === 'CallExpression' && value.callee.type === 'Identifier' && value.callee.name === 'withDefaults')) {
            value = value.type === 'AwaitExpression'
              ? value.argument
              : value.arguments[0]
          }
          if (value?.type === 'CallExpression' && value.callee.type === 'Identifier' && FRAMEWORK_CONST_CALLS.has(value.callee.name))
            return
        }
        const target = node.parent.type === 'ExportNamedDeclaration'
          ? node.parent
          : node
        if (!hasLeadingComment(source, target))
          context.report({ node, messageId: 'declaration' })
      },
      CallExpression(node) {
        // 1. 过滤只检查组件声明与选项宏
        if (node.callee.type !== 'Identifier' || ![
          'defineOptions',
          'defineProps',
          'defineEmits',
          'defineSlots',
        ].includes(node.callee.name)) {
          return
        }

        // 2. 校验宏说明、defineOptions 单行职责注释及组件名与文件名一致
        if (node.parent.type === 'ExpressionStatement' && !hasLeadingComment(source, node.parent)) {
          context.report({
            node,
            messageId: 'macro',
            data: { name: node.callee.name },
          })
        }
        if (node.callee.name === 'defineOptions' && node.parent.type === 'ExpressionStatement' && !isSingleLineDuty(source, node.parent))
          context.report({ node, messageId: 'dutyFormat' })
        if (node.callee.name === 'defineOptions' && !isRouteEntry && file.endsWith('.vue')) {
          const arg = node.arguments[0]
          if (arg?.type === 'ObjectExpression') {
            const nameProp = arg.properties.find(p => p.type === 'Property' && !p.computed && ((p.key.type === 'Identifier' && p.key.name === 'name') || (p.key.type === 'Literal' && p.key.value === 'name')))
            if (nameProp?.value?.type === 'Literal' && typeof nameProp.value.value === 'string' && nameProp.value.value !== fileStem) {
              context.report({
                node: nameProp.value,
                messageId: 'componentName',
                data: { actual: nameProp.value.value, expected: fileStem },
              })
            }
          }
        }

        // 3. 收集宏类型参数，交由 Program:exit 统一检查成员字段注释
        const params = node.typeArguments?.params ?? node.typeParameters?.params ?? []
        macroTypes.push(...params)
      },
      'Program:exit': function (program) {
        const declarations = new Map()
        for (const statement of program.body) {
          const declaration = statement.type === 'ExportNamedDeclaration'
            ? statement.declaration
            : statement
          if (declaration && ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration'].includes(declaration.type))
            declarations.set(declaration.id.name, declaration)
        }
        const visited = new Set()
        function checkType(type) {
          if (!type || visited.has(type))
            return
          visited.add(type)

          // 1. 沿类型引用、别名、继承、联合和交叉类型递归查找成员声明
          if (type.type === 'TSTypeReference' && type.typeName.type === 'Identifier')
            checkType(declarations.get(type.typeName.name))
          if (type.type === 'TSTypeAliasDeclaration')
            checkType(type.typeAnnotation)
          if (type.type === 'TSInterfaceDeclaration') {
            checkType(type.body)
            for (const parent of type.extends ?? [])
              checkType(declarations.get(parent.expression?.name))
          }
          if (type.type === 'TSIntersectionType' || type.type === 'TSUnionType')
            type.types.forEach(checkType)

          // 2. 检查当前类型直接声明的成员，递归中已访问的类型不会重复检查
          const members = type.type === 'TSInterfaceBody'
            ? type.body
            : type.type === 'TSTypeLiteral'
              ? type.members
              : []

          for (const member of members) {
            if (!hasLeadingComment(source, member))
              context.report({ node: member, messageId: 'member' })
          }
        }
        macroTypes.forEach(checkType)
      },
    }
  },
}

/** 页面模块的 shared.ts，以及它拆分后 shared/ 目录里的文件 */
const SHARED_MODULE_FILE = /\/shared(?:\.ts|\/[^/]+\.ts)$/

/** shared 文件不能依赖的包与别名：Vue 响应式、状态、组件内 i18n 与组合式函数 */
const SHARED_FORBIDDEN_IMPORT = /^(?:vue(?:\/|$)|pinia(?:\/|$)|vue-i18n(?:\/|$)|@vueuse\/|(?:@|#)\/stores(?:\/|$)|(?:@|#)\/composables(?:\/|$)|@panova\/framework\/stores(?:\/|$)|@panova\/(?:framework|ui|utils)\/composables(?:\/|$))/

/** shared 文件经相对路径引到的 store 与组合式函数目录，包括页面自己的 composables/ */
const SHARED_FORBIDDEN_PATH = /\/src\/(?:stores|composables)(?:\/|$)|\/views\/.+\/composables(?:\/|$)/

/** shared 文件允许只导入类型的来源：组合式函数目录里导出的业务类型不带运行时依赖 */
const SHARED_TYPE_ONLY_ALLOWED = /^(?:@|#)\/composables(?:\/|$)|^@panova\/(?:framework|ui|utils)\/composables(?:\/|$)|\/src\/composables(?:\/|$)|\/views\/.+\/composables(?:\/|$)/

/**
 * 判断导入或导出语句是否只涉及类型
 *
 * @param node ImportDeclaration、ExportNamedDeclaration 等节点
 * @returns 整条语句或全部具名项都是类型时返回 true
 */
function isTypeOnly(node) {
  if (node.importKind === 'type' || node.exportKind === 'type')
    return true
  const specifiers = node.specifiers ?? []
  return specifiers.length > 0 && specifiers.every(item => item.importKind === 'type' || item.exportKind === 'type')
}

/** 按页面命名空间与包边界检查导入来源；保留包内部两层以内的相对引用 */
const moduleBoundary = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      deepRelative: '禁止超过两层的相对路径导入（../../../），请使用包内别名 #/（apps/admin 使用 @/）',
      shared: 'shared.ts 与 shared/ 目录只承载纯 TypeScript，不依赖 Vue、Pinia、vue-i18n、@vueuse、store 或组合式函数',
      public: '跨命名空间复用业务模块须从公共 index.ts 导入',
      crossPlugin: '插件包只能依赖 @panova/{utils,ui,file-viewer,rich-text,kit,framework} 与自身源码，禁止跨插件或反向引用宿主路径',
      frameworkCross: 'packages/* 包严禁引用 apps/* 或 plugins/* 路径',
    },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/')
    const srcIndex = file.lastIndexOf('/src/')
    const namespace = file.match(/\/views\/\(([^)]+)\)\//)?.[1]
    const selfPlugin = file.match(/\/plugins\/([^/]+)\/src\//)?.[1]
    const inWorkspacePackage = /\/packages\/[^/]+\/src\//.test(file)
    function check(node, value) {
      // 1. 校验深层相对路径及 packages/* 跨层引用限制
      if (typeof value !== 'string')
        return
      if (/^(?:\.\.\/){3,}/.test(value))
        context.report({ node, messageId: 'deepRelative' })
      const importedPath = value.startsWith('.')
        ? path.join(path.dirname(file), value).replaceAll('\\', '/')
        : value.startsWith('#/') && srcIndex !== -1
          ? `${file.slice(0, srcIndex)}/src/${value.slice(2)}`
          : value
      if (inWorkspacePackage && (/^@panova\/(?:admin|plugin-[^/]+)(?:\/|$)/.test(value) || /\/(?:apps|plugins)\/[^/]+(?:\/|$)/.test(importedPath))) {
        context.report({ node, messageId: 'frameworkCross' })
      }

      // 2. 校验插件包隔离限制及 shared 模块的纯 TypeScript 边界
      if (selfPlugin) {
        const targetPlugin = importedPath.match(/\/plugins\/([^/]+)(?:\/|$)/)?.[1]
        if (
          /^@panova\/admin(?:\/|$)/.test(value)
          || /^@panova\/plugin-[^/]+(?:\/|$)/.test(value)
          || (targetPlugin && targetPlugin !== selfPlugin)
          || /\/apps\/[^/]+(?:\/|$)/.test(importedPath)
        ) {
          context.report({ node, messageId: 'crossPlugin' })
        }
      }
      if (SHARED_MODULE_FILE.test(file)
        && (SHARED_FORBIDDEN_IMPORT.test(value) || SHARED_FORBIDDEN_PATH.test(importedPath))
        && !(isTypeOnly(node) && SHARED_TYPE_ONLY_ALLOWED.test(importedPath))) {
        context.report({ node, messageId: 'shared' })
      }

      // 3. 校验跨视图命名空间导入是否经由公共 index.ts 入口
      const imported = importedPath.match(/(?:^|\/)views\/\(([^)]+)\)\/(.+)/)
      if (!namespace || !imported || imported[1] === namespace)
        return
      const segments = imported[2].split('/')
      if (segments.length > 2 && !(segments.length === 3 && ['index', 'index.ts'].includes(segments[2])))
        context.report({ node, messageId: 'public' })
    }
    return {
      ImportDeclaration(node) { check(node, node.source.value) },
      ExportNamedDeclaration(node) {
        if (node.source)
          check(node, node.source.value)
      },
      ExportAllDeclaration(node) { check(node, node.source.value) },
      ImportExpression(node) {
        if (node.source.type === 'Literal')
          check(node, node.source.value)
        else if (node.source.type === 'TemplateLiteral' && node.source.expressions.length === 0)
          check(node, node.source.quasis[0]?.value.cooked)
      },
    }
  },
}

/** 句末句号：后面只剩空白或右括号、右引号 */
const TRAILING_FULL_STOP = /。(?=[）」”]|\s*$)/g

/** 去掉注释文本里的句号：句末直接删除，句中改为分号 */
function stripFullStops(text) {
  return text.split('\n').map(line => line.replace(TRAILING_FULL_STOP, '').replaceAll('。', '；')).join('\n')
}

/** 注释不写句号，与后端 Checkstyle 的注释规则保持一致 */
const commentPunctuation = {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    schema: [],
    messages: { fullStop: '注释不写句号：句末直接结束，句中用逗号或分号' },
  },
  create(context) {
    const source = context.sourceCode
    /**
     * 报告并修正一条注释
     *
     * @param range 注释在源码中的完整区间
     * @param loc 注释位置
     * @param build 由修正后的注释内容拼出完整注释
     * @param value 注释内容
     */
    function check(range, loc, build, value) {
      if (!value.includes('。'))
        return
      context.report({
        loc,
        messageId: 'fullStop',
        fix: fixer => fixer.replaceTextRange(range, build(stripFullStops(value))),
      })
    }
    return {
      Program() {
        for (const comment of source.getAllComments()) {
          check(comment.range, comment.loc, value => comment.type === 'Line'
            ? `//${value}`
            : `/*${value}*/`, comment.value)
        }
        for (const comment of source.ast.templateBody?.comments ?? [])
          check(comment.range, comment.loc, value => `<!--${value}-->`, comment.value)
      },
    }
  },
}

/** 组件分组外部只从分组入口导入，分组内部用相对路径；ui/ 与 ui-ext/ 按组件目录导入 */
const componentEntry = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      entry: '分组外只从分组入口 @/components/{{group}}、#/components/{{group}}、@panova/ui/components/{{group}} 或 @panova/framework/components/{{group}} 导入，不引用分组内的子目录或文件',
      internal: '分组内部互相引用写相对路径，不走 @/components、#/components、@panova/ui/components 或 @panova/framework/components 绝对路径',
      directory: '按组件目录导入（目录下带 index.ts），不直接引用 .vue 或内部文件',
    },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/')
    const srcIndex = file.lastIndexOf('/src/')
    if (srcIndex === -1)
      return {}

    // 当前包组件根目录的绝对路径，导入路径都换算到目标组件根目录后再判断
    const componentsRoot = `${file.slice(0, srcIndex)}/src/components`

    // 当前文件所属的组件分组；不在组件目录下时为 undefined
    const ownGroup = file.startsWith(`${componentsRoot}/`)
      ? file.slice(componentsRoot.length + 1).split('/')[0]
      : undefined

    /**
     * 把导入路径换算成目标组件根目录与相对路径，兼容 `@/components/`、`#/components/`、`@panova/ui/components/`、`@panova/framework/components/` 和相对路径
     *
     * @param value 导入路径
     * @returns 目标组件根目录、相对路径及是否为别名导入；不指向组件目录时返回 undefined
     */
    function findComponentTarget(value) {
      if (value.startsWith('@/components/') || value.startsWith('#/components/')) {
        const prefix = value.startsWith('#/components/')
          ? '#/components/'
          : '@/components/'
        return {
          targetRoot: componentsRoot,
          componentPath: value.slice(prefix.length),
          isAlias: true,
        }
      }
      if (value.startsWith(UI_COMPONENTS_PREFIX)) {
        return {
          targetRoot: UI_COMPONENTS_ROOT,
          componentPath: value.slice(UI_COMPONENTS_PREFIX.length),
          isAlias: true,
        }
      }
      if (value.startsWith(FRAMEWORK_COMPONENTS_PREFIX)) {
        return {
          targetRoot: FRAMEWORK_COMPONENTS_ROOT,
          componentPath: value.slice(FRAMEWORK_COMPONENTS_PREFIX.length),
          isAlias: true,
        }
      }
      if (!value.startsWith('.'))
        return undefined
      const absolutePath = path.posix.join(path.posix.dirname(file), value)
      if (!absolutePath.startsWith(`${componentsRoot}/`))
        return undefined
      return {
        targetRoot: componentsRoot,
        componentPath: absolutePath.slice(componentsRoot.length + 1),
        isAlias: false,
      }
    }

    /**
     * 检查一个导入路径
     *
     * @param node 报告位置
     * @param value 导入路径
     */
    function check(node, value) {
      if (typeof value !== 'string')
        return
      const target = findComponentTarget(value)
      if (target === undefined)
        return
      const [group, ...rest] = target.componentPath.split('/')
      if (group === 'ui-ext' && rest.length === 0) {
        context.report({ node, messageId: 'directory' })
        return
      }
      const inOwnGroup = target.targetRoot === componentsRoot && group === ownGroup
      // 分组内部的相对引用不限制；ui 由 shadcn-vue 生成，ui-ext 沿用它的按组件分目录方式，两者都按目录入口导入
      if (group === 'ui' || (inOwnGroup && !target.isAlias))
        return
      if (group === 'ui-ext') {
        if (!existsSync(path.join(target.targetRoot, target.componentPath, 'index.ts')))
          context.report({ node, messageId: 'directory' })
        return
      }
      if (inOwnGroup) {
        context.report({ node, messageId: 'internal' })
        return
      }
      if (rest.length > 0) {
        context.report({
          node,
          messageId: 'entry',
          data: { group },
        })
      }
    }
    return {
      ImportDeclaration(node) { check(node, node.source.value) },
      ExportNamedDeclaration(node) { check(node, node.source?.value) },
      ExportAllDeclaration(node) { check(node, node.source.value) },
      ImportExpression(node) {
        if (node.source.type === 'Literal')
          check(node, node.source.value)
      },
    }
  },
}

/** 组件分组根目录只放入口文件，.vue 一律放 components/ 目录；ui/ 与 ui-ext/ 按组件分目录 */
const componentLayout = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { root: '分组根目录不放组件，.vue 放到 components/ 目录，可按区域再分子目录' },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/')
    const group = file.match(/\/src\/components\/([^/]+)\/[^/]+\.vue$/)?.[1]
    if (!group || ['ui', 'ui-ext'].includes(group))
      return {}
    return {
      Program(node) { context.report({ node, messageId: 'root' }) },
    }
  },
}

/**
 * 判断 `as` 的目标是否为 `const`；`as const` 由 `no-restricted-syntax` 单独报告，这里不重复
 * @param node `as` 断言节点
 */
function isConstAssertion(node) {
  return node.typeAnnotation.type === 'TSTypeReference'
    && node.typeAnnotation.typeName.type === 'Identifier'
    && node.typeAnnotation.typeName.name === 'const'
}

/** 不用 `as` 或 `<T>` 断言类型，脚本和模板表达式都检查；确实无法收窄时用带原因的禁用注释放行 */
const noTypeAssertion = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      assertion: '不用类型断言，改用类型守卫、instanceof、显式类型或修正类型定义来收窄；泛型或 Vue 推断确实表达不了时，用 eslint-disable-next-line 并在 -- 后写明原因',
    },
  },
  create(context) {
    /**
     * 报告一处类型断言
     * @param node `as` 或 `<T>` 断言节点
     */
    function report(node) {
      if (node.type === 'TSAsExpression' && isConstAssertion(node))
        return
      context.report({ node, messageId: 'assertion' })
    }

    // 脚本里的断言
    const scriptVisitor = {
      TSAsExpression: report,
      TSTypeAssertion: report,
    }

    // `.vue` 模板表达式不在脚本 AST 里，要通过 vue-eslint-parser 单独注册模板访问器
    const defineTemplateBodyVisitor = context.sourceCode.parserServices?.defineTemplateBodyVisitor

    return defineTemplateBodyVisitor
      ? defineTemplateBodyVisitor(scriptVisitor, scriptVisitor)
      : scriptVisitor
  },
}

/** 语言包入口的 `t` 不随组件生命周期绑定，SFC 统一用 `useI18n()` 取翻译函数 */
const sfcUseI18n = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      globalT: 'SFC 中用 `const { t } = useI18n()` 取翻译函数；`@/locales` 与 `@panova/framework/locales` 的 `t` 只给 store、router、service、lib 等非组件文件',
    },
  },
  create(context) {
    if (!context.filename.endsWith('.vue'))
      return {}
    return {
      ImportDeclaration(node) {
        if (node.source.value !== '@/locales' && node.source.value !== '@panova/framework/locales')
          return
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && specifier.imported.name === 't')
            context.report({ node: specifier, messageId: 'globalT' })
        }
      },
    }
  },
}

/** 禁止在脚本或模板中使用 $t()，统一走 useI18n() 或显式导入的 t */
const noDollarT = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      dollarT: '禁止使用 $t()，SFC 请用 const { t } = useI18n()',
    },
  },
  create(context) {
    function checkCall(node) {
      if (node.callee?.type === 'Identifier' && node.callee.name === '$t')
        context.report({ node, messageId: 'dollarT' })
    }
    const scriptVisitor = { CallExpression: checkCall }
    const defineTemplateBodyVisitor = context.sourceCode.parserServices?.defineTemplateBodyVisitor
    return defineTemplateBodyVisitor
      ? defineTemplateBodyVisitor(scriptVisitor, scriptVisitor)
      : scriptVisitor
  },
}

/** 禁止行末注释，注释统一单独写在上一行 */
const noTrailingComment = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      trailing: '禁止行末注释，请将注释单独写在上一行',
    },
  },
  create(context) {
    const source = context.sourceCode
    return {
      Program() {
        for (const comment of source.getAllComments()) {
          if (/^\s*eslint-disable-line\b/.test(comment.value))
            continue
          if (comment.type === 'Block') {
            const next = source.getTokenAfter(comment, { includeComments: false })
            if (next && next.loc.start.line === comment.loc.end.line)
              continue
          }
          const prev = source.getTokenBefore(comment, { includeComments: false })
          if (prev && prev.loc.end.line === comment.loc.start.line)
            context.report({ loc: comment.loc, messageId: 'trailing' })
        }
      },
    }
  },
}

/** 页面入口 index.vue 与展示组件不直接调用业务 API；form/schema.ts 只扩展校验规则 */
const viewSeparation = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      noApiValueImport: '页面入口 index.vue 与 components/ 下组件不直接导入业务 API 函数（允许 import type），请移入 composables/',
      noSchemaApiImport: 'form/schema.ts 只追加响应式校验规则，不导入业务 API 或默认值函数',
    },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/')
    const isViewShell = /\/views\/.+\/(?:index\.vue|components\/.+\.vue)$/.test(file)
    const isFormSchema = /\/views\/.+\/form\/schema\.ts$/.test(file)
    if (!isViewShell && !isFormSchema)
      return {}
    function checkApiSource(node, sourcePath) {
      if (typeof sourcePath === 'string' && /(?:^|\/)service\/api(?:\/|$)/.test(sourcePath)) {
        context.report({
          node,
          messageId: isFormSchema ? 'noSchemaApiImport' : 'noApiValueImport',
        })
      }
    }
    return {
      ImportDeclaration(node) {
        if (isTypeOnly(node))
          return
        checkApiSource(node, node.source.value)
        if (isFormSchema) {
          const importsDefaultFactory = node.specifiers.some(specifier =>
            specifier.type === 'ImportSpecifier' && specifier.imported.name.startsWith('createDefault'),
          )
          if (importsDefaultFactory) {
            context.report({ node, messageId: 'noSchemaApiImport' })
          }
        }
      },
      ExportNamedDeclaration(node) {
        if (node.source && !isTypeOnly(node))
          checkApiSource(node, node.source.value)
      },
      ExportAllDeclaration(node) {
        if (!isTypeOnly(node))
          checkApiSource(node, node.source.value)
      },
      ImportExpression(node) {
        if (node.source.type === 'Literal')
          checkApiSource(node, node.source.value)
        else if (node.source.type === 'TemplateLiteral' && node.source.expressions.length === 0)
          checkApiSource(node, node.source.quasis[0]?.value.cooked)
      },
    }
  },
}

/** 检查运行期底层能力封装、路由、存储、插件装配与状态原语的统一入口边界 */
const runtimeBoundaries = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      hostPlugin: '宿主代码不直接导入 @panova/plugin-*，请通过 apps/admin/plugins.generated.ts 装配',
      useRouter: '路由跳转统一使用 useNavigation()，不直接调用 useRouter()',
      useTable: '列表统一使用 useTablePage / useServerDataTable / useDataTable，不直接调用 useTable() / useVueTable()',
      useTheme: 'useTheme() 只允许在 apps/admin/src/App.vue 中调用，其余位置使用 useThemeMode / useIsDark',
      wrappedLib: '底层库 {{lib}} 已由 @panova/ui 或 @panova/framework 封装导出，业务代码不直接导入',
      generatedEnums: '不直接导入 enums/generated/*，请从 @panova/framework/enums 或插件 enums/ 入口导入',
      rawStorage: '浏览器存储统一经 @panova/framework/lib/storage 访问，不直接使用 {{name}}',
      rawEnv: '环境变量统一经 @panova/framework/config/env 读取，不直接访问 import.meta.env.VITE_*',
      objectStore: 'Pinia store 统一使用 setup 函数写法，不使用对象配置写法',
      rawBooleanRef: '视图中的布尔状态统一使用 useBoolean()，不写裸 ref(false) / ref(true)',
      unsafeUrlParse: '视图 URL 校验须显式检查 http:// 或 https:// 前缀（避免 new URL(\'https:example.com\') 规范化绕过）',
      unsafeFileText: '视图内读取本地文件 .text() / FileReader 须放在 try/catch 中并配合 useRaceGuard() 防过期结果',
    },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/')
    const inHostSource = /\/apps\/admin\/src\//.test(file)
    const inAppOrPlugin = /\/(?:apps|plugins)\/[^/]+\/src\//.test(file)
    const inView = /\/views\//.test(file)
    const inStrictUrlCheckFile = /\/views\/.+\/(?:form\/.+|shared(?:\.ts|\/.+\.ts))$/.test(file)
    const inGuardedFileRead = inView
    const unsafeFileReadNodes = []
    let hasRaceGuardCall = false
    const allowRouter = file.endsWith('/composables/useNavigation.ts') || /\/packages\/framework\/src\/router\//.test(file)
    const allowTable = /\/packages\/framework\/src\/components\/data-table\//.test(file)
    const allowTheme = file.endsWith('/apps/admin/src/App.vue')
      || file.endsWith('/packages/framework/src/composables/useTheme.ts')
      || file.endsWith('/packages/framework/src/composables/index.ts')
    const allowEnumsGenerated = /\/enums\//.test(file)
    const allowRawStorage = file.endsWith('/packages/framework/src/lib/storage.ts')
      || file.endsWith('/packages/framework/src/lib/auth-session-storage.ts')
      || file.endsWith('/packages/framework/src/stores/multi-tab-scope.ts')
    const allowRawEnv = file.endsWith('/packages/framework/src/config/env.ts')

    /**
     * 检查节点是否在当前函数体内的 try 块中
     * @param node AST 节点
     */
    function hasEnclosingTry(node) {
      const ancestors = context.sourceCode.getAncestors(node).toReversed()
      let child = node

      for (const ancestor of ancestors) {
        if (ancestor.type === 'TryStatement')
          return Boolean(ancestor.handler) && child === ancestor.block
        if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(ancestor.type))
          return false
        child = ancestor
      }
      return false
    }

    /**
     * 取所在函数或模块源码，核对是否显式校验 http(s):// 前缀
     * @param node AST 节点
     */
    function hasExplicitHttpPrefixCheck(node) {
      const firstArg = node.arguments[0]

      if (firstArg?.type === 'TemplateLiteral' && /^https?:\/\//i.test(firstArg.quasis[0]?.value?.raw ?? ''))
        return true

      const ancestors = context.sourceCode.getAncestors(node).toReversed()
      const fnAncestor = ancestors.find(ancestor => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(ancestor.type))
      const text = fnAncestor
        ? context.sourceCode.getText(fnAncestor)
        : context.sourceCode.text

      return /\^?https\?:\\\/\\\/|startsWith\(\s*['"]https?:\/\/['"]\s*\)/.test(text)
    }

    return {
      ImportDeclaration(node) {
        // 1. 校验宿主插件装配位置及统一路由、表格与主题封装入口
        const sourcePath = node.source.value
        if (typeof sourcePath !== 'string')
          return
        if (inHostSource && /^@panova\/plugin-[^/]+/.test(sourcePath))
          context.report({ node, messageId: 'hostPlugin' })
        if (!allowRouter && sourcePath === 'vue-router') {
          for (const spec of node.specifiers) {
            if (spec.type === 'ImportSpecifier' && spec.imported.name === 'useRouter')
              context.report({ node: spec, messageId: 'useRouter' })
          }
        }
        if (!allowTable && sourcePath === '@tanstack/vue-table') {
          for (const spec of node.specifiers) {
            if (spec.type === 'ImportSpecifier' && (spec.imported.name === 'useTable' || spec.imported.name === 'useVueTable'))
              context.report({ node: spec, messageId: 'useTable' })
          }
        }
        if (!allowTheme && (sourcePath === '@panova/framework/composables/useTheme' || sourcePath === '@panova/framework/composables')) {
          for (const spec of node.specifiers) {
            if (spec.type === 'ImportSpecifier' && spec.imported.name === 'useTheme')
              context.report({ node: spec, messageId: 'useTheme' })
          }
        }

        // 2. 限制应用和插件直接引入已被上层封装的第三方基础库
        if (inAppOrPlugin && !isTypeOnly(node) && ['axios', 'vue-sonner', 'vue-draggable-plus'].includes(sourcePath)) {
          context.report({
            node,
            messageId: 'wrappedLib',
            data: { lib: sourcePath },
          })
        }

        // 3. 禁止业务代码跳过统一枚举入口直接引用生成目录
        if (!allowEnumsGenerated && /(?:^|\/)enums\/generated(?:\/|$)/.test(sourcePath))
          context.report({ node, messageId: 'generatedEnums' })
      },
      Identifier(node) {
        if (allowRawStorage)
          return
        if (node.name !== 'localStorage' && node.name !== 'sessionStorage')
          return
        const parent = node.parent
        if (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed)
          return
        if (parent?.type === 'Property' && parent.key === node && !parent.computed)
          return
        if (parent?.type === 'VariableDeclarator' && parent.id === node)
          return
        const scope = context.sourceCode.getScope(node)
        let cur = scope
        while (cur) {
          if (cur.set?.has(node.name))
            return
          cur = cur.upper
        }
        context.report({
          node,
          messageId: 'rawStorage',
          data: { name: node.name },
        })
      },
      MemberExpression(node) {
        if (!allowRawEnv
          && node.object.type === 'MemberExpression'
          && node.object.object.type === 'MetaProperty'
          && node.object.property.type === 'Identifier'
          && node.object.property.name === 'env'
          && node.property.type === 'Identifier'
          && node.property.name.startsWith('VITE_')) {
          context.report({ node, messageId: 'rawEnv' })
        }
      },
      NewExpression(node) {
        if (inStrictUrlCheckFile
          && node.callee.type === 'Identifier'
          && node.callee.name === 'URL'
          && node.arguments.length === 1
          && !hasExplicitHttpPrefixCheck(node)) {
          context.report({ node, messageId: 'unsafeUrlParse' })
        }
        if (inGuardedFileRead
          && ((node.callee.type === 'Identifier' && node.callee.name === 'FileReader')
            || (node.callee.type === 'MemberExpression' && !node.callee.computed && node.callee.property.type === 'Identifier' && node.callee.property.name === 'FileReader'))) {
          unsafeFileReadNodes.push(node)
        }
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'useRaceGuard')
          hasRaceGuardCall = true
        if (node.callee.type === 'Identifier' && node.callee.name === 'defineStore' && node.arguments[1]?.type === 'ObjectExpression')
          context.report({ node: node.arguments[1], messageId: 'objectStore' })
        if (inView
          && node.callee.type === 'Identifier'
          && node.callee.name === 'ref'
          && node.arguments[0]?.type === 'Literal'
          && typeof node.arguments[0].value === 'boolean') {
          context.report({ node, messageId: 'rawBooleanRef' })
        }
        if (inStrictUrlCheckFile
          && node.callee.type === 'MemberExpression'
          && !node.callee.computed
          && node.callee.object.type === 'Identifier'
          && node.callee.object.name === 'URL'
          && node.callee.property.type === 'Identifier'
          && node.callee.property.name === 'canParse'
          && !hasExplicitHttpPrefixCheck(node)) {
          context.report({ node, messageId: 'unsafeUrlParse' })
        }
        if (inGuardedFileRead
          && node.callee.type === 'MemberExpression'
          && !node.callee.computed
          && node.callee.property.type === 'Identifier'
          && node.callee.property.name === 'text'
          && node.arguments.length === 0) {
          unsafeFileReadNodes.push(node)
        }
      },
      'Program:exit': function () {
        for (const node of unsafeFileReadNodes) {
          if (!hasEnclosingTry(node) || !hasRaceGuardCall) {
            context.report({ node, messageId: 'unsafeFileText' })
          }
        }
      },
    }
  },
}

export default {
  rules: {
    'comment-punctuation': commentPunctuation,
    'component-entry': componentEntry,
    'component-layout': componentLayout,
    'declaration-docs': declarationDocs,
    'module-boundary': moduleBoundary,
    'no-dollar-t': noDollarT,
    'no-trailing-comment': noTrailingComment,
    'no-type-assertion': noTypeAssertion,
    'runtime-boundaries': runtimeBoundaries,
    'sfc-use-i18n': sfcUseI18n,
    'view-separation': viewSeparation,
  },
}
