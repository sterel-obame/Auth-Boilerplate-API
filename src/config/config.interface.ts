// src/config/config.interface.ts
import { AppConfig } from './interfaces/app-config.interface';
import { DatabaseConfig } from './interfaces/database-config.interface';
import { FrontendUrlConfig } from './interfaces/frontend-url.interface';
import { JwtConfig } from './interfaces/jwt-config.interface';
import { MailConfig } from './interfaces/mail-config.interface';
import { RedisConfig } from './interfaces/redis-config.interface';
import { ThrottleConfig } from './interfaces/throttle-config.interface';

export interface Config {
    app: AppConfig;
    database: DatabaseConfig;
    jwt: JwtConfig;
    mail: MailConfig;
    throttle: ThrottleConfig;
    frontendUrl: FrontendUrlConfig;
    redis: RedisConfig;
}