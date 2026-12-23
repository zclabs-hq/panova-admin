import type { PanovaPlugin, PluginModule } from '@panova/kit'
import type { Component } from 'vue'
import { definePanovaPlugin } from '@panova/kit'
import './locales/schema'

/** 任务调度视图页面集合 */
const views = import.meta.glob<PluginModule<Component>>('./views/**/index.vue')

/** 任务调度前端插件 */
export const jobPlugin: PanovaPlugin = definePanovaPlugin({
  id: 'job',
  name: '任务调度',
  backendPlugins: ['job-bridge'],
  views,
  locales: {
    'zh-CN': () => import('./locales/zh-CN'),
    'en-US': () => import('./locales/en-US'),
  },
})

export * from './constants/table-key'
export * from './enums'
export * from './service/api'
