// src/config/config.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { Config } from './config.interface';
import { config } from 'winston';

@Injectable()
export class ConfigService {
    constructor(private readonly nestConfigService: NestConfigService) {}

    get app(): Config['app'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "app" manquante ou invalide');
        }
        return (config as Config).app;
    }

    get database(): Config['database'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "database" manquante ou invalide');
        }
        return (config as Config).database;
    }

    get jwt(): Config['jwt'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "jwt" manquante ou invalide');
        }
        return (config as Config).jwt;
    }

    get mail(): Config['mail'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "mail" manquante ou invalide');
        }
        return (config as Config).mail;
    }

    get throttle(): Config['throttle'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "throttle" manquante ou invalide');
        }
        return (config as Config).throttle;
    }

    get frontendUrl(): Config['frontendUrl'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "frontendUrl" manquante ou invalide');
        }
        return (config as Config).frontendUrl;
    }

    get redis(): Config['redis'] {
        const config = this.nestConfigService.get('config', { infer: true });
        if (!config || typeof config !== 'object') {
            throw new Error('Configuration "redis" manquante ou invalide');
        }
        return (config as Config).redis;
    }
}
