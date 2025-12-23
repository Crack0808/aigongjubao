import { Router, Response } from 'express';
import { chatWithGemini, streamChatWithGemini, GEMINI_MODELS } from '../services/gemini';
import { chatWithGPT, streamChatWithGPT } from '../services/openai';
import { chatWithDeepSeek, streamChatWithDeepSeek, DEEPSEEK_MODELS } from '../services/deepseek';
import { recordChatUsage } from '../services/usage';
import { userAuthMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 所有聊天接口需要登录
router.use(userAuthMiddleware);

interface ChatRequest {
    messages: { role: string; content: string }[];
    stream?: boolean;
}

// 估算token数量（简化版）
function estimateTokens(text: string): number {
    // 粗略估算：英文约4字符一个token，中文约2字符一个token
    const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
    const otherChars = text.length - chineseChars;
    return Math.ceil(chineseChars / 2 + otherChars / 4);
}

// Gemini 聊天
router.post('/gemini', async (req: UserAuthRequest, res) => {
    try {
        const { messages, stream, model = 'gemini-3-flash-preview' } = req.body as ChatRequest & { model?: string };

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({ error: '消息格式错误' });
        }

        const inputTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
        let outputContent = '';

        if (stream) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');

            await streamChatWithGemini(messages, (chunk) => {
                outputContent += chunk;
                res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
            }, model);
            res.write('data: [DONE]\n\n');
            res.end();
        } else {
            outputContent = await chatWithGemini(messages, model);
            res.json({ content: outputContent });
        }

        // 记录使用量 - 使用具体模型名称
        const outputTokens = estimateTokens(outputContent);
        recordChatUsage(req.user!.id, model, inputTokens, outputTokens);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// GPT 聊天
router.post('/gpt', async (req: UserAuthRequest, res) => {
    try {
        const { messages, stream, model = 'gpt-4o' } = req.body as ChatRequest & { model?: string };

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({ error: '消息格式错误' });
        }

        const inputTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
        let outputContent = '';

        if (stream) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');

            await streamChatWithGPT(messages, (chunk) => {
                outputContent += chunk;
                res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
            }, model);
            res.write('data: [DONE]\n\n');
            res.end();
        } else {
            outputContent = await chatWithGPT(messages, model);
            res.json({ content: outputContent });
        }

        // 记录使用量 - 使用具体模型名称
        const outputTokens = estimateTokens(outputContent);
        recordChatUsage(req.user!.id, model, inputTokens, outputTokens);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// DeepSeek 聊天
router.post('/deepseek', async (req: UserAuthRequest, res) => {
    try {
        const { messages, stream, model = 'deepseek-chat' } = req.body as ChatRequest & { model?: string };

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({ error: '消息格式错误' });
        }

        const inputTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
        let outputContent = '';

        if (stream) {
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');

            await streamChatWithDeepSeek(messages, (chunk) => {
                outputContent += chunk;
                res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
            }, model);
            res.write('data: [DONE]\n\n');
            res.end();
        } else {
            outputContent = await chatWithDeepSeek(messages, model);
            res.json({ content: outputContent });
        }

        // 记录使用量
        const outputTokens = estimateTokens(outputContent);
        recordChatUsage(req.user!.id, model, inputTokens, outputTokens);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取可用的聊天模型列表
router.get('/models', (req, res) => {
    res.json({
        models: [
            { id: 'gemini', name: 'Google Gemini', description: 'Google最新AI模型，响应快速', subModels: GEMINI_MODELS },
            { id: 'gpt', name: 'GPT-5.2', description: 'OpenAI最新最强模型' },
            { id: 'deepseek', name: 'DeepSeek', description: '国产高性能AI模型', subModels: DEEPSEEK_MODELS }
        ]
    });
});

// 获取 Gemini 可用模型列表
router.get('/gemini/models', (req, res) => {
    res.json({ models: GEMINI_MODELS });
});

export default router;
