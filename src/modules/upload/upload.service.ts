import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@config/config.service';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

@Injectable()
export class UploadService {
    private uploadPath: string;

    constructor(private configService: ConfigService) {
        this.uploadPath = path.join(process.cwd(), 'uploads', 'avatars');
        // ⚡ Crée le dossier si inexistant
        if (!fs.existsSync(this.uploadPath)) {
            fs.mkdirSync(this.uploadPath, { recursive: true });
        }
    }

    generateFileName(originalName: string): string {
        const ext = path.extname(originalName);
        const randomName = crypto.randomBytes(16).toString('hex');
        return `${randomName}${ext}`;
    }

    getAvatarUrl(filename: string): string {
        return `${process.env.APP_URL || 'http://localhost:3000'}/uploads/avatars/${filename}`;
    }

    deleteAvatar(filename: string): void {
        const filePath = path.join(this.uploadPath, filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
}