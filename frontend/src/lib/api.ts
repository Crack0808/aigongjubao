const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function getAuthToken(): string | null {
    if (typeof window !== 'undefined') {
        // 优先使用用户token，如果没有则使用管理员token
        return localStorage.getItem('user_token') || localStorage.getItem('admin_token');
    }
    return null;
}

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
    const url = `${API_BASE_URL}${endpoint}`;

    const defaultHeaders: HeadersInit = {
        'Content-Type': 'application/json',
    };

    // 获取存储的token
    const token = getAuthToken();
    if (token) {
        (defaultHeaders as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers,
        },
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: '请求失败' }));
        throw new Error(error.error || '请求失败');
    }

    return response.json();
}

export async function fetchStream(
    endpoint: string,
    body: object,
    onChunk: (chunk: string) => void
): Promise<void> {
    const url = `${API_BASE_URL}${endpoint}`;

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };

    const token = getAuthToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...body, stream: true }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: '请求失败' }));
        throw new Error(error.error || '请求失败');
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) return;

    let buffer = '';  // 用于处理跨 chunk 的不完整数据

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // 使用 stream: true 来正确处理 UTF-8 多字节序列
        buffer += decoder.decode(value, { stream: true });

        // 按换行符分割，保留未完成的行
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';  // 最后一个（可能不完整）留到下次处理

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            if (trimmedLine.startsWith('data: ')) {
                const data = trimmedLine.substring(6);
                if (data === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.content) {
                        onChunk(parsed.content);
                    }
                } catch (e) {
                    // 忽略解析错误
                }
            }
        }
    }

    // 处理最后剩余的数据
    if (buffer.trim()) {
        const trimmedLine = buffer.trim();
        if (trimmedLine.startsWith('data: ')) {
            const data = trimmedLine.substring(6);
            if (data !== '[DONE]') {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.content) {
                        onChunk(parsed.content);
                    }
                } catch (e) {
                    // 忽略解析错误
                }
            }
        }
    }
}

export async function uploadFile(endpoint: string, file: File, additionalData?: Record<string, string>) {
    const url = `${API_BASE_URL}${endpoint}`;
    const formData = new FormData();
    formData.append('image', file);

    if (additionalData) {
        Object.entries(additionalData).forEach(([key, value]) => {
            formData.append(key, value);
        });
    }

    const headers: Record<string, string> = {};
    const token = getAuthToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: '上传失败' }));
        throw new Error(error.error || '上传失败');
    }

    return response.json();
}

export { API_BASE_URL };
