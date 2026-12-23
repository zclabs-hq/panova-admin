<script setup lang="ts">
import type { UseDictPageReturn } from '../composables/useDictPage'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import DictItemOperateSheet from './DictItemOperateSheet.vue'
import DictOperateSheet from './DictOperateSheet.vue'
import DictTable from './DictTable.vue'

// 字典页面主体由两个路由入口共用，入口负责提供表格身份和操作能力
defineOptions({ name: 'DictPage' })

const props = defineProps<Props>()

interface Props {
  /** 字典目录、展开行内的字典项及操作状态 */
  ctx: UseDictPageReturn
}

const { t } = useI18n()
</script>

<template>
  <PageMain>
    <DictTable :ctx="props.ctx" />

    <DictOperateSheet
      :form="props.ctx.dict.form"
      :can-manage-builtin="props.ctx.canManageBuiltin.value"
    />
    <ConfirmDialog :ctx="props.ctx.dict.remove.dialog" :title="t('common.delete')" />

    <DictItemOperateSheet
      :ctx="props.ctx.items"
      :can-manage-builtin="props.ctx.canManageBuiltin.value"
    />
    <ConfirmDialog :ctx="props.ctx.items.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
