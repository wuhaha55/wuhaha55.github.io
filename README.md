# wuhaha55 · 个人技术主页

纯静态 HTML、CSS 与 ES Module JavaScript，无运行时依赖、开发依赖、CDN、外部字体、构建步骤或网络请求。图标为内联 SVG。GitHub Pages 可直接发布仓库根目录，`.nojekyll` 禁用 Jekyll 处理。

## 页面行为

- 01 · 软件开发：主链接覆盖卡片，直接进入 [TV Health](https://wuhaha55.github.io/tv-health-platform/)。独立的“查看源码”链接打开仓库，“全部项目”展开软件分类完整列表，不存在嵌套链接。
- 02 · Linux / ROS2：展开分类简介与后续项目预留说明。
- 03 · 硬件电路设计：展示 STM32F4 Modbus TCP 通信系统。
- 04 · 其他：展示 Elite20、Archify、Job-Claw。
- 浅色/深色外观默认跟随系统，主动切换后保存到 `localStorage` 的 `portal-theme`；存储不可用时仍能切换。
- 所有入口支持键盘操作；展开后焦点进入详情标题，Escape 或关闭按钮收起详情并将焦点还给原入口。尊重减少动态效果的系统设置。
- 禁用 JavaScript 时，保留四个方向的说明与项目链接。

## 维护项目

只需修改 `data.js`。分类的 `projects` 数组控制项目内容和显示顺序：

```js
{
  id: 'your-project',
  title: '项目名称',
  description: '项目介绍，直接写普通文本',
  url: 'https://github.com/wuhaha55/your-project',
  tags: ['ROS2', 'Ubuntu'],
}
```

将对象追加至软件开发或 Linux / ROS2 的 `projects` 数组即可。非空数组自动替换预留说明。`sourceUrl` 可选：添加后显示独立源码链接，主链接标记为“在线体验”。软件分类的 `primaryProjectId` 指定整个卡片的在线项目；其他追加项目可从“全部项目”访问。

不要在数据中写 HTML。所有展示字段及属性值统一经过 `escapeHTML`；链接经 `safeHref` 限制为无账号信息的 HTTPS 地址。`icon` 仅支持代码中已有的 `code`、`terminal`、`chip`、`layers`，不会将数据插入 SVG。

## 验证与发布

Node.js 20 或更高版本，无需运行 `npm install`：

```sh
node --check app.js
node --check data.js
npm test
```

测试使用 Node 内置测试器，覆盖分类与项目地址、可扩展列表、文本转义、链接结构、零外部依赖、详情交互及主题存储异常。没有浏览器或 HTTP 服务步骤；1440px / 390px 的浏览器视觉与横向溢出验证交由总控执行。

发布时在 GitHub Pages 配置中选择此仓库的目标分支与根目录。ES Module 需要由 HTTP(S) 提供；直接双击 `index.html` 的 `file://` 方式可能受浏览器模块策略限制。此交付只修改本地文件，不自动提交或发布。
