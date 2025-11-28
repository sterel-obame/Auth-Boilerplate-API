import { ERROR_MESSAGES } from '@app/common/constants/error-messages';
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@config/config.service';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit {
    private client: Redis;
    private readonly logger = new Logger(RedisService.name);
    private isAvailable = false;

    constructor(private configService: ConfigService) {}

    async onModuleInit() {
        const redisConfig = this.configService.redis;
        if (!redisConfig.host) {
            this.logger.warn(ERROR_MESSAGES.REDIS_NOT_CONFIGURED);
            return;
        }

        try {
            this.client = new Redis({
                host: redisConfig.host,
                port: redisConfig.port,
                password: redisConfig.password || undefined,
                retryStrategy: (times) => {
                    if (times > 3) {
                        this.logger.error(ERROR_MESSAGES.REDIS_CONNECTION_FAILED);
                        return null;
                    }
                    return Math.min(times * 50, 2000);
                },
            });

            await this.client.ping();
            this.isAvailable = true;
            this.logger.log(ERROR_MESSAGES.REDIS_CONNECTED);
        } catch (error) {
            this.logger.error(ERROR_MESSAGES.REDIS_CONNECTION_FAILED, error.stack);
        }
    }

    isRedisAvailable(): boolean {
        return this.isAvailable;
    }

    async set(key: string, value: string, ttl: number): Promise<void> {
        if (!this.isAvailable) return;
        await this.client.set(key, value, 'EX', ttl);
    }

    async get(key: string): Promise<string | null> {
        if (!this.isAvailable) return null;
        return this.client.get(key);
    }

    async del(key: string): Promise<void> {
        if (!this.isAvailable) return;
        await this.client.del(key);
    }

    async exists(key: string): Promise<boolean> {
        if (!this.isAvailable) return false;
        const result = await this.client.exists(key);
        return result === 1;
    }
}