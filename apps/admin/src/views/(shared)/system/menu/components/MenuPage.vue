<script setup lang="ts">
import type { UseMenuPageReturn } from '../composables/useMenuPage'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import MenuButtonOperateSheet from './MenuButtonOperateSheet.vue'
import MenuOperateSheet from './MenuOperateSheet.vue'
import MenuTreeTable from './MenuTreeTable.vue'

/** 平台和工作区菜单页共用的状态与显示选项 */
interface Props {
  /** 菜单根列表、子树和编辑流程 */
  ctx: UseMenuPageReturn
  /** 菜单树的表格状态键 */
  treeTableKey: string
  /** 按钮表格的状态键 */
  buttonTableKey: string
  /** 平台入口显示业务域控件 */
  showDomainControls?: boolean
}

/** 工作区可追加租户菜单覆写弹层 */
interface Slots {
  /** 当前页面之外的扩展弹层 */
  'extra-sheets'?: () => unknown
}

// 平台和工作区共用的全宽菜单树页面
defineOptions({ name: 'MenuPage' })

const props = withDefaults(defineProps<Props>(), {
  showDomainControls: false,
})

/** 工作区菜单覆写弹层的扩展位置 */
defineSlots<Slots>()

const { t } = useI18n()
</script>

<template>
  <PageMain>
    <MenuTreeTable
      :ctx="ctx"
      :table-key="props.treeTableKey"
      :button-table-key="props.buttonTableKey"
      :show-domains="props.showDomainControls"
    />

    <MenuOperateSheet :menu="ctx.operate.menu" :show-domain-controls="props.showDomainControls" />
    <MenuButtonOperateSheet :button="ctx.operate.button" :show-domain-controls="props.showDomainControls" />
    <slot name="extra-sheets" />

    <ConfirmDialog
      v-if="ctx.domain.preflight"
      :ctx="ctx.operate.menu.domainConfirm"
      :title="t('page.system.menu.domainNarrowConfirmTitle')"
      :destructive="false"
      :ok-text="t('common.continue')"
    />
    <ConfirmDialog :ctx="ctx.operate.remove.dialog" :title="t('common.delete')" />
    <ConfirmDialog
      :ctx="ctx.operate.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />
  </PageMain>
</template>
