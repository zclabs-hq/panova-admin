// 公告、发送记录、消息场景、消息模板四个页面，供平台后台和租户工作区的入口装配
export { default as AnnouncementPage } from './announcement/components/AnnouncementPage.vue'
export { useAnnouncementPage } from './announcement/composables/useAnnouncementPage'
export { default as MessageRecordPage } from './record/components/MessageRecordPage.vue'
export { useMessageRecordPage } from './record/composables/useMessageRecordPage'
export { default as MessageScenePage } from './scene/components/MessageScenePage.vue'
export { useMessageScenePage } from './scene/composables/useMessageScenePage'
export { default as MessageTemplatePage } from './template/components/MessageTemplatePage.vue'
export { useMessageTemplatePage } from './template/composables/useMessageTemplatePage'
