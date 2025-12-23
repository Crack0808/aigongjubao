import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { getApiKey } from './config';

const RUNWAY_API_URL = 'https://api.dev.runwayml.com/v1';

interface RunwayTaskResponse {
    id: string;
    status: string;
    output?: string[];
}

export async function textToVideo(prompt: string, duration: number = 5): Promise<{ taskId: string }> {
    const apiKey = getApiKey('runway');
    if (!apiKey) {
        throw new Error('Runway API密钥未配置');
    }

    const response = await axios.post(
        `${RUNWAY_API_URL}/image_to_video`,
        {
            promptText: prompt,
            model: 'gen3a_turbo',
            duration
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'X-Runway-Version': '2024-11-06'
            }
        }
    );

    return { taskId: response.data.id };
}

export async function imageToVideo(
    imageUrl: string,
    prompt: string,
    duration: number = 5
): Promise<{ taskId: string }> {
    const apiKey = getApiKey('runway');
    if (!apiKey) {
        throw new Error('Runway API密钥未配置');
    }

    const response = await axios.post(
        `${RUNWAY_API_URL}/image_to_video`,
        {
            promptImage: imageUrl,
            promptText: prompt,
            model: 'gen3a_turbo',
            duration
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'X-Runway-Version': '2024-11-06'
            }
        }
    );

    return { taskId: response.data.id };
}

export async function getVideoTaskStatus(taskId: string): Promise<RunwayTaskResponse> {
    const apiKey = getApiKey('runway');
    if (!apiKey) {
        throw new Error('Runway API密钥未配置');
    }

    const response = await axios.get(
        `${RUNWAY_API_URL}/tasks/${taskId}`,
        {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'X-Runway-Version': '2024-11-06'
            }
        }
    );

    return response.data;
}

export async function downloadVideo(videoUrl: string): Promise<string> {
    const response = await axios.get(videoUrl, { responseType: 'arraybuffer' });

    const filename = `${uuidv4()}.mp4`;
    const outputPath = path.join(__dirname, '../../output', filename);
    fs.writeFileSync(outputPath, response.data);

    return `/output/${filename}`;
}
