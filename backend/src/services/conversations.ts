import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const conversationsPath = path.join(__dirname, '../../data/conversations.json');

export interface Message {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

export interface Conversation {
    id: string;
    userId: string;
    model: string;
    title: string;
    messages: Message[];
    createdAt: string;
    updatedAt: string;
}

interface ConversationsData {
    conversations: Conversation[];
}

function readConversations(): ConversationsData {
    try {
        const data = fs.readFileSync(conversationsPath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        return { conversations: [] };
    }
}

function saveConversations(data: ConversationsData): void {
    fs.writeFileSync(conversationsPath, JSON.stringify(data, null, 2));
}

export function getConversationsByUserId(userId: string): Conversation[] {
    const { conversations } = readConversations();
    return conversations
        .filter(c => c.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getConversationById(id: string, userId: string): Conversation | null {
    const { conversations } = readConversations();
    return conversations.find(c => c.id === id && c.userId === userId) || null;
}

export function createConversation(
    userId: string,
    model: string,
    title: string,
    messages: Message[] = []
): Conversation {
    const data = readConversations();

    const newConversation: Conversation = {
        id: uuidv4(),
        userId,
        model,
        title,
        messages,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    data.conversations.push(newConversation);
    saveConversations(data);

    return newConversation;
}

export function updateConversation(
    id: string,
    userId: string,
    updates: Partial<Pick<Conversation, 'title' | 'messages' | 'model'>>
): Conversation | null {
    const data = readConversations();
    const index = data.conversations.findIndex(c => c.id === id && c.userId === userId);

    if (index === -1) {
        return null;
    }

    data.conversations[index] = {
        ...data.conversations[index],
        ...updates,
        updatedAt: new Date().toISOString()
    };

    saveConversations(data);
    return data.conversations[index];
}

export function addMessageToConversation(
    id: string,
    userId: string,
    message: Message
): Conversation | null {
    const data = readConversations();
    const index = data.conversations.findIndex(c => c.id === id && c.userId === userId);

    if (index === -1) {
        return null;
    }

    data.conversations[index].messages.push(message);
    data.conversations[index].updatedAt = new Date().toISOString();

    // 如果是第一条消息，用它作为标题
    if (data.conversations[index].messages.length === 1 && message.role === 'user') {
        data.conversations[index].title = message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '');
    }

    saveConversations(data);
    return data.conversations[index];
}

export function deleteConversation(id: string, userId: string): boolean {
    const data = readConversations();
    const initialLength = data.conversations.length;
    data.conversations = data.conversations.filter(c => !(c.id === id && c.userId === userId));

    if (data.conversations.length < initialLength) {
        saveConversations(data);
        return true;
    }
    return false;
}

export function getConversationStats(userId?: string): { total: number; byModel: Record<string, number> } {
    const { conversations } = readConversations();
    const filtered = userId ? conversations.filter(c => c.userId === userId) : conversations;

    const byModel: Record<string, number> = {};
    filtered.forEach(c => {
        byModel[c.model] = (byModel[c.model] || 0) + 1;
    });

    return {
        total: filtered.length,
        byModel
    };
}
