<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MenuPage, useMenuPage } from '@/views/(shared)/system/menu'

// 平台入口开放按钮维护和可用范围配置，列布局与工作区分开保存
defineOptions({ name: 'PlatformSystemMenu' })

/** 平台菜单页面的列表和编辑流程 */
const ctx = useMenuPage({
  domain: { tabs: true, preflight: true },
  inline: { buttons: true },
  capabilities: { canManageButtons: true },
})
</script>

<template>
  <MenuPage
    :ctx="ctx"
    :tree-table-key="TABLE_KEY.PLATFORM_MENU_TREE"
    :button-table-key="TABLE_KEY.PLATFORM_MENU_BUTTONS"
    show-domain-controls
  />
</template>
