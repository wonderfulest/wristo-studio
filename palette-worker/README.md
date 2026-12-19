# Studio 表盘配色渲染器

从 wristo-studio 根目录执行。沿用 Studio 的依赖，独立安装渲染进程使用的 Playwright。

```sh
npm ci --prefix palette-worker
(cd palette-worker && npx playwright install chromium)
export PALETTE_DIST=/Users/mac/workspace/wristo/generated/palette-worker-dist
node palette-worker/build.mjs "$PALETTE_DIST"
node palette-worker/test.mjs
node palette-worker/server.mjs
```

渲染进程和 wristo-api 需要在同一个网络命名空间中运行。只监听 127.0.0.1:17854，禁止将内部接口或构建目录公开。运行时需要访问 api.wristo.io 的公开字体接口和 cdn.wristo.io、img.wristo.cn 的素材。构建产物放在独立目录，环境变量 PALETTE_DIST 指向该目录。

小程序通过国内接口 GET /api/public/products/app/{appId}/palette?exact=true 请求预览。主 API 优先读取最近完成的 IQ 打包快照，没有快照时读取已有设计。渲染任务包含当前数据目录、设计配置、资源包地址和已排序的颜色属性键。对外只返回原有配色信息和 preview。不要把私有配置写入公开响应或日志。

首次请求返回 pending，后续按任务内容的 SHA-256 复用结果。最多并行两个浏览器，进程内缓存最多 64 项，成功保留一小时，失败保留一分钟。更新渲染代码后重新构建并重启该进程。历史表盘按访问生成，无需重新保存或打包。缺少可用设计、依赖不可用、渲染未稳定或等待超时时，小程序保留商品图和色块编辑。

base 是 454 × 454 的 RGB 字节流，以 Base64 编码。每个 layers 项只包含该颜色属性从黑到白引起的可见通道变化，空字符串表示无变化。每段以小端 uint32 RGB 字节偏移、uint16 字节数开头，随后是对应通道的覆盖率字节。解码见 wristo-miniprogram/miniprogram/pages/palette/preview.ts。采用线性通道合成，特殊混合效果可能存在舍入或插值差异。

### 手动 IQ 发布的预览

手动上传可能复用历史任务。用本次打包的 conf.json、数据目录快照、IQ 及其相邻的 .metadata.json 导出公开像素。先核对配置和包内设置的颜色顺序与默认值。脚本校验 IQ 的 SHA-256，输出以 appId 和实际包 MD5 命名的 JSON。目录须已存在。

```sh
node palette-worker/export-release.mjs "$IQ" "$CONF" "$CATALOG" "$OUTPUT_DIR"
```

主 API 通过 WRISTO_PALETTE_DIRECTORY 指向只读预览数据目录。仅放入导出的 JSON，勿包含设计源文件。exact=true 按最新发布记录的 package_md5 读取，版本切换后旧文件不会命中。缺少对应文件时继续走原有任务渲染流程。每个新 IQ 需要单独导出，生产环境在 IQ 确认发布时自动排队生成预览，离线导出仅用于回放与校验。
