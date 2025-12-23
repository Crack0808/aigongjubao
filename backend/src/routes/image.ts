import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { textToImage, imageToImage } from '../services/stability';
import { generateImageWithDalle, generateImageToImageWithDalle } from '../services/openai';
import { generateImageWithNanoBananaPro, generateImageToImageWithNanoBananaPro } from '../services/google-advanced';
import { recordImageUsage } from '../services/usage';
import { userAuthMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 所有图片接口需要登录
router.use(userAuthMiddleware);

// 配置multer用于文件上传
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
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('只支持 JPEG, PNG, WebP 格式的图片'));
        }
    }
});

// 文生图 - DALL-E
router.post('/dalle', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, size = '1024x1024' } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const imageUrl = await generateImageWithDalle(prompt, size);

        // 记录使用量
        recordImageUsage(req.user!.id, 'dalle', 1);

        res.json({ url: imageUrl, provider: 'dalle' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生图 - Stability AI
router.post('/stability', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, negativePrompt = '', aspectRatio = '1:1' } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const imagePath = await textToImage(prompt, negativePrompt, aspectRatio);

        // 记录使用量
        recordImageUsage(req.user!.id, 'stability', 1);

        res.json({ url: imagePath, provider: 'stability' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 文生图 - Nano Banana Pro
router.post('/nanobananapro', async (req: UserAuthRequest, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const imagePath = await generateImageWithNanoBananaPro(prompt);

        // 记录使用量
        recordImageUsage(req.user!.id, 'nanobananapro', 1);

        res.json({ url: imagePath, provider: 'nanobananapro' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 图生图 - 通用接口
router.post('/image-to-image', upload.single('image'), async (req: UserAuthRequest, res) => {
    try {
        const { prompt, strength = 0.7, provider = 'stability' } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: '请上传图片' });
        }

        if (!prompt && provider !== 'dalle') { // DALL-E variation doesn't strictly need prompt, but others do
            return res.status(400).json({ error: '请提供提示词' });
        }

        const imageBuffer = fs.readFileSync(file.path);
        let imagePath;

        if (provider === 'nanobananapro') {
            imagePath = await generateImageToImageWithNanoBananaPro(imageBuffer, prompt);
        } else if (provider === 'dalle') {
            imagePath = await generateImageToImageWithDalle(imageBuffer, prompt);
        } else {
            // 默认 Stability AI
            imagePath = await imageToImage(imageBuffer, prompt, parseFloat(strength));
        }

        // 删除上传的临时文件
        fs.unlinkSync(file.path);

        // 记录使用量
        recordImageUsage(req.user!.id, provider, 1);

        res.json({ url: imagePath, provider: provider });
    } catch (error: any) {
        // 尝试删除临时文件
        if (req.file && fs.existsSync(req.file.path)) {
            try { fs.unlinkSync(req.file.path); } catch (e) { }
        }
        res.status(500).json({ error: error.message });
    }
});

// 文生图 - Flux
router.post('/flux', async (req: UserAuthRequest, res) => {
    try {
        const { prompt, width = 1024, height = 1024 } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: '请提供提示词' });
        }

        const flux = await import('../services/flux');
        const imageUrl = await flux.generateImageWithFluxSync(prompt, { width, height });

        // 记录使用量
        recordImageUsage(req.user!.id, 'flux', 1);

        res.json({ url: imageUrl, provider: 'flux' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取可用的图片生成模型
router.get('/models', (req, res) => {
    res.json({
        models: [
            { id: 'dalle', name: 'DALL-E 3', description: 'OpenAI最新图像生成模型，质量极高', features: ['text-to-image', 'image-to-image'] },
            { id: 'stability', name: 'Stability AI', description: '开源图像生成模型，支持多种功能', features: ['text-to-image', 'image-to-image'] },
            { id: 'nanobananapro', name: 'Nano Banana Pro', description: 'Google高级图像生成模型', features: ['text-to-image', 'image-to-image'] },
            { id: 'flux', name: 'Flux Pro', description: 'Black Forest Labs高质量图像生成', features: ['text-to-image'] }
        ]
    });
});

export default router;
