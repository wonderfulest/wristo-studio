# Modular 系统组件与混合导出

`systemComplicationBindings.json` 保存来自本地原生分享包的绑定字段，不含预览中的私人日程或定位数据。每项记录原文件 SHA-256、原槽位和 face type；原件保存在 `/Volumes/astra/apple-watch-assets/`，按哈希可追溯。不要根据显示名称猜 bundle ID、Widget kind、城市 ID 或 intent。

`systemComplications.ts` 与 `systemComplicationVariants.json` 共同定义 18 项官方选项。共享的 `ComplicationPicker.vue` 根据模板的具体槽位过滤选项，覆盖圆形、矩形、角落、大号、表圈和 Photos 行内位置；未知布局仍只允许保留或关闭。选择、搜索、预览、浏览器草稿、账户配置及原生导出使用同一白名单。

设计 v2 的槽位 `source` 为 `system / wristo / off`，只存 `systemId`。导出根据槽位形状选择绑定，不接受设计文件提供的任意 bundle ID。已支持形状继续使用原分享绑定，新增形状使用运行时变体。关闭不写槽位及对应应用元数据。原生文件中未修改的参数和资源保留。

Photos 的顶部／底部选择存于 `photoAppearance`，导出为 `top`／`bottom` 原生绑定。旧电池／心率仅预览选项仍能读入；由于缺少当前 Photos 行内绑定依据，必须替换后才能原生导出，不能静默丢弃。字体、颜色的原生映射不在本次复杂功能修改范围内。

## 运行时兼容依据（2026-12-07）

新增变体来自本机 watchOS 26.5，build `23T570` 的 `Library/Caches/com.apple.NanoTimeKit/WidgetMigrationTypeLookup/global.dat`，来源 SHA-256 记录在每个变体中。解析 NSKeyedArchiver 的系统迁移映射，只采纳没有 intentReference 的 descriptor，保留 app、extension、kind 原值。需要意图参数的日历／计时器变体未扩展；已有分享样本仍保留。

CLK family 对应：2 → inline、8 → corner、9 → circular、10 → bezel、11 → rectangular、12 → extraLarge。X-Large 使用运行时迁移至图形大号的绑定。此依据代表本机运行时映射，不代表每台手表都已安装验收。空气质量等还受地区和系统设置影响。

支持八个现有模板的结构导出；Compact/Duo 的模板 schema 仍待系统回导。所有导出保留 `systemImport: not_run`、`physicalWatch: not_run`，不得把结构往返测试表述为真机验收。

## iPhone 与手表

配套 iOS 代码位于 `wristo-ios/AppleWatch/Studio`，使用 `WristoPlatforms` 方案，从 Apple Watch 首页打开 Watch Studio。

- 在「更多 → Studio Modular」导入 `.watchface`，提取、校验并保存设计，同步到手表。
- 只有 Wristo 槽位进入 WidgetKit 的自定义实体列表。
- 含 Wristo 内容的安装按钮等待当前 library revision 的同步确认；纯系统包不要求此确认。
- 旧 App 不支持 v2。新代码需要本地构建，不能把代码修改当作已分发 App。
- 原有 `systemComplicationBindings.json` 未修改；新增网页变体独立存储。配套 iOS App 的导入白名单尚未扩展到这些新变体，不能宣称新版网页包已通过 App 内导入验收；可在 Watch 系统导入流程中另行验证。

## 验证边界

网页单元测试覆盖所有目录项与槽位组合、混合导出和往返、旧设计迁移及元数据篡改。Swift 测试使用浏览器导出包验证原生 ZIP、绑定、UID 引用解析与原子导入，拒绝损坏数据和过期确认。

预览为本地示意、静态示例数据。结构校验和模拟器测试不等于 Apple 系统接受、App Store 身份有效或真机显示正确。`WatchInstaller` 在模拟器中禁止系统安装，因此仍需配对 iPhone + Apple Watch，使用具备有效身份的 App 完成系统添加、数据更新、点击跳转和实际手表验收。未执行这些步骤时保留 `not_run`。

## 官方组件示例图片（2026-12-07）

选择栏、网页画布与导出 PNG 共用 `complicationImages.ts` 和 `complicationImages.json`。素材来自 Facer 公开目录，原件及完整来源清单保存在 `generated/facer-complications-20261207/`，上传路径为 `https://cdn.wristo.io/img/native-complications/`。引用附带 SHA-256 前缀作为缓存版本。

圆形、角落和表圈使用 round，矩形使用 rectangle，大号使用 xlarge；只选精确匹配规格，不将其他规格强行拉伸。Photos inline 无匹配规格，继续文字预览。缺图及网络错误均回退原预览。用于导出 PNG 的图片使用匿名 CORS 加载，最多等待 5 秒后回退；所有图片并行加载。静态图片不改变复杂功能绑定和实际数据，世界时钟图片中的 LA 也不改变用户城市。
