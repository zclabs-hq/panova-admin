/// <reference types="vite/client" />

/** Vite 打包时从 `package.json` 读取并写入的应用版本号 */
declare const __APP_VERSION__: string

/** 生产构建生成的东八区构建时间标识，与 version.json 中的 buildId 一致 */
declare const __APP_BUILD_ID__: string
