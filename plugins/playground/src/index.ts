import type { OperationLogDefinition } from '@panova/framework/mechanisms/operation-log'
import type { RecordDefinition } from '@panova/framework/mechanisms/record'
import type { AuthMenuEntry } from '@panova/framework/service/api'
import type { PanovaPlugin, PluginModule } from '@panova/kit'
import type { Component } from 'vue'
import { appEnv } from '@panova/framework/config/env'
import { MENU_TYPE } from '@panova/framework/enums'
import { definePanovaPlugin } from '@panova/kit'
import { upperFirst } from 'es-toolkit'
import { playgroundDashboardWidgets } from './integrations/dashboard'
import './locales/schema'

/** 组件示例视图页面集合 */
const views = import.meta.glob<PluginModule<Component>>('./views/**/index.vue')

/** 组件示例记录页声明集合 */
const records = import.meta.glob<PluginModule<RecordDefinition>>('./views/**/record.ts')

/** 组件示例操作日志声明集合 */
const operationLogs = import.meta.glob<PluginModule<OperationLogDefinition<unknown>>>('./views/**/operation-log.ts')

/**
 * 组件示例下的演示页菜单；编号、路由名、地址和组件路径都由页面目录名推出
 *
 * @param page 演示页目录名，也是 `route.playground.*` 的文案键
 * @param icon lucide 图标名
 * @returns 演示页菜单项
 */
function playgroundPage(page: string, icon: string): AuthMenuEntry {
  return {
    id: `playground-${page}`,
    parentId: 'playground',
    name: `route.playground.${page}`,
    type: MENU_TYPE.MENU,
    i18nKey: `route.playground.${page}`,
    routeName: `Playground${upperFirst(page)}`,
    routePath: `/platform/playground/${page}`,
    component: `playground/${page}/index`,
    icon,
  }
}

/** 组件示例菜单，只在开发环境加入平台后台，生产构建不生成这些路由 */
const playgroundMenu: AuthMenuEntry[] = [
  {
    id: 'playground',
    parentId: '',
    name: 'route.playground.title',
    type: MENU_TYPE.DIRECTORY,
    i18nKey: 'route.playground.title',
    routeName: 'Playground',
    routePath: '/platform/playground',
    icon: 'FlaskConical',
    groupLabel: 'nav.group.dev',
    // 按基础规范、录入、数据展示、交互反馈、页面嵌入的顺序排列
    children: [
      playgroundPage('color', 'Palette'),
      playgroundPage('typography', 'Type'),
      playgroundPage('icon', 'Shapes'),
      playgroundPage('button', 'MousePointerClick'),
      playgroundPage('form', 'SquarePen'),
      playgroundPage('dict', 'BookA'),
      playgroundPage('transfer', 'ArrowLeftRight'),
      playgroundPage('table', 'Table'),
      playgroundPage('overlay', 'PanelRight'),
      playgroundPage('toast', 'Bell'),
      playgroundPage('feedback', 'MessageSquareDashed'),
      playgroundPage('permission', 'ShieldCheck'),
      {
        id: 'playground-iframe',
        parentId: 'playground',
        name: 'route.playground.iframe',
        type: MENU_TYPE.MENU,
        i18nKey: 'route.playground.iframe',
        routeName: 'PlaygroundIframe',
        routePath: '/platform/playground/iframe',
        icon: 'PanelTop',
        iframeUrl: 'https://www.shadcn-vue.com/',
      },
      {
        id: 'playground-external',
        parentId: 'playground',
        name: 'route.playground.external',
        type: MENU_TYPE.MENU,
        i18nKey: 'route.playground.external',
        routeName: 'PlaygroundExternal',
        icon: 'ExternalLink',
        linkUrl: 'https://www.shadcn-vue.com/',
      },
    ],
  },
]

/** 组件示例前端插件，仅在开发环境提供静态菜单、示例路由与首页示例卡片 */
export const playgroundPlugin: PanovaPlugin = definePanovaPlugin({
  id: 'playground',
  name: '组件示例',
  views,
  declarations: {
    record: records,
    operationLog: operationLogs,
  },
  locales: {
    'zh-CN': () => import('./locales/zh-CN'),
    'en-US': () => import('./locales/en-US'),
  },
  menus: appEnv.VITE_APP_ENV === 'development'
    ? [
        { namespace: 'platform', menus: playgroundMenu },
      ]
    : [],
  slots: appEnv.VITE_APP_ENV === 'development'
    ? playgroundDashboardWidgets
    : [],
})

export * from './constants/table-key'
