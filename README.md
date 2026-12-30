<h1 align="center">
  <img src="docs/images/banner.webp" width="100%" alt="流光账本 · FlowLedger">
</h1>

<p align="center">
  <strong>记收支、管预算，按计划存钱。</strong><br>
  完全离线 · 无需登录 · 无广告
</p>

<p align="center">
  <a href="LICENSE"><img src="docs/images/badge-license.svg" alt="许可证 MIT"></a>
  <a href="https://github.com/pgandjared/FlowLedger/releases/tag/v1.2.0"><img src="docs/images/badge-release.svg" alt="正式版 v1.2.0"></a>
  <a href="#安装与升级"><img src="docs/images/badge-android.svg" alt="Android 7.0 及以上"></a>
</p>

<p align="center">
  <a href="https://github.com/pgandjared/FlowLedger/releases/download/v1.2.0/FlowLedger-1.2.0-release.apk"><img src="docs/images/download.png" width="224" alt="下载流光账本 v1.2.0 正式版 APK"></a>
</p>

<p align="center">
  <a href="#安装与升级">安装说明</a> · <a href="https://github.com/pgandjared/FlowLedger/releases/tag/v1.2.0">更新日志</a> · <a href="#开源协议">开源协议</a>
</p>

<p align="center">
  <a href="docs/images/home.webp"><img src="docs/images/home.webp" width="31%" alt="首页，查看总资产、本月收支、预算余额和最近账单"></a>&nbsp;
  <a href="docs/images/analytics.webp"><img src="docs/images/analytics.webp" width="31%" alt="月度统计，查看收支结余、分类占比和支出排行"></a>&nbsp;
  <a href="docs/images/savings.webp"><img src="docs/images/savings.webp" width="31%" alt="存钱目标，查看累计已存、剩余金额和各项目标进度"></a>
</p>

<p align="center"><sub>首页 · 统计 · 存钱（示例数据，点击放大）</sub></p>

<details>
<summary>展开查看浅色模式与更多截图</summary>

<p align="center">
  <a href="docs/images/calculator.webp"><img src="docs/images/calculator.webp" width="31%" alt="记一笔，输入算式并实时预览结果"></a>&nbsp;
  <a href="docs/images/daily.webp"><img src="docs/images/daily.webp" width="31%" alt="日度统计，查看当天收支、分类占比和账单明细"></a>&nbsp;
  <a href="docs/images/goal.webp"><img src="docs/images/goal.webp" width="31%" alt="目标详情，查看截止日、每日与每月需存金额以及存取记录"></a>
</p>

</details>

## 核心功能

- **快速记账**　点底部「＋」记一笔。输入 `12.5 + 8.9 × 2`，直接预览 ¥30.30，按「＝」结算后保存。
- **账户与流水**　自定义账户和分类，按时间、账户、类型、分类或备注查账。账户间转账只记录一次，不计入收支与预算。
- **预算与分析**　月度总预算和分类预算用到 80% 时，应用内会提醒。按日、月、年查看结余与分类占比，点支出排行可查明细。
- **独立存钱本**　为旅行、相机或应急金分别设定目标。存取只改变目标进度，不影响日常账户余额。设置截止日后，流光账本会算出每天、每月还需存多少钱。
- **外观与隐私**　切换深浅色、液态玻璃或轻量玻璃，支持减少动效。点首页的眼睛图标可隐藏金额和图表。

<details>
<summary>记账和存钱小技巧</summary>

- **合并几笔开销**时，按「＝」后可以接着输入运算符继续计算。点 `C` 清空算式，退格可撤销一位。
- **补记过去的账单**时，点记账页的日期选择「昨天」或具体日期。也可以在「统计 → 日度」选好日期，再点当日账单旁的「＋ 记一笔」。底部的全局「＋」始终默认今天。
- **查找以前的账单**时，打开「全部账单」，在「按年」或「所有时间」范围内切换按日、按月分组。
- **规划存钱进度**时，每日与每月建议是两种可选节奏。计算包含今天和截止日，按剩余天数或自然月数分摊，向上取整到分。无期限、已达成或已逾期时暂停建议。
- **调整动效**时，打开「我的 → 外观与隐私」。轻量玻璃关闭实时折射，减少动效会停用数字滚动和底栏模糊。玻璃偏好仅保存在当前设备。

</details>

## 安装与升级

1. [下载 v1.2.0 正式版 APK](https://github.com/pgandjared/FlowLedger/releases/download/v1.2.0/FlowLedger-1.2.0-release.apk)（3.15 MiB），或在 [Releases](https://github.com/pgandjared/FlowLedger/releases/latest) 的 **Assets** 中选择以 `.apk` 结尾的文件。标有 **Source code** 的压缩包供开发使用。
2. 在 Android 手机上打开 APK，按系统提示完成安装。如果系统要求授权，只需允许当前打开 APK 的浏览器或文件管理器安装应用。安装后可关闭这项授权。
3. 首次使用时，在「我的 → 我的账户」设置初始余额。微信钱包、支付宝、银行卡和现金的默认余额均为零。回到首页，点「＋」记下第一笔。

> [!IMPORTANT]
> **从旧版升级时，请先在「我的 → 备份与迁移」导出加密 JSON，再直接覆盖安装。** v1.2.0 沿用原版数据库和备份格式。若系统提示签名不一致，请先核对安装包来源，勿卸载旧版或清除数据。

<details>
<summary>校验安装包或使用 ADB 安装</summary>

应用包名为 `com.liuguang.ledger`，v1.2.0 的版本代码为 `3`。在 APK 所在目录运行以下 PowerShell 命令。

```powershell
Get-FileHash .\FlowLedger-1.2.0-release.apk -Algorithm SHA256
```

确认结果与下方 SHA-256 一致。

```text
6321f15b023ac3988e787188a04974e797f819b1c025578812f065eea211291a
```

如已配置 ADB，连接手机并允许 USB 调试后，可用 `-r` 保留应用数据进行升级。

```powershell
adb devices
adb install -r .\FlowLedger-1.2.0-release.apk
```

</details>

## 备份与换机

流光账本不申请联网权限，数据保存在 Android 应用私有的 SQLite 数据库里。请定期将备份保存到应用目录之外，并在另一台设备上保留一份。

| 导出格式 | 内容与用途 |
| --- | --- |
| **加密 JSON** | 默认选项。完整备份账单、账户、分类、存钱流水、目标、预算和账本设置，恢复时需要密码。 |
| **普通 JSON** | 同样的完整数据，以明文保存。仅建议在可信设备间使用。 |
| **CSV** | 用 Excel 或 WPS 查看收支与转账明细。文件为明文，不含独立存钱流水，无法用于恢复。 |

1. 在旧设备打开「我的 → 备份与迁移 → 导出 JSON 备份」。保留密码加密，妥善保存密码。应用无法找回遗忘的密码。
2. 在新设备选择「导入与恢复」，打开 JSON 文件，按提示解密并核对预览。单个文件上限为 24 MiB。
3. 新设备空白时可选「完整恢复」，这会替换本机账本和设置。已有账单想保留时，先备份再选「合并去重」。合并按 UUID 追加，重复记录及同月同分类预算保留本机版本。
4. 核对账户余额、账单和存钱目标后，再清理旧设备上的数据。

> [!NOTE]
> 隐藏金额只影响屏幕显示。备份密码仅保护加密 JSON，不会为本机数据库、普通 JSON 或 CSV 额外加密。

## 本地开发

使用 React 19、TypeScript、Vite 7、Tailwind CSS 4 和 Capacitor 8。安装 Node.js 24 后，可在本地启动浏览器开发版。

```sh
git clone https://github.com/pgandjared/FlowLedger.git
cd FlowLedger
npm ci
npm run dev
```

浏览器开发版使用独立的 IndexedDB，与 Android 版共用 JSON 备份格式。请使用示例数据调试。

[开发、测试与 Android 打包指南](docs/development.md) · [反馈问题](https://github.com/pgandjared/FlowLedger/issues)

## 开源协议

流光账本采用 [MIT 许可证](LICENSE)。你可以使用、修改、分发和商用本项目。复制或分发本软件或其实质性部分时，请保留原版权声明和许可声明。

第三方组件各自遵循其原有许可证，详见[第三方许可声明](public/NOTICE.txt)。
