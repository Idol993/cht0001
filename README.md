# 🎉 活动派 - 活动策划与参与者管理平台

一个功能完善的活动策划与参与者管理系统，支持活动创建、报名审核、签到核销、反馈统计、徽章成就等完整业务流程。

## ✨ 功能特性

### 👤 用户系统
- 注册/登录，JWT 鉴权
- 三级权限：普通用户 → 活动组织者 → 管理员
- 个人主页、徽章展示、参与历史

### 🎪 活动管理
- 支持8种活动类型：技术分享、读书会、户外团建、亲子手工、工作坊、讲座沙龙、运动健身、其他
- 自由模式（先到先得，满员自动关闭）/ 审核模式（组织者确认）
- 按日期/类型/城市多维度筛选
- 活动封面、地点、详细描述

### 📝 报名系统
- 双模式报名，自动锁定名额
- 单用户每日报名上限（全局配置）
- 报名审核通过/拒绝（带原因）
- 取消报名、自动重新开放名额

### 🔔 提醒与签到
- 活动开始前24小时**自动推送提醒**给所有已确认参与者
- **签到二维码**生成（组织者端查看）
- 扫码核销签到
- 迟到超阈值自动标记
- 超时自动标记缺席

### ⭐ 反馈与统计
- 活动结束后收集评分（1-5星）和文字反馈
- 报名转化率、到场率、满意度统计
- 饼图/柱状图数据可视化
- 组织者端看板

### 🏅 徽章成就系统
- 6级达人徽章：新手 → 探索 → 活跃 → 资深 → 大师 → 传奇
- 根据累计参加场次自动解锁

### 🛡️ 管理员后台
- 数据看板（用户数、活动数、类型分布、城市分布、状态分布）
- 用户管理（角色调整）
- 活动管理（搜索、筛选、违规下架）
- **全局规则配置**：
  - 单用户每日报名上限
  - 单场活动人数上限
  - 迟到阈值分钟数
  - 徽章启用开关
- 报名清单**CSV 导出**

## 🏗️ 技术栈

### 后端
- **Node.js + TypeScript**
- **Express** Web 框架
- **SQLite (better-sqlite3)** 数据库（零配置，开箱即用）
- **JWT** 身份认证
- **Zod** 参数校验
- **node-cron** 定时任务（提醒+状态流转）
- **qrcode** 签到二维码生成

### 前端
- **React 18 + TypeScript**
- **Vite** 构建工具
- **Ant Design 5** UI 组件库
- **React Router 6** 路由
- **Zustand** 状态管理
- **TanStack Query (React Query)** 数据请求缓存
- **ECharts** 数据可视化图表
- **Axios** HTTP 客户端

## 🚀 快速开始

### 环境要求
- Node.js >= 18.x
- npm 或 yarn

### 一键启动（推荐）

```bash
# Windows PowerShell
cd d:\work\twpw\cht0001

# 1. 安装后端依赖
cd server
npm install

# 2. 安装前端依赖
cd ../client
npm install

# 3. 启动后端（新开终端1）
cd ../server
npm run dev

# 4. 启动前端（新开终端2）
cd ../client
npm run dev
```

### 启动后访问
- 前端: http://localhost:5173
- 后端 API: http://localhost:3001

### 默认测试账号
| 角色 | 用户名 | 密码 |
|------|--------|------|
| 管理员 | admin | admin123 |

> 普通用户请自行注册体验。

## 📁 项目结构

```
cht0001/
├── server/                    # 后端服务
│   ├── src/
│   │   ├── types/             # 类型定义
│   │   ├── database/          # SQLite 数据库初始化
│   │   ├── middleware/        # 认证中间件
│   │   ├── routes/            # API 路由
│   │   │   ├── auth.ts        # 注册/登录/用户信息
│   │   │   ├── events.ts      # 活动 CRUD 筛选
│   │   │   ├── registrations.ts # 报名与审核
│   │   │   ├── checkin.ts     # 签到核销
│   │   │   ├── feedback.ts    # 反馈统计
│   │   │   ├── admin.ts       # 管理员后台
│   │   │   └── user.ts        # 通知、个人主页
│   │   ├── scheduler/         # 定时任务（提醒+状态）
│   │   ├── utils/             # 辅助工具
│   │   └── index.ts           # 入口文件
│   └── data/                  # SQLite 数据库文件目录
│
└── client/                    # 前端应用
    └── src/
        ├── types/             # 前端类型
        ├── store/             # Zustand 状态
        ├── utils/             # Axios 封装等
        ├── layouts/           # 主布局
        ├── components/        # 通用组件
        └── pages/             # 页面组件
            ├── admin/         # 管理员后台 4 个页面
            └── ...            # 其他 10+ 个页面
```

## 🔑 API 接口速览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 用户注册 |
| POST | `/api/auth/login` | 用户登录 |
| GET | `/api/auth/me` | 获取当前用户信息 |
| GET | `/api/events` | 活动列表（支持筛选分页） |
| POST | `/api/events` | 创建活动 |
| GET | `/api/events/:id` | 活动详情 |
| POST | `/api/events/:id/register` | 报名活动 |
| GET | `/api/events/:id/registrations` | 报名列表（组织者） |
| POST | `/api/registrations/:id/approve` | 通过报名 |
| POST | `/api/registrations/:id/reject` | 拒绝报名 |
| GET | `/api/events/:id/qrcode` | 获取签到二维码 |
| POST | `/api/checkin/:eventId` | 参与者扫码签到 |
| POST | `/api/organizer-checkin` | 组织者核销签到 |
| POST | `/api/registrations/:id/feedback` | 提交评价反馈 |
| GET | `/api/events/:id/stats` | 活动数据统计 |
| GET | `/api/admin/platform-stats` | 平台总统计 |
| GET | `/api/admin/config` | 获取全局配置 |
| PUT | `/api/admin/config` | 修改全局配置 |
| GET | `/api/admin/events/:id/export` | 导出报名 CSV |

## 🎯 使用流程演示

### 组织者视角
1. 注册用户 → 发布活动（设置类型、时间、地点、容量、报名模式）
2. 等待用户报名 → 审核模式下逐一通过/拒绝
3. 活动开始前查看签到二维码 → 现场打印或投屏
4. 参与者扫码签到/组织者手动核销
5. 活动结束后查看：报名转化率、到场率、满意度、反馈内容

### 参与者视角
1. 注册登录 → 浏览/筛选活动 → 报名
2. 活动前24小时收到系统提醒
3. 现场打开手机 → 扫码签到
4. 活动结束后提交评分和反馈 → 解锁徽章

### 管理员视角
1. 使用 admin/admin123 登录
2. 查看平台总览数据
3. 配置全局规则（每日报名数、人数上限等）
4. 审核下架违规活动
5. 调整用户角色
6. 导出任意活动的报名清单

## 📝 License
MIT
