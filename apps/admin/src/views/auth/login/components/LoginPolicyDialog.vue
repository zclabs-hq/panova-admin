<script setup lang="ts">
import { FormDialog } from '@panova/framework/components/form'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 展示登录条款或隐私政策的只读弹层
defineOptions({ name: 'LoginPolicyDialog' })

const props = defineProps<{
  /** 弹层是否打开 */
  open: boolean
  /** 需要展示的条款或隐私政策类型 */
  type: PolicyType
}>()

const emits = defineEmits<{
  /** 弹层目标打开状态 */
  'update:open': [value: boolean]
}>()

type PolicyType = 'terms' | 'privacy'

interface PolicySection {
  title: string
  paragraphs: string[]
}

interface PolicyContent {
  title: string
  description: string
  effectiveDate: string
  sections: PolicySection[]
}

const { t } = useI18n()

/** 按当前协议类型和语言选择完整文案 */
const policyContent = computed<PolicyContent>(() => {
  if (props.type === 'terms') {
    return {
      title: t('auth.policy.terms.title'),
      description: t('auth.policy.terms.description'),
      effectiveDate: t('auth.policy.terms.effectiveDate'),
      sections: [
        {
          title: t('auth.policy.terms.scopeTitle'),
          paragraphs: [
            t('auth.policy.terms.scopeBody1'),
            t('auth.policy.terms.scopeBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.accountTitle'),
          paragraphs: [
            t('auth.policy.terms.accountBody1'),
            t('auth.policy.terms.accountBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.acceptableUseTitle'),
          paragraphs: [
            t('auth.policy.terms.acceptableUseBody1'),
            t('auth.policy.terms.acceptableUseBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.serviceTitle'),
          paragraphs: [
            t('auth.policy.terms.serviceBody1'),
            t('auth.policy.terms.serviceBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.auditTitle'),
          paragraphs: [
            t('auth.policy.terms.auditBody1'),
            t('auth.policy.terms.auditBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.changeTitle'),
          paragraphs: [
            t('auth.policy.terms.changeBody1'),
            t('auth.policy.terms.changeBody2'),
          ],
        },
        {
          title: t('auth.policy.terms.contactTitle'),
          paragraphs: [
            t('auth.policy.terms.contactBody'),
          ],
        },
      ],
    }
  }

  return {
    title: t('auth.policy.privacy.title'),
    description: t('auth.policy.privacy.description'),
    effectiveDate: t('auth.policy.privacy.effectiveDate'),
    sections: [
      {
        title: t('auth.policy.privacy.scopeTitle'),
        paragraphs: [
          t('auth.policy.privacy.scopeBody1'),
          t('auth.policy.privacy.scopeBody2'),
        ],
      },
      {
        title: t('auth.policy.privacy.roleTitle'),
        paragraphs: [
          t('auth.policy.privacy.roleBody1'),
          t('auth.policy.privacy.roleBody2'),
        ],
      },
      {
        title: t('auth.policy.privacy.collectTitle'),
        paragraphs: [
          t('auth.policy.privacy.collectBody1'),
          t('auth.policy.privacy.collectBody2'),
          t('auth.policy.privacy.collectBody3'),
          t('auth.policy.privacy.collectBody4'),
        ],
      },
      {
        title: t('auth.policy.privacy.purposeTitle'),
        paragraphs: [
          t('auth.policy.privacy.purposeBody'),
        ],
      },
      {
        title: t('auth.policy.privacy.sharingTitle'),
        paragraphs: [
          t('auth.policy.privacy.sharingBody1'),
          t('auth.policy.privacy.sharingBody2'),
        ],
      },
      {
        title: t('auth.policy.privacy.retentionTitle'),
        paragraphs: [
          t('auth.policy.privacy.retentionBody1'),
          t('auth.policy.privacy.retentionBody2'),
        ],
      },
      {
        title: t('auth.policy.privacy.securityTitle'),
        paragraphs: [
          t('auth.policy.privacy.securityBody'),
        ],
      },
      {
        title: t('auth.policy.privacy.updateTitle'),
        paragraphs: [
          t('auth.policy.privacy.updateBody1'),
          t('auth.policy.privacy.updateBody2'),
        ],
      },
    ],
  }
})

/**
 * 将弹层开关变化同步到父级受控状态
 * @param value 弹层新的打开状态
 */
function handleOpenChange(value: boolean) {
  emits('update:open', value)
}
</script>

<template>
  <FormDialog
    :open="props.open"
    :title="policyContent.title"
    :description="policyContent.description"
    width="lg"
    @update:open="handleOpenChange"
  >
    <div class="col gap-loose">
      <p class="text-caption-muted leading-5">
        {{ t('auth.policy.notice') }}
      </p>

      <section v-for="section in policyContent.sections" :key="section.title" class="col gap-tight">
        <h3 class="text-title">
          {{ section.title }}
        </h3>
        <p v-for="paragraph in section.paragraphs" :key="paragraph" class="text-description-muted leading-6">
          {{ paragraph }}
        </p>
      </section>
    </div>

    <template #footer>
      <p class="mr-auto text-caption-muted">
        {{ policyContent.effectiveDate }}
      </p>
      <Button type="button" variant="ghost" size="sm" @click="handleOpenChange(false)">
        {{ t('common.close') }}
      </Button>
    </template>
  </FormDialog>
</template>
