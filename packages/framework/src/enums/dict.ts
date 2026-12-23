import { ENUM_DICT_CODES } from './generated'

/** 后端字典编码：纯字典手写在前，绑定枚举的编码从生成文件展开在后 */
export const DICT_TYPE = Object.freeze({
  /** 菜单分组，值是 `nav.group.*` 格式的多语言文案键 */
  MENU_GROUP: 'menu_group',
  /** 公告栏目，用于筛选和显示图标，公告管理、我的消息和顶部横幅共用 */
  ANNOUNCEMENT_SECTION: 'announcement_section',
  ...ENUM_DICT_CODES,
})
