import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

import chatRoutes from './routes/chat';
import imageRoutes from './routes/image';
import videoRoutes from './routes/video';
import adminRoutes from './routes/admin';
import configRoutes from './routes/config';
import authRoutes from './routes/auth';
import usersRoutes from './routes/users';
import conversationsRoutes from './routes/conversations';
import statsRoutes from './routes/stats';

import { initDefaultAdmin } from './services/users';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 确保数据目录存在
const dataDir = path.join(__dirname, '../data');
const uploadsDir = path.join(__dirname, '../uploads');
const outputDir = path.join(__dirname, '../output');

[dataDir, uploadsDir, outputDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// 初始化配置文件
const configPath = path.join(dataDir, 'config.json');
if (!fs.existsSync(configPath)) {
    const defaultConfig = {
        apiKeys: {
            gemini: '',
            openai: '',
            deepseek: '',
            stability: '',
            runway: '',
            luma: '',
            flux: ''
        },
        models: {
            chat: ['gemini', 'gpt', 'deepseek'],
            image: ['dalle', 'stability', 'nanobananapro'],
            video: ['runway', 'luma', 'nanobananapro', 'sora2', 'flux2']
        }
    };
    fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2));
}

// 初始化默认管理员
initDefaultAdmin().catch(console.error);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件服务
app.use('/uploads', express.static(uploadsDir));
app.use('/output', express.static(outputDir));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/image', imageRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/config', configRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`🚀 AI工具集合平台后端服务运行在 http://localhost:${PORT}`);
});

export default app;
