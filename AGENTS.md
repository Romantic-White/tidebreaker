# 《万潮破冰 · Tidebreaker》项目规范 (`AGENTS.md`)

本文件约束 `C:\DateInformation\WorkPlace\tidebreaker` 仓库的版本管理、渲染性能底线与交付验证。

## 1. 版本号管理规则

遵循语义化三段版本号 `0.x.y`（同步维护 `package.json`、界面版本徽章与 `README.md` 标题）：
- 修补版本 `0.x.y`：Bug 修复、手感/数值调优、性能优化、视觉细节修正。
- 次版本 `0.x.0`：新增核心玩法模式、大型内容扩充或架构级改动。

## 2. 性能与渲染红线

1. **零 GC 抖动热路径**：万级方块单位、子弹与粒子全部使用定长 `TypedArray` 对象池（`Float32Array` / `Uint8Array` / `Int32Array`），严禁在 `requestAnimationFrame` 主循环内为每个单位创建临时 JS 对象或数组。
2. **WebGL2 实例化渲染**：方块群、子弹与粒子使用 WebGL2 Instanced Rendering（并带简洁 Canvas2D 降级保护），保持普通核显浏览器同屏 2 万单位流畅运行；空间分离与传染扩散使用固定容量 Uniform Spatial Hash Grid。
3. **HUD 更新克制**：DOM HUD 仅在数值文本实际变化时更新对应节点 `textContent` / 样式宽度，严禁逐帧整块重建 `innerHTML`。
4. **音频默认可静**：所有音效通过 Web Audio API 程序化合成，首次用户交互后解锁音频上下文，提供一键静音切换。

## 3. 验证与提交

- 每次改动交付前必须通过 `npm run build`（`tsc --noEmit && vite build`），并在本地提交；推送到远端前需获用户明确确认。
