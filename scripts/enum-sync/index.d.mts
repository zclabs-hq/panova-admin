import type { Plugin } from 'vite'

/** 开发服务器插件：启动时同步一次，之后每次刷新页面同步一次 */
export function enumSyncPlugin(): Plugin
