# JobTracker — 求职岗位追踪工具

基于 Electron + Vue3 的求职进度管理桌面应用。

## 功能

- **岗位管理**：记录投递的岗位、公司、进度状态
- **看板视图**：拖拽式看板管理求职阶段（待投递/已投递/面试/Offer/已关闭）
- **数据统计**：投递数量、面试率、Offer 率等数据分析图表
- **简历管理**：内置简历模板和生成功能

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动开发模式
npm run dev

# 3. 构建安装包
npm run build
```

## 技术栈

- **前端**: Vue 3 + Pinia + Vue Router + ECharts
- **桌面端**: Electron
- **数据**: sql.js (SQLite WASM)
- **构建**: Vite + electron-builder
