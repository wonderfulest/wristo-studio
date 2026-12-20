# Studio 表盘配色渲染器

从 wristo-studio 根目录执行。沿用 Studio 的依赖，独立安装渲染进程使用的 Playwright。

```sh
npm ci --prefix palette-worker
(cd palette-worker && npx playwright install chromium)
export PALETTE_DIST=/Users/mac/workspace/wristo/generated/palette-worker-dist
node palette-worker/build.mjs "$PALETTE_DIST"
node palette-worker/test.mjs
node --test palette-worker/export-release.test.mjs
node palette-worker/server.mjs
```

渲染进程和 wristo-api 需要在同一个网络命名空间中运行。只监听 127.0.0.1:17854，禁止将内部接口或构建目录公开。运行时需要访问 api.wristo.io 的公开字体接口和 cdn.wristo.io、img.wristo.cn 的素材。构建产物放在独立目录，环境变量 PALETTE_DIST 指向该目录。

小程序先通过国内接口 `GET /api/public/products/app/{appId}/palette` 取得配色定义，再向同一路径请求 `?exact=true&previewVersion=…`。主 API 优先读取当前 IQ 的冻结快照，或按 appId 和包 MD5 查找预渲染文件。基础配色与精确响应共用 `previewVersion`。该值是发布包、预览输入和渲染协议的摘要。旧任务或可编辑设计无法证明与当前 IQ 匹配，主 API 为兼容旧客户端保留按需渲染，并明确返回空版本。小程序不会把空版本的图层作为当前发布包预览。

渲染任务包含当前数据目录、设计配置、资源包地址和已排序的颜色属性键。不要把私有配置写入公开响应或日志。绑了 `fillProperty` 的 `tick12` 和 `tick60` 使用刻度图的透明度生成图层，未绑定的刻度和背景保留原图。更新此功能时先升级渲染器，再执行主 API 的 V351 迁移，避免旧渲染器重新生成缺色的刻度。迁移仅将已有预览且含活动绑定刻度的快照重新排队。

首次渲染返回 pending，后续按任务内容的 SHA-256 复用结果。最多并行两个浏览器，进程内缓存最多 64 项，成功保留一小时，失败保留一分钟。渲染未就绪时小程序轮询，加载失败时保留色块编辑并显示重试入口。商品图仅作原图展示。

base 是 454 × 454 的 RGB 字节流，以 Base64 编码。每个 layers 项只包含该颜色属性从黑到白引起的可见通道变化，空字符串表示无变化。每段以小端 uint32 RGB 字节偏移、uint16 字节数开头，随后是对应通道的覆盖率字节。解码见 wristo-miniprogram/miniprogram/pages/palette/preview.ts。采用线性通道合成，特殊混合效果可能存在舍入或插值差异。

### 手动 IQ 发布的预览

手动上传可能复用历史任务。用本次打包的 conf.json、数据目录快照、IQ 及其相邻的 .metadata.json 导出公开像素。先核对配置和包内设置的颜色顺序与默认值。脚本校验 IQ 的 SHA-256，输出以 appId 和实际包 MD5 命名的 JSON。目录须已存在。

```sh
node palette-worker/export-release.mjs "$IQ" "$CONF" "$CATALOG" "$OUTPUT_DIR"
```

主 API 通过 WRISTO_PALETTE_DIRECTORY 指向只读预览数据目录。仅放入导出的 JSON，勿包含设计源文件。exact=true 按最新发布记录的 package_md5 读取，版本切换后旧文件不会命中。缺少对应文件时继续走原有任务渲染流程。每个新 IQ 需要单独导出，生产环境在 IQ 确认发布时自动排队生成预览，离线导出仅用于回放与校验。
