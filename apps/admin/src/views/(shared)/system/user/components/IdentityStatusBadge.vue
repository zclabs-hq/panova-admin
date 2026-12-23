<script setup lang="ts">
import type { IdentityStatus } from '@panova/framework/enums'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'

// 登录方式验证状态徽标：已验证、未验证、未绑定，个人中心和用户管理共用
defineOptions({ name: 'IdentityStatusBadge' })

const props = defineProps<{
  /** 后端返回的验证状态 */
  status: IdentityStatus
}>()

/** 身份状态字典 */
const statusDict = useDict(DICT_TYPE.IDENTITY_STATUS)
</script>

<template>
  <span :class="cn(BADGE_BASE_CLASS, 'shrink-0 whitespace-nowrap', statusDict.colorClass(props.status))">
    {{ statusDict.label(props.status) }}
  </span>
</template>
