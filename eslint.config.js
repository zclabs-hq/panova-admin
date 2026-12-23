import antfu from '@antfu/eslint-config'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'
import oxlint from 'eslint-plugin-oxlint'
import sourceDocs from './scripts/eslint-rules/source-docs.mjs'

const WORKSPACE_PACKAGES = ['apps', 'packages', 'plugins']

function packageSourceGlobs(subpath) {
  return WORKSPACE_PACKAGES.map(root => `${root}/*/src/${subpath}`)
}

const nullishFallbackRestrictions = [
  {
    selector: 'LogicalExpression[operator="||"][right.type="Literal"][right.value=null]',
    message: '禁止 `|| null`，使用 `?? null` 或显式判断（参见 AGENTS.md 的空值约定）',
  },
  {
    selector: 'LogicalExpression[operator="||"][right.type="Identifier"][right.name="undefined"]',
    message: '禁止 `|| undefined`，使用 `?? undefined` 或显式判断（参见 AGENTS.md 的空值约定）',
  },
]

// 全站禁用的语法；按目录追加限制的配置块会覆盖整条规则，所以每处都要带上这组
const baseSyntaxRestrictions = [
  ...nullishFallbackRestrictions,
  {
    selector: 'TSAsExpression > TSTypeReference.typeAnnotation[typeName.name="const"]',
    message: '禁止 `as const`，用显式类型或 `satisfies` 表达',
  },
]

function createRestrictedSyntaxRule(pathPattern, message) {
  return [
    'error',
    ...baseSyntaxRestrictions,
    {
      selector: [
        `ImportExpression > Literal[value=/${pathPattern}/]`,
        `ImportExpression > TemplateLiteral > TemplateElement[value.raw=/${pathPattern}/]`,
      ].join(', '),
      message,
    },
  ]
}

export default antfu(
  {
    vue: true,
    typescript: true,
    formatters: false,
    stylistic: {
      quotes: 'single',
      semi: false,
    },
    ignores: [
      '**/*.md',
      'docs/**',
      'README.md',
      'scripts/rbac-replay/**',
      'plugins/*/mock/rbac-replay.mjs',
      'apps/*/public/**',
    ],
    rules: {
      'no-console': 'warn',
      'style/operator-linebreak': 'off',
      // `||` 会把 '' / 0 / false 都当缺失值，空值回退用 `??`；`as const` 让类型跟着字面量走，改用显式类型
      'no-restricted-syntax': ['error', ...baseSyntaxRestrictions],
    },
  },
  {
    files: ['**/*.vue'],
    rules: {
      'vue/block-order': [
        'error',
        {
          order: ['script', 'template', 'style'],
        },
      ],
    },
  },
  // 检查 Tailwind 类名顺序，配置入口为 `globals.css`
  {
    plugins: {
      'better-tailwindcss': betterTailwindcss,
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'packages/ui/src/styles/globals.css',
      },
    },
    rules: {
      'better-tailwindcss/enforce-consistent-class-order': 'warn',
      'better-tailwindcss/no-duplicate-classes': 'warn',
      'better-tailwindcss/no-unregistered-classes': 'off',
      'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
    },
  },
  // `packages/ui/src/components/ui` 由 `shadcn-vue CLI` 生成且不手动修改，不检查其中的 Tailwind 类名和 `as const`
  {
    files: packageSourceGlobs('components/ui/**'),
    rules: {
      'better-tailwindcss/enforce-consistent-class-order': 'off',
      'better-tailwindcss/no-duplicate-classes': 'off',
      'no-restricted-syntax': ['error', ...nullishFallbackRestrictions],
    },
  },
  // 平台和工作区只通过 `(shared)` 复用页面，不允许彼此建立依赖
  {
    files: packageSourceGlobs('views/(platform)/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)\\(workspace\\)(?:/|$)',
              message: '平台页面不能依赖工作区页面；共用实现请放到 src/views/(shared)',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)\\(workspace\\)(?:\\/|$)',
        '平台页面不能动态加载工作区页面；共用实现请放到 src/views/(shared)',
      ),
    },
  },
  {
    files: packageSourceGlobs('views/(workspace)/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)\\(platform\\)(?:/|$)',
              message: '工作区页面不能依赖平台页面；共用实现请放到 src/views/(shared)',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)\\(platform\\)(?:\\/|$)',
        '工作区页面不能动态加载平台页面；共用实现请放到 src/views/(shared)',
      ),
    },
  },
  // `(shared)` 只承接两端共同能力，不能反向读取任一入口的身份或业务实现
  {
    files: packageSourceGlobs('views/(shared)/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)\\((?:platform|workspace)\\)(?:/|$)',
              message: '共享页面不能反向依赖平台或工作区；差异能力应由入口通过参数注入',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)\\((?:platform|workspace)\\)(?:\\/|$)',
        '共享页面不能动态加载平台或工作区页面；差异能力应由入口通过参数注入',
      ),
    },
  },
  // 两套路由布局只能组合公共 shell，不能彼此复用实现
  {
    files: packageSourceGlobs('layouts/platform/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)layouts/workspace(?:/|$)|^(?:\\.\\./)+workspace(?:/|$)',
              message: '平台布局不能依赖工作区布局；共用框架实现请放到 src/components/shell',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)layouts\\/workspace(?:\\/|$)|^(?:\\.\\.\\/)+workspace(?:\\/|$)',
        '平台布局不能动态加载工作区布局；共用框架实现请放到 src/components/shell',
      ),
    },
  },
  {
    files: packageSourceGlobs('layouts/workspace/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)layouts/platform(?:/|$)|^(?:\\.\\./)+platform(?:/|$)',
              message: '工作区布局不能依赖平台布局；共用框架实现请放到 src/components/shell',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)layouts\\/platform(?:\\/|$)|^(?:\\.\\.\\/)+platform(?:\\/|$)',
        '工作区布局不能动态加载平台布局；共用框架实现请放到 src/components/shell',
      ),
    },
  },
  // 公共 shell 是两套 layout 的下游依赖，不能反向读取任一路由布局
  {
    files: packageSourceGlobs('components/shell/**'),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(?:^|/)layouts(?:/|$)',
              message: '公共 shell 不能依赖 src/layouts；入口差异应由 layout 通过 props、slots 或能力参数注入',
            },
          ],
        },
      ],
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '(?:^|\\/)layouts(?:\\/|$)',
        '公共 shell 不能动态加载 src/layouts；入口差异应由 layout 通过 props、slots 或能力参数注入',
      ),
    },
  },
  // packages/* 分层边界：utils / kit 最底层，ui 可依赖 utils，file-viewer / rich-text 可依赖 utils / ui，framework 可依赖 utils / ui / kit / file-viewer，均禁止引用宿主或插件
  {
    files: ['packages/kit/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:utils|ui|file-viewer|rich-text|framework|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/(?:utils|ui|file-viewer|rich-text|framework)(?:/|$)',
              message: 'packages/kit 仅允许依赖 vue 与自身源码，严禁引用其他 @panova/* 包、apps/* 或 plugins/*',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/kit/src/**'],
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:utils|ui|file-viewer|rich-text|framework|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/(?:utils|ui|file-viewer|rich-text|framework)(?:\\/|$)',
        'packages/kit 仅允许依赖 vue 与自身源码，严禁动态加载其他 @panova/* 包、apps/* 或 plugins/*',
      ),
    },
  },
  {
    files: ['packages/utils/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:kit|ui|file-viewer|rich-text|framework|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/(?:kit|ui|file-viewer|rich-text|framework)(?:/|$)',
              message: 'packages/utils 严禁依赖 @panova/{kit,ui,file-viewer,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或上层 packages/* 路径',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/utils/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:kit|ui|file-viewer|rich-text|framework|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/(?:kit|ui|file-viewer|rich-text|framework)(?:\\/|$)',
        'packages/utils 严禁动态加载 @panova/{kit,ui,file-viewer,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或上层 packages/* 路径',
      ),
    },
  },
  {
    files: ['packages/ui/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:kit|file-viewer|rich-text|framework|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/(?:kit|file-viewer|rich-text|framework)(?:/|$)',
              message: 'packages/ui 严禁依赖 @panova/{kit,file-viewer,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{kit,file-viewer,rich-text,framework} 路径',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/ui/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:kit|file-viewer|rich-text|framework|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/(?:kit|file-viewer|rich-text|framework)(?:\\/|$)',
        'packages/ui 严禁动态加载 @panova/{kit,file-viewer,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{kit,file-viewer,rich-text,framework} 路径',
      ),
    },
  },
  {
    files: ['packages/file-viewer/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:utils|kit|rich-text|framework|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/(?:utils|kit|rich-text|framework)(?:/|$)',
              message: 'packages/file-viewer 严禁依赖 @panova/{utils,kit,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{utils,kit,rich-text,framework} 路径',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/file-viewer/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:utils|kit|rich-text|framework|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/(?:utils|kit|rich-text|framework)(?:\\/|$)',
        'packages/file-viewer 严禁动态加载 @panova/{utils,kit,rich-text,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{utils,kit,rich-text,framework} 路径',
      ),
    },
  },
  {
    files: ['packages/rich-text/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:kit|file-viewer|framework|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/(?:kit|file-viewer|framework)(?:/|$)',
              message: 'packages/rich-text 严禁依赖 @panova/{kit,file-viewer,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{kit,file-viewer,framework} 路径',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/rich-text/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:kit|file-viewer|framework|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/(?:kit|file-viewer|framework)(?:\\/|$)',
        'packages/rich-text 严禁动态加载 @panova/{kit,file-viewer,framework,admin,plugin-*}、apps/*、plugins/* 或 packages/{kit,file-viewer,framework} 路径',
      ),
    },
  },
  {
    files: ['packages/framework/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/(?:rich-text|admin|plugin-[^/]+)(?:/|$)|(?:^|/)(?:apps|plugins)/[^/]+(?:/|$)|(?:^|/)packages/rich-text(?:/|$)',
              message: 'packages/framework 底座严禁依赖 @panova/{rich-text,admin,plugin-*}、apps/*、plugins/* 或 packages/rich-text 路径',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/framework/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/(?:rich-text|admin|plugin-[^\\/]+)(?:\\/|$)|(?:^|\\/)(?:apps|plugins)\\/[^\\/]+(?:\\/|$)|(?:^|\\/)packages\\/rich-text(?:\\/|$)',
        'packages/framework 底座严禁动态加载 @panova/{rich-text,admin,plugin-*}、apps/*、plugins/* 或 packages/rich-text 路径',
      ),
    },
  },
  // 插件包只允许依赖 @panova/{utils,ui,kit,file-viewer,rich-text,framework} 与自身源码，禁止跨插件或反向依赖宿主
  {
    files: ['plugins/*/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@panova/admin(?:/|$)|(?:^|/)apps/[^/]+(?:/|$)|^@panova/plugin-[^/]+(?:/|$)',
              message: '插件包只能依赖 @panova/{utils,ui,kit,file-viewer,rich-text,framework} 与自身内部模块，严禁依赖宿主应用或其他插件包',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['plugins/*/src/**'],
    ignores: packageSourceGlobs('components/ui/**'),
    rules: {
      'no-restricted-syntax': createRestrictedSyntaxRule(
        '^@panova\\/admin(?:\\/|$)|(?:^|\\/)apps\\/[^\\/]+(?:\\/|$)|^@panova\\/plugin-[^\\/]+(?:\\/|$)',
        '插件包只能动态加载自身或 @panova/{utils,ui,kit,file-viewer,rich-text,framework}，严禁依赖宿主应用或其他插件包',
      ),
    },
  },
  // 自维护源码的文档与声明间距，生成组件和声明文件分别保留精确边界
  {
    files: [
      ...packageSourceGlobs('**/*.ts'),
      ...packageSourceGlobs('**/*.vue'),
    ],
    ignores: [
      ...packageSourceGlobs('components/ui/**'),
      ...packageSourceGlobs('**/*.d.ts'),
    ],
    plugins: { 'panova-source': sourceDocs },
    rules: {
      'panova-source/declaration-docs': 'error',
      'panova-source/module-boundary': 'error',
      // 禁用注释必须在 `--` 后写明原因
      'panova-source/no-type-assertion': 'error',
      'panova-source/sfc-use-i18n': 'error',
      'panova-source/no-dollar-t': 'error',
      'panova-source/no-trailing-comment': 'error',
      'panova-source/view-separation': 'error',
      'panova-source/runtime-boundaries': 'error',
      'eslint-comments/require-description': 'error',
      'jsdoc/require-jsdoc': [
        'error',
        {
          require: { FunctionDeclaration: true, MethodDefinition: true },
          contexts: [
            'VariableDeclarator > ArrowFunctionExpression',
            'VariableDeclarator > FunctionExpression',
            'Property[method=true]',
          ],
          exemptEmptyConstructors: true,
        },
      ],
      'jsdoc/require-description': 'error',
      'jsdoc/require-param': 'error',
      'jsdoc/require-param-description': 'error',
      'jsdoc/check-param-names': 'error',
      'jsdoc/require-param-type': 'off',
      'jsdoc/require-returns-type': 'off',
      'style/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'const' },
        { blankLine: 'always', prev: 'const', next: '*' },
      ],
    },
  },
  // 插件独有运行依赖随插件提供，插件检查另行校验版本写法（catalog:、workspace:* 或 x.y.z）
  {
    files: ['plugins/*/package.json'],
    rules: {
      'pnpm/json-enforce-catalog': [
        'error',
        {
          fields: ['devDependencies'],
        },
      ],
    },
  },
  // 注释不写句号；组件分组外部只经目录入口引用组件，组件文件放在分组的 components/ 下
  {
    files: [
      ...packageSourceGlobs('**/*.ts'),
      ...packageSourceGlobs('**/*.vue'),
      'scripts/**/*.mjs',
      'scripts/**/*.ts',
      'apps/*/vite.config.ts',
      'packages/*/vite.config.ts',
      'plugins/*/vite.config.ts',
      '*.ts',
      '*.js',
    ],
    ignores: packageSourceGlobs('components/ui/**'),
    plugins: { 'panova-source': sourceDocs },
    rules: {
      'panova-source/comment-punctuation': 'error',
      'panova-source/component-entry': 'error',
      'panova-source/component-layout': 'error',
    },
  },
  // `oxlint` 已经检查过的规则在 ESLint 中自动关闭，避免重复检查
  // 必须放在最后，才能正确覆盖前面启用的规则
  ...oxlint.configs['flat/recommended'],
  // 显式开启不允许 any，覆盖 @antfu/eslint-config 默认关闭项
  {
    files: [
      ...packageSourceGlobs('**/*.ts'),
      ...packageSourceGlobs('**/*.vue'),
    ],
    ignores: [
      ...packageSourceGlobs('components/ui/**'),
      ...packageSourceGlobs('**/*.d.ts'),
    ],
    rules: {
      'ts/no-explicit-any': 'error',
    },
  },
)
