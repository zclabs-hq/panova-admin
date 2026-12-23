<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { CodeRulePage, useCodeRulePage } from '@/views/(shared)/system/code-rule'

// 租户编码规则页，维护本租户的规则和计数
defineOptions({ name: 'SystemCodeRule' })

/** 本租户规则的列表、编辑和流水值流程 */
const ctx = useCodeRulePage({ tableKey: TABLE_KEY.WORKSPACE_CODE_RULE, tenantRule: true })
</script>

<template>
  <CodeRulePage :ctx="ctx" />
</template>
