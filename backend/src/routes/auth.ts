import { Router } from 'express';
import { validatePassword, changePassword, getUserById } from '../services/users';
import { generateUserToken, userAuthMiddleware, UserAuthRequest } from '../middleware/userAuth';

const router = Router();

// 用户登录
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: '请输入用户名和密码' });
        }

        const user = await validatePassword(username, password);

        if (!user) {
            return res.status(401).json({ error: '用户名或密码错误' });
        }

        const { password: _, ...userWithoutPassword } = user;
        const token = generateUserToken(userWithoutPassword);

        res.json({
            token,
            user: userWithoutPassword
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 获取当前用户信息
router.get('/me', userAuthMiddleware, (req: UserAuthRequest, res) => {
    res.json({ user: req.user });
});

// 验证Token
router.get('/verify', userAuthMiddleware, (req: UserAuthRequest, res) => {
    res.json({ valid: true, user: req.user });
});

// 用户修改密码
router.post('/change-password', userAuthMiddleware, async (req: UserAuthRequest, res) => {
    try {
        const { oldPassword, newPassword } = req.body;

        if (!oldPassword || !newPassword) {
            return res.status(400).json({ error: '请输入旧密码和新密码' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: '新密码长度不能少于6位' });
        }

        const success = await changePassword(req.user!.id, oldPassword, newPassword);

        if (!success) {
            return res.status(400).json({ error: '旧密码不正确' });
        }

        res.json({ message: '密码修改成功' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 登出（前端清除token即可，这里只是确认接口）
router.post('/logout', (req, res) => {
    res.json({ message: '登出成功' });
});

export default router;
