import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { getApiKey } from './config';

const STABILITY_API_URL = 'https://api.stability.ai';

export async function textToImage(
    prompt: string,
    negativePrompt: string = '',
    aspectRatio: string = '1:1'
): Promise<string> {
    const apiKey = getApiKey('stability');
    if (!apiKey) {
        throw new Error('Stability AI API密钥未配置');
    }

    const response = await axios.post(
        `${STABILITY_API_URL}/v2beta/stable-image/generate/core`,
        {
            prompt,
            negative_prompt: negativePrompt,
            aspect_ratio: aspectRatio,
            output_format: 'png'
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'image/*'
            },
            responseType: 'arraybuffer'
        }
    );

    // 保存图片到本地
    const filename = `${uuidv4()}.png`;
    const outputPath = path.join(__dirname, '../../output', filename);
    fs.writeFileSync(outputPath, response.data);

    return `/output/${filename}`;
}

export async function imageToImage(
    imageBuffer: Buffer,
    prompt: string,
    strength: number = 0.7
): Promise<string> {
    const apiKey = getApiKey('stability');
    if (!apiKey) {
        throw new Error('Stability AI API密钥未配置');
    }

    const FormData = require('form-data');
    const formData = new FormData();
    formData.append('image', imageBuffer, { filename: 'image.png' });
    formData.append('prompt', prompt);
    formData.append('strength', strength.toString());
    formData.append('output_format', 'png');

    const response = await axios.post(
        `${STABILITY_API_URL}/v2beta/stable-image/generate/sd3`,
        formData,
        {
            headers: {
                ...formData.getHeaders(),
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'image/*'
            },
            responseType: 'arraybuffer'
        }
    );

    const filename = `${uuidv4()}.png`;
    const outputPath = path.join(__dirname, '../../output', filename);
    fs.writeFileSync(outputPath, response.data);

    return `/output/${filename}`;
}
