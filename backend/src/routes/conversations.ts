import { Router } from 'express';
import {
    getConversationsByUserId,
    getConversationById,
    createConversation,
    updateConversation,
    deleteConversation,
    addMessageToConversation
} from '../services/conversations';
import { userAuthMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 所有对话接口需要登录
router.use(userAuthMiddleware);

// 获取当前用户的所有对话
router.get('/', (req: UserAuthRequest, res) => {
    try {
        const conversations = getConversationsByUserId(req.user!.id);
        // 返回精简版本，不包含完整消息
        const summaries = conversations.map(c => ({
            id: c.id,
            model: c.model,
            title: c.title,
            messageCount: c.messages.length,
            createdAt: c.createdAt,
            updatedAt: c.updatedAt
        }));
        res.json({ conversations: summaries });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取特定对话详情
router.get('/:id', (req: UserAuthRequest, res) => {
    try {
        const conversation = getConversationById(req.params.id, req.user!.id);

        if (!conversation) {
            return res.status(404).json({ error: '对话不存在' });
        }

        res.json({ conversation });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 创建新对话
router.post('/', (req: UserAuthRequest, res) => {
    try {
        const { model, title = '新对话', messages = [] } = req.body;

        if (!model) {
            return res.status(400).json({ error: '请指定模型' });
        }

        const conversation = createConversation(req.user!.id, model, title, messages);
        res.status(201).json({ conversation });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 更新对话（添加消息）
router.put('/:id', (req: UserAuthRequest, res) => {
    try {
        const { title, messages, model } = req.body;

        const conversation = updateConversation(req.params.id, req.user!.id, { title, messages, model });

        if (!conversation) {
            return res.status(404).json({ error: '对话不存在' });
        }

        res.json({ conversation });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 添加消息到对话
router.post('/:id/messages', (req: UserAuthRequest, res) => {
    try {
        const { role, content } = req.body;

        if (!role || !content) {
            return res.status(400).json({ error: '消息内容不完整' });
        }

        const message = {
            role,
            content,
            timestamp: new Date().toISOString()
        };

        const conversation = addMessageToConversation(req.params.id, req.user!.id, message);

        if (!conversation) {
            return res.status(404).json({ error: '对话不存在' });
        }

        res.json({ conversation });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 删除对话
router.delete('/:id', (req: UserAuthRequest, res) => {
    try {
        const success = deleteConversation(req.params.id, req.user!.id);

        if (!success) {
            return res.status(404).json({ error: '对话不存在' });
        }

        res.json({ message: '对话已删除' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
