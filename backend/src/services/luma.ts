import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { getApiKey } from './config';

const LUMA_API_URL = 'https://api.lumalabs.ai/dream-machine/v1';

interface LumaGenerationResponse {
    id: string;
    state: string;
    assets?: {
        video?: string;
    };
}

export async function textToVideoLuma(prompt: string): Promise<{ generationId: string }> {
    const apiKey = getApiKey('luma');
    if (!apiKey) {
        throw new Error('Luma API密钥未配置');
    }

    const response = await axios.post(
        `${LUMA_API_URL}/generations`,
        {
            prompt,
            aspect_ratio: '16:9',
            loop: false
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            }
        }
    );

    return { generationId: response.data.id };
}

export async function imageToVideoLuma(
    imageUrl: string,
    prompt: string
): Promise<{ generationId: string }> {
    const apiKey = getApiKey('luma');
    if (!apiKey) {
        throw new Error('Luma API密钥未配置');
    }

    const response = await axios.post(
        `${LUMA_API_URL}/generations`,
        {
            prompt,
            keyframes: {
                frame0: {
                    type: 'image',
                    url: imageUrl
                }
            },
            aspect_ratio: '16:9',
            loop: false
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            }
        }
    );

    return { generationId: response.data.id };
}

export async function getLumaGenerationStatus(generationId: string): Promise<LumaGenerationResponse> {
    const apiKey = getApiKey('luma');
    if (!apiKey) {
        throw new Error('Luma API密钥未配置');
    }

    const response = await axios.get(
        `${LUMA_API_URL}/generations/${generationId}`,
        {
            headers: {
                'Authorization': `Bearer ${apiKey}`
            }
        }
    );

    return response.data;
}

export async function downloadLumaVideo(videoUrl: string): Promise<string> {
    const response = await axios.get(videoUrl, { responseType: 'arraybuffer' });

    const filename = `${uuidv4()}.mp4`;
    const outputPath = path.join(__dirname, '../../output', filename);
    fs.writeFileSync(outputPath, response.data);

    return `/output/${filename}`;
}
