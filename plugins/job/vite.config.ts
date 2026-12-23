import vue from '@vitejs/plugin-vue'
import { createPluginViteConfig } from '../../scripts/plugin-build/create-plugin-vite-config.ts'

/** 外部运行时依赖清单，独立构建时交由宿主提供 */
const EXTERNAL_PACKAGES = [
  '@lucide/vue',
  '@panova/framework',
  '@panova/kit',
  '@panova/ui',
  '@panova/utils',
  '@tanstack/vue-form',
  '@unovis/ts',
  '@unovis/vue',
  'es-toolkit',
  'vue',
  'vue-i18n',
  'zod',
]

export default createPluginViteConfig(import.meta.url, EXTERNAL_PACKAGES, [
  vue(),
])
