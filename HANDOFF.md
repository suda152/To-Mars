# To Mars 工作交接书

## 当前状态

- 2026-12-27 已发布安卓 1.6.1（22）及 [PWA 6](https://to-mars-practice.pages.dev/)，基线 5d39e48b19b82a77cdea02e3968ce29fecb53ae6。含分问辅导、单题续练与笔迹优化。生产 98adbc6a-d78f-48fa-8f5b-9c05ffd4e182，回滚点 1d262cf0-8603-4b70-8893-c48b2873a423。dist/To-Mars-Pages-1.6.1-pwa6-20261227-080711.zip，SHA-256 7a8921dd7f4260d68c0807ca77eb752e3d7682ceed449874d60ae0be608f53e8。按分工发布会话未执行测试。

- 主会话独立更新答题纸、题图标记和选择题批注，见 modules/ink-curve.js。新自由笔迹使用合并采样、小数坐标、曲线和分段实时绘制，旧笔迹维持原样。21 组回归分批通过，含 tests/ink-curve.cjs 及修正水平笔画检测后复测的 recovery。半径 100 CSS 像素、12 段合成圆最大径向偏差由 3.64～4.15 降至 0.30～0.31 像素。已更新离线网页和安卓网页，未测真机延迟、触笔或手感，未打包发布。

- 主会话独立完成大题分小问 AI 解析、思路提示和单题续练，见 modules/written-tutor.js、modules/written.js。20 组回归分批通过，tests/written-tutor.cjs 覆盖 320、390、1024 宽度、题图、发送范围、草稿、取消和考试限制。tests/choice-settings.cjs 在本测试中补入合成多选题后复测通过。已刷新离线网页及安卓网页，使用模拟 API，未测真实模型或真机，未打包发布。

- 2026-12-21 已发布安卓 1.6.0（21）及 [PWA 5](https://to-mars-practice.pages.dev/)，基线 35c04c1cbf60427481ca420e27b03b846d6a002c。生产 1d262cf0-8603-4b70-8893-c48b2873a423，回滚点 0ba0905a-77c3-40de-813e-9f349386b8d7。dist/To-Mars-Pages-1.6.0-pwa5-20261221-102427.zip，SHA-256 c558ec9d72bbec54560e1a1ba3f06eb155524c89fc47b0b24deb180469f2cdb2。按分工未执行测试。

- 1.6.0（21）起源码、安卓发行版和更新清单统一在 [suda152/To-Mars](https://github.com/suda152/To-Mars)。旧版用户需手动覆盖安装一次。应用无内置题库，仅从本机导入。
- 本版新增按题型组卷，修复导入页隐藏输入框误显示。发布会话仅打包发布，不代跑测试。

## 接手顺序

先读 agent.md，查看 git status -sb 和近期提交。安卓构建见 android/README.md，PWA 见 ipad/pwa/RELEASE.md。勿发布个人题库、历史归档或签名材料。
