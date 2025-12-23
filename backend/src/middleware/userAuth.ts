import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getUserById, User } from '../services/users';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export interface UserAuthRequest extends Request {
    user?: Omit<User, 'password'>;
}

export function generateUserToken(user: Omit<User, 'password'>): string {
    return jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

export function userAuthMiddleware(req: UserAuthRequest, res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: '未登录' });
        return;
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; username: string; role: string };
        const user = getUserById(decoded.id);

        if (!user || user.status !== 'active') {
            res.status(401).json({ error: '用户不存在或已被禁用' });
            return;
        }

        const { password, ...userWithoutPassword } = user;
        req.user = userWithoutPassword;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Token无效或已过期' });
    }
}

export function adminMiddleware(req: UserAuthRequest, res: Response, next: NextFunction): void {
    if (!req.user || req.user.role !== 'admin') {
        res.status(403).json({ error: '需要管理员权限' });
        return;
    }
    next();
}
