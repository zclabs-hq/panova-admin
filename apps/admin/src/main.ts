import i18n, { INITIAL_LOCALE, loadLocaleMessages } from '@panova/framework/locales'
import router, { setupAppRouter } from '@panova/framework/router'
import { queryClient } from '@panova/framework/service/query-client'
import { registerErrorToastFallback } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { installPlugins } from '@panova/kit'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from '@/App.vue'
import { loadInstalledPlugins } from '@/plugins'
import { createRouterHost } from '@/router-host'
import { systemDashboardWidgets } from '@/system/dashboard'
import '@workspace/tailwind.css'

/** 应用根实例，在挂载前统一注册状态、插件、路由与全局能力 */
const app = createApp(App)

app.use(createPinia())
app.use(i18n)
app.use(VueQueryPlugin, { queryClient })

/** 安装前端插件和语言包，后台入口随登录上下文登记 */
async function startApp(): Promise<void> {
  // 1. 注册内置系统槽位与插件，再加载用户选择的语言
  installPlugins(app, await loadInstalledPlugins(), {
    hasPermission: permission => useAuthStore().hasPerm(permission),
    slots: systemDashboardWidgets,
  })
  try {
    await loadLocaleMessages(INITIAL_LOCALE)
  }
  catch (error) {
    console.warn('[i18n] 初始语言包暂时不可用', error)
  }

  // 2. 注册宿主路由和请求错误提示，然后挂载应用
  setupAppRouter(createRouterHost())
  app.use(router)
  registerErrorToastFallback(app)
  app.mount('#app')
}

void startApp()
