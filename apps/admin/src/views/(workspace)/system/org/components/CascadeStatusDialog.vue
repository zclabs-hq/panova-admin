<script setup lang="ts">
import type { CascadeStatusConfirm } from '../composables/useCascadeStatus'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useI18n } from 'vue-i18n'

// 停用或启用组织、部门时询问下级怎么处理：停用只能确认全部停用，启用可以只启用当前节点
defineOptions({ name: 'CascadeStatusDialog' })

const props = defineProps<Props>()

interface Props {
  /** 弹窗开关、提醒文案和两种提交方式 */
  ctx: CascadeStatusConfirm
}

const { t } = useI18n()

/** 弹窗用于启用还是停用 */
const { enabling } = props.ctx
</script>

<template>
  <ConfirmDialog
    :ctx="props.ctx"
    :title="enabling ? t('page.system.org.cascadeEnableTitle') : t('page.system.org.cascadeDisableTitle')"
    :ok-text="enabling ? t('page.system.org.cascadeEnableOk') : t('page.system.org.cascadeDisableOk')"
    :secondary-text="enabling ? t('page.system.org.cascadeEnableSelfOnly') : ''"
    :destructive="!enabling"
  />
</template>
