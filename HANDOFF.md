# To Mars 工作交接书

## 当前状态

- 2026-12-21 已发布安卓 1.6.0（21）及 [PWA 5](https://to-mars-practice.pages.dev/)，基线 35c04c1cbf60427481ca420e27b03b846d6a002c。生产 1d262cf0-8603-4b70-8893-c48b2873a423，回滚点 0ba0905a-77c3-40de-813e-9f349386b8d7。dist/To-Mars-Pages-1.6.0-pwa5-20261221-102427.zip，SHA-256 c558ec9d72bbec54560e1a1ba3f06eb155524c89fc47b0b24deb180469f2cdb2。按分工未执行测试。

- 1.6.0（21）起源码、安卓发行版和更新清单统一在 [suda152/To-Mars](https://github.com/suda152/To-Mars)。旧版用户需手动覆盖安装一次。应用无内置题库，仅从本机导入。
- 本版新增按题型组卷，修复导入页隐藏输入框误显示。发布会话仅打包发布，不代跑测试。

## 接手顺序

先读 agent.md，查看 git status -sb 和近期提交。安卓构建见 android/README.md，PWA 见 ipad/pwa/RELEASE.md。勿发布个人题库、历史归档或签名材料。
