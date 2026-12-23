<script setup lang="ts">
import type { ContactIdentityType } from '@panova/framework/service/api'
import type { UseUserIdentitiesReturn } from '../composables/useUserIdentities'
import { IDENTITY_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdentityStatusBadge from './IdentityStatusBadge.vue'

// 用户表单里邮箱、手机号标签右侧的验证状态，已验证时提供解除绑定入口
defineOptions({ name: 'UserIdentityState' })

const props = defineProps<{
  /** 邮箱或手机号 */
  identityType: ContactIdentityType
  /** 编辑用户时的登录方式状态和解除流程 */
  identities: UseUserIdentitiesReturn
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 当前联系方式的状态，还没查到时不显示 */
const status = computed(() => props.identities.findStatus(props.identityType))
</script>

<template>
  <div v-if="status && status.status !== IDENTITY_STATUS.UNBOUND" class="row gap-tight">
    <IdentityStatusBadge :status="status.status" />
    <Button
      v-if="status.status === IDENTITY_STATUS.VERIFIED && authStore.hasPerm('sys:user:identity:unbind')"
      type="button"
      variant="link"
      size="sm"
      class="h-auto p-0 align-baseline text-xs font-normal"
      @click="props.identities.remove.handleOpenDialog(status)"
    >
      {{ t('page.system.user.identity.remove') }}
    </Button>
  </div>
</template>
