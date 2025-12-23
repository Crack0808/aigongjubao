import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const usagePath = path.join(__dirname, '../../data/usage.json');
const pricingPath = path.join(__dirname, '../../data/pricing.json');

export interface UsageRecord {
    id: string;
    userId: string;
    model: string;
    type: 'chat' | 'image' | 'video';
    inputTokens?: number;
    outputTokens?: number;
    imageCount?: number;
    videoSeconds?: number;
    cost: number;
    timestamp: string;
}

interface UsageData {
    records: UsageRecord[];
}

interface PricingConfig {
    chat: Record<string, { inputPer1K: number; outputPer1K: number; currency: string }>;
    image: Record<string, { perImage: number; currency: string }>;
    video: Record<string, { perSecond: number; currency: string }>;
}

function readUsage(): UsageData {
    try {
        const data = fs.readFileSync(usagePath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        return { records: [] };
    }
}

function saveUsage(data: UsageData): void {
    fs.writeFileSync(usagePath, JSON.stringify(data, null, 2));
}

export function getPricing(): PricingConfig {
    try {
        const data = fs.readFileSync(pricingPath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        return {
            chat: {},
            image: {},
            video: {}
        };
    }
}

export function savePricing(config: PricingConfig): void {
    fs.writeFileSync(pricingPath, JSON.stringify(config, null, 2));
}

export function recordChatUsage(
    userId: string,
    model: string,
    inputTokens: number,
    outputTokens: number
): UsageRecord {
    const data = readUsage();
    const pricing = getPricing();

    const modelPricing = pricing.chat[model] || { inputPer1K: 0, outputPer1K: 0 };
    const cost = (inputTokens / 1000) * modelPricing.inputPer1K +
        (outputTokens / 1000) * modelPricing.outputPer1K;

    const record: UsageRecord = {
        id: uuidv4(),
        userId,
        model,
        type: 'chat',
        inputTokens,
        outputTokens,
        cost,
        timestamp: new Date().toISOString()
    };

    data.records.push(record);
    saveUsage(data);
    return record;
}

export function recordImageUsage(
    userId: string,
    model: string,
    imageCount: number = 1
): UsageRecord {
    const data = readUsage();
    const pricing = getPricing();

    const modelPricing = pricing.image[model] || { perImage: 0 };
    const cost = imageCount * modelPricing.perImage;

    const record: UsageRecord = {
        id: uuidv4(),
        userId,
        model,
        type: 'image',
        imageCount,
        cost,
        timestamp: new Date().toISOString()
    };

    data.records.push(record);
    saveUsage(data);
    return record;
}

export function recordVideoUsage(
    userId: string,
    model: string,
    videoSeconds: number = 5
): UsageRecord {
    const data = readUsage();
    const pricing = getPricing();

    const modelPricing = pricing.video[model] || { perSecond: 0 };
    const cost = videoSeconds * modelPricing.perSecond;

    const record: UsageRecord = {
        id: uuidv4(),
        userId,
        model,
        type: 'video',
        videoSeconds,
        cost,
        timestamp: new Date().toISOString()
    };

    data.records.push(record);
    saveUsage(data);
    return record;
}

export function getUsageRecords(filters?: {
    userId?: string;
    model?: string;
    type?: 'chat' | 'image' | 'video';
    startDate?: string;
    endDate?: string;
}): UsageRecord[] {
    const { records } = readUsage();

    return records.filter(record => {
        if (filters?.userId && record.userId !== filters.userId) return false;
        if (filters?.model && record.model !== filters.model) return false;
        if (filters?.type && record.type !== filters.type) return false;
        if (filters?.startDate && record.timestamp < filters.startDate) return false;
        if (filters?.endDate && record.timestamp > filters.endDate) return false;
        return true;
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export interface DashboardStats {
    totalCalls: number;
    totalCost: number;
    activeUsers: number;
    byModel: Record<string, { calls: number; cost: number }>;
    byType: Record<string, { calls: number; cost: number }>;
    byUser: Record<string, { calls: number; cost: number; displayName?: string }>;
    recentRecords: UsageRecord[];
    dailyStats: Array<{ date: string; calls: number; cost: number }>;
}

export function getDashboardStats(days: number = 30): DashboardStats {
    const { records } = readUsage();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const recentRecords = records.filter(r => new Date(r.timestamp) >= startDate);

    const byModel: Record<string, { calls: number; cost: number }> = {};
    const byType: Record<string, { calls: number; cost: number }> = {};
    const byUser: Record<string, { calls: number; cost: number }> = {};
    const dailyMap: Record<string, { calls: number; cost: number }> = {};
    const userSet = new Set<string>();

    recentRecords.forEach(record => {
        // By model
        if (!byModel[record.model]) {
            byModel[record.model] = { calls: 0, cost: 0 };
        }
        byModel[record.model].calls++;
        byModel[record.model].cost += record.cost;

        // By type
        if (!byType[record.type]) {
            byType[record.type] = { calls: 0, cost: 0 };
        }
        byType[record.type].calls++;
        byType[record.type].cost += record.cost;

        // By user
        userSet.add(record.userId);
        if (!byUser[record.userId]) {
            byUser[record.userId] = { calls: 0, cost: 0 };
        }
        byUser[record.userId].calls++;
        byUser[record.userId].cost += record.cost;

        // Daily
        const date = record.timestamp.split('T')[0];
        if (!dailyMap[date]) {
            dailyMap[date] = { calls: 0, cost: 0 };
        }
        dailyMap[date].calls++;
        dailyMap[date].cost += record.cost;
    });

    const dailyStats = Object.entries(dailyMap)
        .map(([date, stats]) => ({ date, ...stats }))
        .sort((a, b) => a.date.localeCompare(b.date));

    return {
        totalCalls: recentRecords.length,
        totalCost: recentRecords.reduce((sum, r) => sum + r.cost, 0),
        activeUsers: userSet.size,
        byModel,
        byType,
        byUser,
        recentRecords: recentRecords.slice(0, 50),
        dailyStats
    };
}

export function getUserUsageStats(userId: string): {
    totalCalls: number;
    totalCost: number;
    byModel: Record<string, { calls: number; cost: number }>;
} {
    const records = getUsageRecords({ userId });

    const byModel: Record<string, { calls: number; cost: number }> = {};

    records.forEach(record => {
        if (!byModel[record.model]) {
            byModel[record.model] = { calls: 0, cost: 0 };
        }
        byModel[record.model].calls++;
        byModel[record.model].cost += record.cost;
    });

    return {
        totalCalls: records.length,
        totalCost: records.reduce((sum, r) => sum + r.cost, 0),
        byModel
    };
}
