import { getApiKey } from './config';

interface SearchResult {
    title: string;
    url: string;
    content: string;
    score: number;
}

interface TavilyResponse {
    results: SearchResult[];
    query: string;
}

/**
 * 使用 Tavily API 进行网络搜索
 * @param query 搜索查询
 * @returns 搜索结果
 */
export async function webSearch(query: string): Promise<SearchResult[]> {
    const apiKey = getApiKey('tavily');
    if (!apiKey) {
        throw new Error('Tavily API密钥未配置，请在管理后台设置');
    }

    try {
        const response = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                api_key: apiKey,
                query: query,
                search_depth: 'basic',  // 'basic' 或 'advanced'
                include_answer: true,
                include_raw_content: false,
                max_results: 5,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json() as { detail?: string };
            throw new Error(errorData.detail || `搜索失败: ${response.status}`);
        }

        const data = await response.json() as TavilyResponse;

        console.log(`[Tavily] 搜索 "${query}" 返回 ${data.results?.length || 0} 条结果`);

        return data.results || [];
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        console.error('[Tavily] 搜索错误:', errorMessage);
        throw new Error(`网络搜索失败: ${errorMessage}`);
    }
}

/**
 * 格式化搜索结果为适合 LLM 的文本
 */
export function formatSearchResults(results: SearchResult[]): string {
    if (!results || results.length === 0) {
        return '没有找到相关搜索结果。';
    }

    let formatted = '以下是网络搜索结果：\n\n';

    results.forEach((result, index) => {
        formatted += `${index + 1}. **${result.title}**\n`;
        formatted += `   来源: ${result.url}\n`;
        formatted += `   ${result.content}\n\n`;
    });

    return formatted;
}
