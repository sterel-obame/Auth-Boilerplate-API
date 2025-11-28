// src/config/configuration.ts
import { registerAs } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { EnvValidationDto } from './dto/env-validation.dto';
import { Config } from './config.interface';

export default registerAs('config', (): Config => {
    // 1. Valider les variables d'environnement
    const validatedEnv = plainToInstance(EnvValidationDto, process.env, {
        enableImplicitConversion: true,
    });

    const errors = validateSync(validatedEnv, {
        skipMissingProperties: false,
    });

    if (errors.length > 0) {
        console.error('❌ Erreurs de configuration détectées :');
        errors.forEach((err) => {
            console.error(`   → ${Object.values(err.constraints || {}).join(', ')}`);
        });
        process.exit(1); // ⛔ Empêche le démarrage
    }

    // 2. Retourner la config typée
    return {
        app: {
            env: validatedEnv.NODE_ENV,
            port: validatedEnv.APP_PORT,
        },
        database: {
            uri: validatedEnv.MONGODB_URI,
        },
        jwt: {
            secret: validatedEnv.JWT_SECRET,
            refreshSecret: validatedEnv.JWT_REFRESH_SECRET,
            accessExpiration: validatedEnv.JWT_ACCESS_EXPIRATION,
            refreshExpiration: validatedEnv.JWT_REFRESH_EXPIRATION,
        },
        mail: {
            host: validatedEnv.MAIL_HOST,
            port: validatedEnv.MAIL_PORT,
            user: validatedEnv.MAIL_USER,
            password: validatedEnv.MAIL_PASSWORD,
            from: validatedEnv.MAIL_FROM,
        },
        throttle: {
            ttl: validatedEnv.THROTTLE_TTL,
            limit: validatedEnv.THROTTLE_LIMIT,
        },

        frontendUrl: {
            url: validatedEnv.FRONTEND_URL,
        },

        redis: {
            host: validatedEnv.REDIS_HOST || 'localhost',
            port: validatedEnv.REDIS_PORT || 6379,
            password: validatedEnv.REDIS_PASSWORD || '',
        },
    };
});