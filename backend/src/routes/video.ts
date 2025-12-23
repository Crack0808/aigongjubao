import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import * as runway from '../services/runway';
import * as luma from '../services/luma';
import * as googleAdvanced from '../services/google-advanced';
import * as flux from '../services/flux';
import * as openai from '../services/openai';
import { recordVideoUsage } from '../services/usage';
import { userAuthMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 所有视频接口需要登录
router.use(userAuthMiddleware);

// 配置multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../../uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 }
});

// 文生视频 - Runway
router.post('/runway/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, duration = 5 } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const result = await runway.textToVideo(prompt, duration);

        // 记录使用量
        recordVideoUsage(req.user!.id, 'runway', duration);

        res.json({ taskId: result.taskId, provider: 'runway', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 图生视频 - Runway
router.post('/runway/image-to-video', upload.single('image'), async (req: UserAuthRequest, res) => {
    try {
        const { prompt, duration = 5 } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: '请上传图片' });
        }

        const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${file.filename}`;

        const result = await runway.imageToVideo(imageUrl, prompt || '', duration);

        // 记录使用量
        recordVideoUsage(req.user!.id, 'runway', duration);

        res.json({ taskId: result.taskId, provider: 'runway', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Runway任务状态
router.get('/runway/status/:taskId', async (req: UserAuthRequest, res) => {
    try {
        const { taskId } = req.params;
        const status = await runway.getVideoTaskStatus(taskId);

        if (status.status === 'SUCCEEDED' && status.output && status.output.length > 0) {
            const localPath = await runway.downloadVideo(status.output[0]);
            res.json({ status: 'completed', url: localPath });
        } else if (status.status === 'FAILED') {
            res.json({ status: 'failed', error: '视频生成失败' });
        } else {
            res.json({ status: 'processing' });
        }
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生视频 - Luma
router.post('/luma/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const result = await luma.textToVideoLuma(prompt);

        // 记录使用量
        recordVideoUsage(req.user!.id, 'luma', 5);

        res.json({ generationId: result.generationId, provider: 'luma', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 图生视频 - Luma
router.post('/luma/image-to-video', upload.single('image'), async (req: UserAuthRequest, res) => {
    try {
        const { prompt } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: '请上传图片' });
        }

        const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${file.filename}`;

        const result = await luma.imageToVideoLuma(imageUrl, prompt || '');

        // 记录使用量
        recordVideoUsage(req.user!.id, 'luma', 5);

        res.json({ generationId: result.generationId, provider: 'luma', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Luma任务状态
router.get('/luma/status/:generationId', async (req: UserAuthRequest, res) => {
    try {
        const { generationId } = req.params;
        const status = await luma.getLumaGenerationStatus(generationId);

        if (status.state === 'completed' && status.assets?.video) {
            const localPath = await luma.downloadLumaVideo(status.assets.video);
            res.json({ status: 'completed', url: localPath });
        } else if (status.state === 'failed') {
            res.json({ status: 'failed', error: '视频生成失败' });
        } else {
            res.json({ status: 'processing', state: status.state });
        }
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生视频 - Nano Banana Pro
router.post('/nanobananapro/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const result = await googleAdvanced.generateVideoWithNanoBananaPro(prompt);

        // 记录使用量
        recordVideoUsage(req.user!.id, 'nanobananapro', 5);

        res.json({ taskId: result.taskId, provider: 'nanobananapro', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Nano Banana Pro任务状态
router.get('/nanobananapro/status/:taskId', async (req: UserAuthRequest, res) => {
    try {
        const { taskId } = req.params;
        const status = await googleAdvanced.getNanoBananaProVideoStatus(taskId);
        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生视频 - Sora (OpenAI: sora-2, sora-2-pro)
router.post('/sora2/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const {
            prompt,
            model = 'sora-2',      // sora-2 或 sora-2-pro
            duration = 5,          // 4, 8, 12 秒
            aspectRatio = '16:9',  // 16:9, 9:16, 1:1
            resolution = '720p'    // 720p, 1080p
        } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const result = await openai.generateVideoWithSora(prompt, {
            model: model as 'sora-2' | 'sora-2-pro',
            duration: parseInt(duration) || 5,
            aspectRatio: aspectRatio as '16:9' | '9:16' | '1:1',
            resolution: resolution as '720p' | '1080p',
        });

        // 记录使用量
        const modelSuffix = model === 'sora-2-pro' ? 'sora2pro' : 'sora2';
        recordVideoUsage(req.user!.id, modelSuffix, parseInt(duration) || 5);

        res.json({ taskId: result.taskId, provider: model, status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Sora任务状态
router.get('/sora2/status/:taskId', async (req: UserAuthRequest, res) => {
    try {
        const { taskId } = req.params;
        const status = await openai.getSoraVideoStatus(taskId);
        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// ========== Replicate 模型 (Minimax, Kling) ==========

// 文生视频 - Minimax
router.post('/minimax/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, aspectRatio = '16:9', promptOptimizer = true } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const replicate = await import('../services/replicate');
        const result = await replicate.generateVideoWithMinimax(prompt, {
            aspectRatio,
            promptOptimizer,
        });

        // 记录使用量
        recordVideoUsage(req.user!.id, 'minimax', 5);

        // 直接使用 predictionId 作为 taskId
        res.json({ taskId: result.predictionId, provider: 'minimax', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Minimax任务状态
router.get('/minimax/status/:taskId', async (req: UserAuthRequest, res) => {
    try {
        const { taskId } = req.params;

        // taskId 就是 predictionId
        const replicate = await import('../services/replicate');
        const status = await replicate.getVideoStatus(taskId);

        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生视频 - Kling
router.post('/kling/text-to-video', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, aspectRatio = '16:9', duration = 5, cfgScale = 0.5 } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const replicate = await import('../services/replicate');
        const result = await replicate.generateVideoWithKling(prompt, {
            aspectRatio,
            duration,
            cfgScale,
        });

        // 记录使用量（根据时长记录）
        recordVideoUsage(req.user!.id, 'kling', duration);

        // 直接使用 predictionId 作为 taskId
        res.json({ taskId: result.predictionId, provider: 'kling', status: 'processing' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 查询Kling任务状态
router.get('/kling/status/:taskId', async (req: UserAuthRequest, res) => {
    try {
        const { taskId } = req.params;

        // taskId 就是 predictionId
        const replicate = await import('../services/replicate');
        const status = await replicate.getVideoStatus(taskId);

        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取可用的视频生成模型
router.get('/models', (req, res) => {
    res.json({
        models: [
            { id: 'runway', name: 'Runway Gen-3', description: '高质量视频生成', features: ['text-to-video', 'image-to-video'] },
            { id: 'luma', name: 'Luma Dream Machine', description: '快速视频生成，运动效果自然', features: ['text-to-video', 'image-to-video'] },
            { id: 'nanobananapro', name: 'Nano Banana Pro', description: 'Google高级视频生成模型', features: ['text-to-video'] },
            { id: 'sora', name: 'Sora', description: 'OpenAI顶级视频生成模型', features: ['text-to-video'] },
            { id: 'minimax', name: 'Minimax Video', description: 'Replicate高质量视频', features: ['text-to-video'] },
            { id: 'kling', name: 'Kling v1.6 Pro', description: '快影专业版', features: ['text-to-video'] }
        ]
    });
});

export default router;
