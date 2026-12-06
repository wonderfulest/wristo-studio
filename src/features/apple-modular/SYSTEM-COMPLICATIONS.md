# Modular 系统组件与混合导出

`systemComplicationBindings.json` 保存来自本地原生分享包的绑定字段，不含预览中的私人日程或定位数据。每项记录原文件 SHA-256、原槽位和 face type；原件保存在 `/Volumes/astra/apple-watch-assets/`，按哈希可追溯。不要根据显示名称猜 bundle ID、Widget kind、城市 ID 或 intent。

`systemComplications.ts` 定义可选择的形状和示例显示。四个小圆形位置共用圆形绑定；矩形绑定仅用于中央位置。目录没有样本的形状禁用。当前 12 项：天气状况、温度、紫外线、健身记录、正念、心率、生命体征、计时器、电池、日期、日历、世界时钟。并非 Apple 官方完整目录，也不表示所有 watchOS 版本已验收。

设计 v2 的槽位 `source` 为 `system / wristo / off`。系统槽位只存白名单 `systemId`，导出从目录获取绑定；关闭槽位不写原生绑定和应用元数据；Wristo 槽位沿用独立的设计 ID + 位置 AppIntent。日期另由 `showDate` 控制。v1 草稿在网页导入时迁移为 v2，保留内容和设计 ID。

原生包仍为 STORE ZIP，包含 face/metadata、两个示意预览和 `Wristo/design.json`、`Wristo/export.json`。原生导出只支持 Modular。不能把其他模板布局标为已支持的原生表盘。

## iPhone 与手表

本次配套 iOS 代码位于 `wristo-iwatch/ios`：

- 在「更多 → Studio Modular」导入 `.watchface`，提取、校验并保存设计，同步到手表。
- 只有 Wristo 槽位进入 WidgetKit 的自定义实体列表。
- 含 Wristo 内容的安装按钮等待当前 library revision 的同步确认；纯系统包不要求此确认。
- 旧 App 不支持 v2。新代码需要本地构建，不能把代码修改当作已分发 App。
- `App/Resources/modular-system-bindings.json` 是这份目录的随 App 资源副本，更新目录时同步并比较完整字节；不是生成系统规则副本。

## 验证边界

网页单元测试覆盖所有目录项与槽位组合、混合导出和往返、旧设计迁移及元数据篡改。Swift 测试使用浏览器导出包验证原生 ZIP、绑定、UID 引用解析与原子导入，拒绝损坏数据和过期确认。

预览为本地示意、静态示例数据。结构校验和模拟器测试不等于 Apple 系统接受、App Store 身份有效或真机显示正确。`WatchInstaller` 在模拟器中禁止系统安装，因此仍需配对 iPhone + Apple Watch，使用具备有效身份的 App 完成系统添加、数据更新、点击跳转和实际手表验收。未执行这些步骤时保留 `not_run`。
