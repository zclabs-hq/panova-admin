<script setup lang="ts">
import type { OperationHistoryResult } from '@panova/framework/service/api'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { operationSentenceOf } from '../shared/timeline'

// 一条操作的描述，操作人加粗，如“王敏 修改销售订单”；代入时操作人后用弱化文字标出被代入的成员
defineOptions({ name: 'OperationTitle' })

const props = defineProps<{
  /** 操作记录 */
  item: OperationHistoryResult
}>()

const { t } = useI18n()

/** 操作类型字典 */
const operationTypeDict = useDict(DICT_TYPE.OPERATION_TYPE)

/** 操作人、代入说明和动作 */
const sentence = computed(() => operationSentenceOf(props.item, t, operationTypeDict))
</script>

<template>
  <span class="min-w-0 truncate"><span class="font-semibold">{{ sentence.actor }}</span><span v-if="sentence.impersonation" class="text-muted-foreground">{{ sentence.impersonation }}</span> {{ sentence.action }}</span>
</template>
