import fs from 'fs';
import path from 'path';

const configPath = path.join(__dirname, '../../data/config.json');

export interface ApiConfig {
    apiKeys: {
        gemini: string;
        openai: string;
        deepseek: string;
        stability: string;
        runway: string;
        luma: string;
        flux: string;
        replicate: string;
        tavily: string;
    };
    models: {
        chat: string[];
        image: string[];
        video: string[];
    };
}

export function getConfig(): ApiConfig {
    try {
        const data = fs.readFileSync(configPath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        return {
            apiKeys: {
                gemini: '',
                openai: '',
                deepseek: '',
                stability: '',
                runway: '',
                luma: '',
                flux: '',
                replicate: '',
                tavily: ''
            },
            models: {
                chat: ['gemini', 'gpt', 'deepseek'],
                image: ['dalle', 'stability', 'nanobananapro', 'flux'],
                video: ['runway', 'luma', 'nanobananapro', 'sora', 'minimax', 'kling']
            }
        };
    }
}

export function saveConfig(config: ApiConfig): void {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

export function getApiKey(provider: keyof ApiConfig['apiKeys']): string {
    const config = getConfig();
    return config.apiKeys[provider] || '';
}
