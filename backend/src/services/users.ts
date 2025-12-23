import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const usersPath = path.join(__dirname, '../../data/users.json');

export interface User {
    id: string;
    username: string;
    password: string;
    displayName: string;
    role: 'user' | 'admin';
    createdAt: string;
    lastLoginAt: string | null;
    status: 'active' | 'disabled';
}

interface UsersData {
    users: User[];
}

function readUsers(): UsersData {
    try {
        const data = fs.readFileSync(usersPath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        return { users: [] };
    }
}

function saveUsers(data: UsersData): void {
    fs.writeFileSync(usersPath, JSON.stringify(data, null, 2));
}

export function getAllUsers(): Omit<User, 'password'>[] {
    const { users } = readUsers();
    return users.map(({ password, ...user }) => user);
}

export function getUserById(id: string): User | null {
    const { users } = readUsers();
    return users.find(u => u.id === id) || null;
}

export function getUserByUsername(username: string): User | null {
    const { users } = readUsers();
    return users.find(u => u.username === username) || null;
}

export async function createUser(
    username: string,
    password: string,
    displayName: string,
    role: 'user' | 'admin' = 'user'
): Promise<Omit<User, 'password'>> {
    const data = readUsers();

    if (data.users.find(u => u.username === username)) {
        throw new Error('用户名已存在');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser: User = {
        id: uuidv4(),
        username,
        password: hashedPassword,
        displayName,
        role,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        status: 'active'
    };

    data.users.push(newUser);
    saveUsers(data);

    const { password: _, ...userWithoutPassword } = newUser;
    return userWithoutPassword;
}

export async function validatePassword(username: string, password: string): Promise<User | null> {
    const user = getUserByUsername(username);
    if (!user || user.status !== 'active') {
        return null;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
        return null;
    }

    // 更新最后登录时间
    const data = readUsers();
    const userIndex = data.users.findIndex(u => u.id === user.id);
    if (userIndex !== -1) {
        data.users[userIndex].lastLoginAt = new Date().toISOString();
        saveUsers(data);
    }

    return user;
}

export async function updateUser(
    id: string,
    updates: Partial<Pick<User, 'displayName' | 'status' | 'role'>>
): Promise<Omit<User, 'password'> | null> {
    const data = readUsers();
    const userIndex = data.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
        return null;
    }

    data.users[userIndex] = { ...data.users[userIndex], ...updates };
    saveUsers(data);

    const { password, ...userWithoutPassword } = data.users[userIndex];
    return userWithoutPassword;
}

export async function resetPassword(id: string, newPassword: string): Promise<boolean> {
    const data = readUsers();
    const userIndex = data.users.findIndex(u => u.id === id);

    if (userIndex === -1) {
        return false;
    }

    data.users[userIndex].password = await bcrypt.hash(newPassword, 10);
    saveUsers(data);
    return true;
}

export async function changePassword(id: string, oldPassword: string, newPassword: string): Promise<boolean> {
    const data = readUsers();
    const user = data.users.find(u => u.id === id);

    if (!user) {
        return false;
    }

    const isValid = await bcrypt.compare(oldPassword, user.password);
    if (!isValid) {
        return false;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    saveUsers(data);
    return true;
}

export function deleteUser(id: string): boolean {
    const data = readUsers();
    const initialLength = data.users.length;
    data.users = data.users.filter(u => u.id !== id);

    if (data.users.length < initialLength) {
        saveUsers(data);
        return true;
    }
    return false;
}

// 初始化默认管理员账号
export async function initDefaultAdmin(): Promise<void> {
    const data = readUsers();
    const adminExists = data.users.some(u => u.role === 'admin');

    if (!adminExists) {
        const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
        data.users.push({
            id: uuidv4(),
            username: process.env.ADMIN_USERNAME || 'admin',
            password: hashedPassword,
            displayName: '超级管理员',
            role: 'admin',
            createdAt: new Date().toISOString(),
            lastLoginAt: null,
            status: 'active'
        });
        saveUsers(data);
    }
}
