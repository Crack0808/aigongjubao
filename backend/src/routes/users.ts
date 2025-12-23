import { Router } from 'express';
import {
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    resetPassword,
    getUserById
} from '../services/users';
import { userAuthMiddleware, adminMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 所有用户管理接口需要管理员权限
router.use(userAuthMiddleware, adminMiddleware);

// 获取所有用户
router.get('/', (req: UserAuthRequest, res) => {
    try {
        const users = getAllUsers();
        res.json({ users });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取单个用户
router.get('/:id', (req: UserAuthRequest, res) => {
    try {
        const user = getUserById(req.params.id);
        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }
        const { password, ...userWithoutPassword } = user;
        res.json({ user: userWithoutPassword });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 创建新用户
router.post('/', async (req: UserAuthRequest, res) => {
    try {
        const { username, password, displayName, role = 'user' } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: '请输入用户名和密码' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: '密码长度不能少于6位' });
        }

        const user = await createUser(username, password, displayName || username, role);
        res.status(201).json({ user, message: '用户创建成功' });
    } catch (error: any) {
        res.status(400).json({ error: error.message });
    }
});

// 更新用户
router.put('/:id', async (req: UserAuthRequest, res) => {
    try {
        const { displayName, status, role } = req.body;

        // 不能修改自己的角色和状态
        if (req.params.id === req.user!.id && (status || role)) {
            return res.status(400).json({ error: '不能修改自己的角色或状态' });
        }

        const user = await updateUser(req.params.id, { displayName, status, role });

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        res.json({ user, message: '用户信息已更新' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 删除用户
router.delete('/:id', (req: UserAuthRequest, res) => {
    try {
        // 不能删除自己
        if (req.params.id === req.user!.id) {
            return res.status(400).json({ error: '不能删除自己的账号' });
        }

        const success = deleteUser(req.params.id);

        if (!success) {
            return res.status(404).json({ error: '用户不存在' });
        }

        res.json({ message: '用户已删除' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 重置用户密码
router.post('/:id/reset-password', async (req: UserAuthRequest, res) => {
    try {
        const { newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ error: '新密码长度不能少于6位' });
        }

        const success = await resetPassword(req.params.id, newPassword);

        if (!success) {
            return res.status(404).json({ error: '用户不存在' });
        }

        res.json({ message: '密码已重置' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
