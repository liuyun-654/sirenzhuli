# 悦己 · 本地健康生活助手

Android App + 电脑浏览器预览。界面参考 Apple 健康与健身的分组卡片、活动圆环和底部导航，不使用 Apple 品牌资产。无需自建云服务器。

## 给老师演示

安装 Node.js 22 或更新版本后，双击项目里的 `preview.cmd`，打开 <http://127.0.0.1:5173>。首次启动会安装依赖。开发服务器仅绑定本机，不对局域网开放。

如果使用已经构建好的演示包，解压后双击 `start-preview.cmd`，打开 <http://127.0.0.1:4173>，无需安装 npm 依赖。保留终端窗口。不要双击 dist/index.html；模块脚本需通过本地 HTTP 加载。

顶部「手机预览」可切换为手机尺寸。演示模式自带七天运动、饮食和经期样例，与个人数据分开。课堂演示无需模型密钥、不上传照片。生产预览首次加载后可缓存应用资源；开发模式不启用离线缓存。详见 [DEMO.md](DEMO.md)。

## 已实现

- 健康概览：步数、步幅估算距离、活动圆环、七日趋势、当日饮食。
- 运动：步行、跑步、跳绳记录的新增、编辑、删除；本地 MET 热量估算；Android STEP_COUNTER 插件。
- 饮食：手动记录、拍照/选择图片、模拟识别、可配置 HTTPS OpenAI 兼容视觉接口；份量修正后保存；上传逐次同意。
- 经期：本地记录、月历、下一次经期预测；不标安全期，不用于避孕。
- 日程：本地未来时间提醒；浏览器页面弹窗；Android Local Notifications；取消提醒。
- 设置：体重、步幅、步数目标；数据导出、确认清空；演示/个人分区；本地写入冲突保护。

## 开发与检查

```sh
npm ci
npm run dev
npm test
npm run build
npm run format:check
```

技术栈：React + TypeScript + Vite + Capacitor 8；Lucide 图标；Preferences 本地存储；无后端服务、账号系统和埋点。

## Android

Android 工程已经提交在 `android/`。需要 JDK 21、Android SDK 36 和 Android Studio。

```sh
npm ci
npm run android:sync
npm run android:open
```

在 Android Studio 安装所需 SDK 后构建 APK，或者运行 `android/gradlew assembleDebug`（Windows 使用 `android\gradlew.bat assembleDebug`，工作目录为 android）。调试包默认位于 `android/app/build/outputs/apk/debug/app-debug.apk`。

GitHub Actions 在推送 main 后执行测试、Web 构建和 Android 调试包构建。成功运行后，到 Actions → Verify and build Android preview → Artifacts 下载 `yueji-android-debug`。这是调试包，不是应用商店发行包；不包含发布签名密钥。工作流需仓库允许 Actions，上传工作流的登录凭据需相应权限。

### 原生边界（请务必看）

- 计步需真实设备传感器与运动权限，模拟器可能没有传感器。当前实现为**手动开始/停止的监测会话**，不是完整的全天后台健康平台。
- 不追溯开始监测之前的步数；进程被系统终止时未保存会话会丢失；跨日首次采样重新建立基线，建议在当天停止并保存。可手动补记。未来可接入 Health Connect 或前台服务增强后台可靠性。
- 系统通知使用非精确闹钟，省电、勿扰、权限和厂商策略可能延迟或阻止送达。锁屏仅显示通用文案，不透露经期标题。
- 当前开发机只有 Java 8，没有 Android SDK。本地不编译 APK；GitHub Actions 已成功编译 Android 调试 APK（运行 33395359062）。这不替代真机验证。
- 暂未生成 iOS 工程。后续需 macOS/Xcode、iOS 权限和原生实现，不把 Android 插件当作 iOS 支持。

## 照片识别与隐私

到「设置」输入服务商的完整 `/v1/chat/completions` HTTPS 地址、视觉模型名和自己的密钥。兼容接口必须支持 `image_url` 数据 URL。没有预设共享密钥，不需要自己的云服务器，但**真实照片识别会联网并使用第三方服务**。

密钥、接口配置、照片只在当前内存，刷新/关闭后清除，不写入日志或 Git；照片重编码为 JPEG、移除原始 EXIF，最长边1280像素。接口必须允许 Web/CORS；不支持跨域时页面会报错，不使用公共代理或禁用浏览器安全。识别服务费用和图片留存由你与服务商约定。没有密钥时仍可使用手动记录和全部演示功能。真实服务未接入用户凭据，不声称已完成真实识别验收。

记录使用原生 Preferences／浏览器 localStorage，无自动同步；Android 禁止云备份与设备迁移。存储未增加应用层加密，请配合设备锁，不在公用电脑使用个人模式。导出 JSON 包含健康隐私，请勿放入本仓库。

## 算法

总运动消耗（大卡）= MET × 3.5 × 体重kg ÷ 200 × 分钟。步行示例3.8 MET、约8km/h跑步8.5 MET、中速跳绳11.8 MET。含活动期间静息消耗，不能直接当作每日能量缺口。步行距离=步数×记录时步幅；无GPS轨迹。

参考：[2024 Adult Compendium](https://pacompendium.com/)、[Android 计步传感器](https://developer.android.com/health-and-fitness/fitness/basic-app/read-step-count-data)、[Capacitor 本地通知](https://capacitorjs.com/docs/apis/local-notifications)。全部数值用于一般成人记录估算，不用于诊断、治疗或个体营养处方。

## 文件导航

`src/domain.ts` 算法与校验；`src/storage.ts` 本地存储；`src/platform.ts` 原生/接口边界；`src/App.tsx` 页面与记录流程；`src/components.tsx` 共享弹窗与字段；`src/styles.css` 视觉样式；`android/` 原生工程；`tests/` 自动测试；[QA.md](QA.md) 验证记录。
