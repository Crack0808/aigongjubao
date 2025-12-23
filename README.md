# AI工具集合平台

员工AI使用工具合集，集成多种AI大模型API，支持聊天、图片生成、视频生成等功能。

## 功能特性

### 💬 聊天类
- **Google Gemini** - 快速响应，适合日常对话
- **GPT-4o Mini** - OpenAI强大的对话模型
- **DeepSeek** - 国产高性能AI模型

### 🖼️ 图片类
- **DALL-E 3** - 文生图，高质量艺术风格
- **Stability AI** - 文生图 + 图生图，开源灵活

### 🎬 视频类
- **Runway Gen-3** - 高质量视频生成
- **Luma Dream Machine** - 自然运动效果

## 项目结构

```
├── backend/          # Node.js + Express 后端
│   ├── src/
│   │   ├── routes/   # API路由
│   │   └── services/ # AI服务封装
│   └── data/         # 配置数据存储
│
└── frontend/         # Next.js 前端
    └── src/
        ├── app/      # 页面
        ├── components/
        └── lib/      # 工具函数
```

## 快速开始

### 1. 启动后端

```bash
cd backend
npm install
npm run dev
```

后端服务将运行在 http://localhost:3001

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端页面将运行在 http://localhost:3000

### 3. 配置API密钥

1. 访问 http://localhost:3000/admin
2. 使用默认管理员账号登录:
   - 用户名: `admin`
   - 密码: `admin123`
3. 在管理后台配置各个API密钥

## API密钥获取

| 服务 | 获取地址 |
|------|---------|
| Google Gemini | https://aistudio.google.com/apikey |
| OpenAI | https://platform.openai.com/api-keys |
| DeepSeek | https://platform.deepseek.com/ |
| Stability AI | https://platform.stability.ai/ |
| Runway | https://dev.runwayml.com/ |
| Luma Labs | https://lumalabs.ai/dream-machine/api |

## 生产部署

### 构建

```bash
# 构建后端
cd backend
npm run build

# 构建前端
cd frontend
npm run build
```

### 使用PM2部署

```bash
# 安装PM2
npm install -g pm2

# 启动后端
cd backend
pm2 start dist/index.js --name ai-tools-backend

# 启动前端
cd frontend
pm2 start npm --name ai-tools-frontend -- start
```

### Nginx配置示例

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }
}
```

## 安全说明

- 首次登录后请立即修改默认管理员密码
- API密钥存储在服务器本地，不会上传到外部
- 建议在生产环境中修改JWT_SECRET

## 技术栈

- **前端**: Next.js 15, React, Tailwind CSS
- **后端**: Node.js, Express, TypeScript
- **AI API**: OpenAI, Google Gemini, DeepSeek, Stability AI, Runway, Luma

## License

MIT
