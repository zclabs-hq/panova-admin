<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MenuPage, useMenuPage } from '@/views/(shared)/system/menu'
import MenuOverrideSheet from './components/MenuOverrideSheet.vue'
import { useMenuOverride } from './composables/useMenuOverride'

// 菜单管理页
defineOptions({ name: 'SystemMenu' })

/** 菜单显示覆写的编辑入口 */
const override = useMenuOverride()

/** 菜单树与覆写能力组成的页面状态 */
const ctx = useMenuPage({
  domain: { tabs: false, preflight: false },
  inline: { buttons: true },
  capabilities: { canManageButtons: false },
  override,
})

override.bindReload(ctx.roots.refresh)
</script>

<template>
  <MenuPage
    :ctx="ctx"
    :tree-table-key="TABLE_KEY.WORKSPACE_MENU_TREE"
    :button-table-key="TABLE_KEY.WORKSPACE_MENU_BUTTONS"
  >
    <template #extra-sheets>
      <MenuOverrideSheet :form="override.form" />
    </template>
  </MenuPage>
</template>
