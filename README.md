# 一份 · 业绩工作簿

Vue 3 + TypeScript 的本地优先 PWA，支持手机和桌面。

## 使用

```sh
npm ci
npm run dev
npm test
npm run build
```

- 业绩：输入总金额和参与人数（含自己），仅计入一份；以分为单位计算，四舍五入到分。
- 奖励：输入金额，全额计入。
- 支持按月查看、类型筛选、编辑与删除、JSON 备份导出与合并恢复。
- 数据仅存当前浏览器的 IndexedDB，不会上传。不同设备、浏览器和域名之间不共享数据。
- 清除网站数据可能丢失记录，请定期备份。导出的 JSON 含完整记录，请妥善保存。

## GitHub Pages

仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。
将代码推送到 `main` 后，工作流运行测试、构建并部署。也可在 Actions 手动触发。
默认项目路径为 `/universal_workbench/`；工作流按仓库名设置 `VITE_BASE_PATH`。
如使用自定义域名或 `username.github.io` 根站点，将工作流中的 `VITE_BASE_PATH` 改为 `/`。

PWA 缓存在生产构建启用；开发模式不启用。部署后首次联网打开并等待缓存完成，再验证离线打开。
iPhone 使用 Safari → 分享 → 添加到主屏幕；Android 使用浏览器菜单 → 安装应用。
更新会显示提示，点击后重新加载，请先完成当前编辑。

## 验证范围

单元测试覆盖金额精度、均分舍入、无效输入、备份结构和金额一致性。
手机实际安装、软键盘和离线缓存仍需在部署后的 iOS / Android 真机上验证。
