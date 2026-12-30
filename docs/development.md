# 流光账本开发指南

[返回项目首页](../README.md) · [依赖清单](../package.json) · [第三方许可](../public/NOTICE.txt)

## 启动项目

浏览器调试只需要 Node.js 和 npm。以下命令在 Windows、Node.js 24 和 PowerShell 7 环境下验证过。在仓库根目录运行。

```powershell
npm.cmd ci
npm.cmd run dev
```

打开终端打印的本地地址。浏览器使用 IndexedDB，Android 使用应用私有的 SQLite。两端共享 JSON 备份格式，数据各自保存在本地。测试时请使用模拟数据，不要把个人账本或备份提交到仓库。

## 工程结构

前端使用 React 19、TypeScript、Vite 7 和 Tailwind CSS 4，通过 Capacitor 8 接入 Android。Zustand 管理导航状态，Dexie 提供浏览器存储，Zod 校验数据。Glisse、Motion、NumberFlow 和 Lucide 分别提供玻璃控件、动效、数字滚动和图标。统计与数据管理模块按需加载。

| 路径 | 主要内容 |
| --- | --- |
| [src/domain](../src/domain) | 金额解析、存钱计划、消费统计、预算、去重和引用完整性 |
| [src/storage](../src/storage) | Android SQLite 适配、浏览器数据库、文件选择、JSON 备份与 CSV |
| [src/ui](../src/ui) 和 [src/styles](../src/styles) | 主题、图标、数字、进度条、动效、浮层与导航状态 |
| [src/pages](../src/pages) | 首页、流水、存钱、统计、预算、设置和数据恢复 |
| [android/app/src/main](../android/app/src/main) | SQLite 事务、系统文件选择器、状态栏、应用图标、清单与备份限制 |
| [scripts](../scripts) 和 [test](../test) | 构建、签名、单元测试、界面回归与大账本测试 |

## 验证修改

```powershell
npm.cmd test
npm.cmd run test:ui
npm.cmd run test:load
npm.cmd run test:performance
```

- `test` 运行 Vitest 单元测试。单独检查 TypeScript 可用 `npm.cmd run check`。
- `test:ui` 先构建前端，再运行记账、布局、图表、日期选择和玻璃交互测试。浏览器自动化需要 Chrome 或 Edge。也可以通过 `CHROME_BIN` 指定 Chromium 可执行文件。
- `test:load` 和 `test:performance` 读取已构建的 `dist/`。单独运行前，请先执行 `npm.cmd run build`。
- 浏览器测试在独立上下文中生成示例数据，截图、测试备份和性能结果写入 `.qa/`。这些文件不会进入正式版。

首开测试在 393 × 852 的触屏视口里，每次刷新只打开一次「记一笔」。它记录点击到弹窗首次可见的耗时，以及前 400 毫秒内的帧间隔。可用 `FLOW_SAMPLES` 设置样本数，用 `FLOW_PREVIEW_HTML` 指向本地对照页面。默认结果在 `.qa/performance-1x.json`。请在相同机器和配置下比较结果，真机帧率需在目标设备上单独测量。

## Android 构建与签名

构建环境使用 JDK 21、Android SDK 36、Build Tools 35.0.0 和项目自带的 Gradle Wrapper 8.14.3。请设置 `JAVA_HOME`、`ANDROID_HOME`。如果工程内已存在完整的 `.tools/sdk`，发布脚本会优先使用它。首次下载依赖需要联网。

`npm.cmd run build` 汇总运行时依赖许可、检查类型并构建前端。`npm.cmd run sync` 还会将前端资源和插件同步到 Android 工程。需要调试时，可在 Android Studio 中打开 [android](../android) 目录。

### 首次生成自己的签名

公开仓库不含官方发布密钥。在全新检出的源码中执行 `npm.cmd ci` 后，使用下列命令生成自己的签名并构建 APK。脚本仅在签名材料不存在时创建密钥。

```powershell
pwsh -NoProfile -File .\scripts\release.ps1 -CreateSigningKey
```

请妥善保管 `.signing/flowledger.p12` 和 `.signing/password.txt`，不要上传到仓库或发布附件。签名密码和账本备份密码相互独立。

> [!WARNING]
> 自行签名的包无法覆盖 GitHub Releases 中由原密钥签名的版本。建议在独立测试设备或模拟器中安装自编译版本。不要为解决签名冲突而清除个人账本。

### 后续构建

在保存了同一套签名材料的工作目录中运行以下命令。脚本会依次运行单元测试、前端构建、Capacitor 同步、Gradle 打包，并检查 APK 的对齐、签名和权限。

```powershell
pwsh -NoProfile -File .\scripts\release.ps1
```

依赖缓存齐全时可添加 `-Offline`。APK 位于 `android/app/build/outputs/apk/release/app-release.apk`。确认目标设备上的应用与本次构建使用同一签名后，可用 ADB 覆盖安装。

```powershell
adb install -r ".\android\app\build\outputs\apk\release\app-release.apk"
```

升级前同步检查 [package.json](../package.json) 和 [Android 版本配置](../android/app/build.gradle)，递增 `versionCode`。保持应用 ID、签名、WebView 本地源和数据库名一致。

## 金额与数据约定

- 金额以整数分保存，单笔最多 9 位整数和 2 位小数。计算器中的每个数可输入 9 位整数和 6 位小数，算式最多 120 个字符。计算使用 BigInt 保留分子、分母，先乘除后加减，同级从左至右，最后四舍五入到分。算式只在本次输入中保留。
- 账户余额由期初余额、收支与转账汇总。存钱目标的余额由独立存取记录汇总。同日存取按当日净额检查，历史任一天结束时的已存额都不能为负。
- Android 使用 SQLite 完整同步，写入成功后才更新余额并提示成功。目标与首笔存入、整本导入、删除目标及关联流水各自使用单个事务。读取异常时应用保留原文件并提示重试。
- 浏览器数据库 `FlowLedger` 使用 Dexie 版本 1。修改表结构时保留旧版本声明，添加显式迁移，并检查 Android 端的兼容性。浏览器导入在同一 IndexedDB 事务中完成。
- JSON 版本 1 校验金额、日期、ID、外键、预算唯一性及历史存钱余额。合并不会传播删除，也不会替换本机偏好。不同 ID 的同名账户或分类需要先处理冲突。
- 密码备份使用 Web Crypto 的 PBKDF2-HMAC-SHA-256 和 AES-256-GCM。每次导出独立生成随机盐和初始化向量。文件大小上限为 24 MiB。
