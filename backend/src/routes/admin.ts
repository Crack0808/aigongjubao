import { Router } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { generateToken, authMiddleware, adminOnly, AuthRequest } from '../middleware/auth';

const router = Router();

// 管理员数据文件路径
const adminDataPath = path.join(__dirname, '../../data/admin.json');

interface AdminData {
    username: string;
    passwordHash: string;
    role: string;
}

// 初始化管理员账号
function initAdmin(): AdminData {
    const dataDir = path.dirname(adminDataPath);
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    if (!fs.existsSync(adminDataPath)) {
        const defaultPassword = process.env.ADMIN_PASSWORD || 'admin123';
        const passwordHash = bcrypt.hashSync(defaultPassword, 10);
        const adminData: AdminData = {
            username: process.env.ADMIN_USERNAME || 'admin',
            passwordHash,
            role: 'admin'
        };
        fs.writeFileSync(adminDataPath, JSON.stringify(adminData, null, 2));
        return adminData;
    }

    return JSON.parse(fs.readFileSync(adminDataPath, 'utf-8'));
}

// 管理员登录
router.post('/login', (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: '请输入用户名和密码' });
        }

        const adminData = initAdmin();

        if (username !== adminData.username) {
            return res.status(401).json({ error: '用户名或密码错误' });
        }

        const isValidPassword = bcrypt.compareSync(password, adminData.passwordHash);
        if (!isValidPassword) {
            return res.status(401).json({ error: '用户名或密码错误' });
        }

        const token = generateToken(username, adminData.role);
        res.json({
            token,
            user: {
                username: adminData.username,
                role: adminData.role
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 修改密码 (需要认证)
router.post('/change-password', authMiddleware, adminOnly, (req: AuthRequest, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: '请输入当前密码和新密码' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: '新密码长度至少6位' });
        }

        const adminData = initAdmin();

        const isValidPassword = bcrypt.compareSync(currentPassword, adminData.passwordHash);
        if (!isValidPassword) {
            return res.status(401).json({ error: '当前密码错误' });
        }

        adminData.passwordHash = bcrypt.hashSync(newPassword, 10);
        fs.writeFileSync(adminDataPath, JSON.stringify(adminData, null, 2));

        res.json({ message: '密码修改成功' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// 验证Token
router.get('/verify', authMiddleware, (req: AuthRequest, res) => {
    res.json({
        valid: true,
        user: req.user
    });
});

export default router;
