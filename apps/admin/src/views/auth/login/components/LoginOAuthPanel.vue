<script setup lang="ts">
import type { OAuthIdentityType } from '@panova/framework/service/api'
import type { UseLoginOAuthReturn } from '../composables/useLoginOAuth'
import { OAuthAuthorizationPanel } from '@panova/framework/components/oauth'
import { onBeforeUnmount, watch } from 'vue'

// 登录页授权面板，同意协议后获取参数，切换登录方式时清理授权状态
defineOptions({ name: 'LoginOAuthPanel' })

const props = defineProps<{
  /** 当前平台 */
  identityType: OAuthIdentityType
  /** 登录授权流程 */
  oauth: UseLoginOAuthReturn
  /** 已同意协议 */
  agreed: boolean
  /** 记住我选择 */
  rememberMe: boolean
  /** 正在提交登录 */
  loading?: boolean
}>()

watch((): [OAuthIdentityType, boolean] => [props.identityType, props.agreed], ([identityType, agreed]) => {
  if (agreed)
    props.oauth.ensure(identityType)
  else
    props.oauth.reset()
}, { immediate: true })

// 微信组件自行跳转，不经过 leave；参数刷新和勾选变化时都须更新待回调记录
watch([
  () => props.oauth.authorization.value,
  () => props.rememberMe,
], ([, rememberMe]) => {
  props.oauth.syncRememberMe(rememberMe)
}, { immediate: true, flush: 'sync' })

onBeforeUnmount(() => props.oauth.reset())
</script>

<template>
  <OAuthAuthorizationPanel
    :identity-type="props.identityType"
    :authorization="props.oauth.authorization.value"
    :agreed="props.agreed"
    :fetching="props.oauth.loading.value"
    :loading="props.loading"
    :expired="props.oauth.expired.value"
    :error-message="props.oauth.errorMessage.value"
    @reload="props.oauth.load(props.identityType)"
    @navigate="url => props.oauth.leave(url, props.rememberMe)"
    @auth-code="(code, state) => props.oauth.complete(code, state, props.rememberMe)"
  />
</template>
