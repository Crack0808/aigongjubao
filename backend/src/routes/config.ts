import { Router } from 'express';
import { getConfig, saveConfig, ApiConfig } from '../services/config';
import { userAuthMiddleware, adminMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 获取配置 (需要管理员权限)
router.get('/', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const config = getConfig();

        // 隐藏API密钥的部分内容
        const maskedConfig = {
            ...config,
            apiKeys: Object.fromEntries(
                Object.entries(config.apiKeys).map(([key, value]) => [
                    key,
                    value ? `${value.substring(0, 8)}...${value.substring(value.length - 4)}` : ''
                ])
            )
        };

        res.json(maskedConfig);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 更新API密钥 (需要管理员权限)
router.post('/api-keys', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const { provider, apiKey } = req.body;

        if (!provider) {
            return res.status(400).json({ error: '请指定提供商' });
        }

        const config = getConfig();

        const validProviders = ['gemini', 'openai', 'deepseek', 'stability', 'runway', 'luma', 'flux', 'replicate', 'tavily'];
        if (!validProviders.includes(provider)) {
            return res.status(400).json({ error: '无效的提供商' });
        }

        config.apiKeys[provider as keyof ApiConfig['apiKeys']] = apiKey || '';
        saveConfig(config);

        res.json({ message: `${provider} API密钥已更新` });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 批量更新API密钥
router.post('/api-keys/batch', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const { apiKeys } = req.body;

        if (!apiKeys || typeof apiKeys !== 'object') {
            return res.status(400).json({ error: '请提供API密钥配置' });
        }

        const config = getConfig();

        const validProviders = ['gemini', 'openai', 'deepseek', 'stability', 'runway', 'luma', 'flux', 'replicate', 'tavily'];
        for (const [provider, key] of Object.entries(apiKeys)) {
            if (validProviders.includes(provider)) {
                config.apiKeys[provider as keyof ApiConfig['apiKeys']] = key as string || '';
            }
        }

        saveConfig(config);

        res.json({ message: 'API密钥已批量更新' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 更新启用的模型
router.post('/models', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const { models } = req.body;

        if (!models || typeof models !== 'object') {
            return res.status(400).json({ error: '请提供模型配置' });
        }

        const config = getConfig();
        config.models = { ...config.models, ...models };
        saveConfig(config);

        res.json({ message: '模型配置已更新' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取API密钥状态 (只返回是否配置，不返回密钥内容)
router.get('/status', (req, res) => {
    try {
        const config = getConfig();

        const status = {
            apiKeys: Object.fromEntries(
                Object.entries(config.apiKeys).map(([key, value]) => [
                    key,
                    !!value
                ])
            ),
            models: config.models
        };

        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
