<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseMessageTemplateTestReturn } from '../composables/useMessageTemplateTest'
import { Plus, Trash } from '@lucide/vue'
import { FormDialog, FormField, FormSection } from '@panova/framework/components/form'
import { MessageStatusBadge } from '@panova/framework/components/message'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNEL } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { isPresent } from '@panova/utils/value'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageChannelCheckboxes } from '../../scene'
import { TEMPLATE_TEST_RECEIVER_MAX } from '../composables/useMessageTemplateTest'

// 模板测试发送弹窗：从编辑抽屉打开，选择关联的场景、渠道和接收人，调整变量取值后，用已保存的模板直接发送一次邮件或短信，结果显示在弹窗底部
defineOptions({ name: 'MessageTemplateTestDialog' })

const props = defineProps<Props>()

interface Props {
  /** 测试发送状态 */
  test: UseMessageTemplateTestReturn
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 投递状态字典 */
const deliveryStatusDict = useDict(DICT_TYPE.MESSAGE_DELIVERY_STATUS)

/** 字段 id 前缀 */
const fieldId = useId()

/** 弹窗说明，带出模板名称 */
const description = computed(() => {
  const template = props.test.template.value

  return template
    ? t('page.system.messageTemplate.test.description', { name: template.name ?? '' })
    : ''
})

/** 外部地址的渠道选项 */
const externalOptions = computed<SelectOption[]>(() => props.test.addressChannels.value.map(value => ({
  value,
  label: channelDict.label(value),
})))

/**
 * 变量在模板中的写法
 *
 * @param name 变量名
 * @returns 带双花括号的占位符
 */
function placeholderOf(name: string) {
  return `{{${name}}}`
}

/**
 * 地址输入框的占位文字
 *
 * @param channel 地址渠道
 * @returns 短信为手机号，邮件为邮箱
 */
function addressPlaceholder(channel: MESSAGE_CHANNEL) {
  return channel === MESSAGE_CHANNEL.SMS
    ? t('page.system.messageTemplate.test.phone')
    : t('page.system.messageTemplate.test.email')
}

/**
 * 修改一行地址的渠道
 *
 * @param index 行号
 * @param value 选中的渠道
 */
function changeAddressChannel(index: number, value: unknown) {
  if (value === MESSAGE_CHANNEL.EMAIL || value === MESSAGE_CHANNEL.SMS) {
    props.test.updateAddress(index, { channel: value })
  }
}
</script>

<template>
  <FormDialog
    :open="props.test.open.value"
    :title="t('page.system.messageTemplate.test.title')"
    :description="description"
    width="lg"
    :loading="props.test.submitting.value"
    :ok-text="t('page.system.messageTemplate.test.submit')"
    :ok-disabled="props.test.submitting.value"
    @update:open="open => !open && props.test.handleCloseDialog()"
    @submit="props.test.handleSubmit()"
  >
    <div class="col gap-loose">
      <p class="rounded-md bg-muted/50 p-tight text-caption-muted">
        {{ t('page.system.messageTemplate.test.hint') }}
      </p>

      <FormSection :title="t('page.system.messageTemplate.test.section.delivery')">
        <FormField
          :id="`${fieldId}-scene`"
          v-slot="{ control }"
          :label="t('page.system.messageTemplate.test.scene')"
          :hint="t('page.system.messageTemplate.test.sceneHint')"
          required
        >
          <OptionSelect
            v-bind="control"
            :model-value="props.test.sceneCode.value"
            :options="props.test.sceneOptions.value"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageTemplate.test.scene') })"
            @update:model-value="(v) => props.test.setSceneCode(String(v ?? ''))"
          />
        </FormField>

        <FormField :id="`${fieldId}-channels`" :label="t('page.system.messageTemplate.test.channels')" required>
          <MessageChannelCheckboxes
            :model-value="props.test.channels.value"
            :channels="props.test.externalChannels.value"
            @update:model-value="props.test.setChannels"
          />
        </FormField>

        <p v-if="props.test.hasImChannel.value" class="text-caption-muted">
          {{ t('page.system.messageTemplate.test.imHint') }}
        </p>

        <FormField
          :id="`${fieldId}-users`"
          v-slot="{ control }"
          :label="t('page.system.messageTemplate.test.users')"
          :hint="t('page.system.messageTemplate.test.usersHint', { max: TEMPLATE_TEST_RECEIVER_MAX })"
        >
          <OptionSelect
            v-bind="control"
            multiple
            :model-value="props.test.userIds.value"
            :options="props.test.userOptions.value"
            clearable
            :loading="props.test.loading.value"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageTemplate.test.users') })"
            @update:model-value="(v) => props.test.setUserIds(v.map(String).slice(0, TEMPLATE_TEST_RECEIVER_MAX))"
          />
        </FormField>

        <div v-if="props.test.canExternal.value" class="col gap-tight">
          <div class="row-between gap-tight">
            <span class="text-sm font-medium">{{ t('page.system.messageTemplate.test.addresses') }}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              :disabled="props.test.addresses.value.length >= TEMPLATE_TEST_RECEIVER_MAX"
              @click="props.test.addAddress()"
            >
              <Plus class="size-4" aria-hidden="true" />
              {{ t('page.system.messageTemplate.test.addAddress') }}
            </Button>
          </div>
          <div
            v-for="(row, index) in props.test.addresses.value"
            :key="props.test.addressKey(row)"
            class="grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-tight"
          >
            <OptionSelect
              :model-value="row.channel"
              :options="externalOptions"
              search-mode="none"
              :aria-label="t('page.system.messageTemplate.test.addressChannel')"
              @update:model-value="(v) => changeAddressChannel(index, v)"
            />
            <TextInput
              :model-value="row.address"
              :maxlength="128"
              :aria-label="t('page.system.messageTemplate.test.addresses')"
              :placeholder="addressPlaceholder(row.channel)"
              @update:model-value="(v) => props.test.updateAddress(index, { address: String(v ?? '') })"
            />
            <ActionIconButton :label="t('common.delete')" :tight="false" variant="destructive" @click="props.test.removeAddress(index)">
              <Trash aria-hidden="true" />
            </ActionIconButton>
          </div>
        </div>
      </FormSection>

      <FormSection :title="t('page.system.messageTemplate.test.section.variables')">
        <p v-if="props.test.editableVariables.value.length === 0" class="text-description-muted">
          {{ props.test.loading.value ? t('common.loading') : t('page.system.messageTemplate.test.noVariables') }}
        </p>
        <FormField
          v-for="variable in props.test.editableVariables.value"
          :id="`${fieldId}-var-${variable.name}`"
          :key="variable.name"
          :label="variable.label || variable.name"
        >
          <template #after-label>
            <span class="min-w-0 flex-1 truncate font-mono text-caption-muted">{{ placeholderOf(variable.name) }}</span>
          </template>
          <template #default="{ control }">
            <TextInput
              v-bind="control"
              :model-value="props.test.variables.value[variable.name] ?? ''"
              :maxlength="variable.maxLength"
              :placeholder="variable.sample"
              @update:model-value="(v) => props.test.setVariable(variable.name, String(v ?? ''))"
            />
          </template>
        </FormField>
      </FormSection>

      <FormSection v-if="props.test.results.value.length > 0" :title="t('page.system.messageTemplate.test.section.results')">
        <ul class="col divide-y rounded-md border text-sm">
          <li v-for="item in props.test.results.value" :key="`${item.channel}-${isPresent(item.userId) ? item.userId : item.addressMask}`" class="col gap-1 px-base py-tight">
            <div class="row gap-tight">
              <MessageStatusBadge
                class="shrink-0"
                :label="deliveryStatusDict.label(item.status)"
                :badge-class="deliveryStatusDict.colorClass(item.status)"
              />
              <span class="shrink-0 text-muted-foreground">{{ channelDict.label(item.channel) }}</span>
              <span class="min-w-0 truncate">{{ isPresent(item.receiverName) ? item.receiverName : item.addressMask }}</span>
              <span v-if="item.receiverName && item.addressMask" class="min-w-0 truncate font-mono text-muted-foreground">{{ item.addressMask }}</span>
            </div>
            <p v-if="item.lastError" class="break-all text-destructive">
              {{ item.lastError }}
            </p>
          </li>
        </ul>
      </FormSection>
    </div>
  </FormDialog>
</template>
