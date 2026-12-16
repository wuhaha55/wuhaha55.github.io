/**
 * 项目内容唯一数据源。按顺序显示分类与项目；项目 id 在所属分类内保持唯一。
 * 新项目追加至 projects 即可。01 的主入口由 primaryProjectId 指定，
 * “全部项目”可查看该分类的完整列表；其他分类点击卡片展开。
 * 链接仅允许 https:，无需添加 HTML；所有文案由渲染器统一转义。
 */
export const categories = [
  {
    id: 'software',
    number: '01',
    title: '软件开发',
    subtitle: 'Software development',
    icon: 'code',
    description: '把实际问题转化为可用的软件，让工具服务于真实场景。',
    status: '已上线 · 可直接体验',
    action: '进入在线项目',
    primaryProjectId: 'tv-health',
    tags: ['Android TV', '健康分析', '在线体验'],
    projects: [
      {
        id: 'tv-health',
        title: 'TV Health',
        description: 'Android TV 运行健康分析平台',
        url: 'https://wuhaha55.github.io/tv-health-platform/',
        sourceUrl: 'https://github.com/wuhaha55/tv-health-platform',
        tags: ['Android TV', '运行健康分析'],
      },
      {
        id: 'sisyphus',
        title: '西西弗斯的书架',
        description: '一部取材于加缪作品的互动小说。选一个角色，用自己的话回应故事，也可以保持沉默。',
        url: 'https://wuhaha55.github.io/sisyphus/',
        tags: ['互动小说', '网页游戏'],
      },
    ],
  },
  {
    id: 'linux-ros2',
    number: '02',
    title: 'Linux / ROS2',
    subtitle: 'Systems & robotics',
    icon: 'terminal',
    description: '探索 Linux 系统、机器人软件与嵌入式环境之间的协作。',
    status: '持续探索',
    action: '查看方向',
    tags: ['ROS2', 'Ubuntu', '嵌入式 Linux'],
    emptyMessage: '暂未发布在线项目 · 预留给后续 ROS2 / Ubuntu / 嵌入式 Linux 项目',
    projects: [],
  },
  {
    id: 'hardware',
    number: '03',
    title: '硬件电路设计',
    subtitle: 'Hardware & circuits',
    icon: 'chip',
    description: '连接电路、固件与上位机，打通从硬件到数据的通信链路。',
    status: '公开项目',
    action: '查看项目',
    tags: ['STM32F4', 'Modbus TCP', 'LabVIEW'],
    projects: [
      {
        id: 'stm32f4-modbus-tcp',
        title: 'STM32F4 Modbus TCP 通信系统',
        description: '基于 STM32F4 的 Modbus TCP 上下位机通信项目，上位机由 LabVIEW 编写',
        url: 'https://github.com/wuhaha55/stm32f4_modbus_tcp',
        tags: ['STM32F4', 'Modbus TCP', 'LabVIEW'],
      },
    ],
  },
  {
    id: 'other',
    number: '04',
    title: '其他',
    subtitle: 'Ideas & experiments',
    icon: 'layers',
    description: '给跨领域的想法留一个位置，在公开探索中积累新的可能。',
    status: '公开探索',
    action: '查看探索',
    tags: ['AI+X', '架构讲解', '实用工具'],
    projects: [
      {
        id: 'elite20',
        title: 'Elite20 AI+X 作品集',
        description: 'AI+X 学习与实践作品集。',
        url: 'https://github.com/wuhaha55/elite20-learning-portfolio',
        tags: ['AI+X', '作品集'],
      },
      {
        id: 'archify',
        title: 'Archify 架构讲解工具',
        description: '围绕架构理解与讲解的工具探索。',
        url: 'https://github.com/wuhaha55/archify',
        tags: ['架构', '讲解工具'],
      },
      {
        id: 'job-claw',
        title: 'Job-Claw 简历助手',
        description: '围绕简历整理与求职的工具探索。',
        url: 'https://github.com/wuhaha55/job-claw',
        tags: ['简历', '实用工具'],
      },
    ],
  },
];
