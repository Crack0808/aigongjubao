import { Router } from 'express';
import {
    getDashboardStats,
    getUsageRecords,
    getUserUsageStats,
    getPricing,
    savePricing
} from '../services/usage';
import { getAllUsers } from '../services/users';
import { userAuthMiddleware, adminMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 仪表盘数据（管理员）
router.get('/dashboard', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const days = parseInt(req.query.days as string) || 30;
        const stats = getDashboardStats(days);

        // 补充用户显示名称
        const users = getAllUsers();
        const userMap = new Map(users.map(u => [u.id, u.displayName]));

        Object.keys(stats.byUser).forEach(userId => {
            stats.byUser[userId].displayName = userMap.get(userId) || '未知用户';
        });

        res.json(stats);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 详细使用记录（管理员）
router.get('/usage', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const { userId, model, type, startDate, endDate } = req.query;

        const records = getUsageRecords({
            userId: userId as string,
            model: model as string,
            type: type as 'chat' | 'image' | 'video',
            startDate: startDate as string,
            endDate: endDate as string
        });

        res.json({ records });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 当前用户的使用统计
router.get('/my-usage', userAuthMiddleware, (req: UserAuthRequest, res) => {
    try {
        const stats = getUserUsageStats(req.user!.id);
        res.json(stats);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取计价规则
router.get('/pricing', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const pricing = getPricing();
        res.json(pricing);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 更新计价规则（管理员）
router.put('/pricing', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const { chat, image, video } = req.body;

        const currentPricing = getPricing();
        const newPricing = {
            chat: { ...currentPricing.chat, ...chat },
            image: { ...currentPricing.image, ...image },
            video: { ...currentPricing.video, ...video }
        };

        savePricing(newPricing);
        res.json({ message: '计价规则已更新', pricing: newPricing });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 按用户统计（管理员）
router.get('/by-user', userAuthMiddleware, adminMiddleware, (req: UserAuthRequest, res) => {
    try {
        const users = getAllUsers();
        const userStats = users.map(user => {
            const stats = getUserUsageStats(user.id);
            return {
                userId: user.id,
                username: user.username,
                displayName: user.displayName,
                ...stats
            };
        });

        res.json({ users: userStats });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
