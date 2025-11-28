// src/modules/auth/strategies/jwt.strategy.ts
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@config/config.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { RedisService } from '@app/modules/redis/redis.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        private readonly configService: ConfigService,
        private readonly redisService: RedisService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: configService.jwt.secret,
        });
    }

    async validate(payload: JwtPayload & { jti?: string }): Promise<JwtPayload> {
        const { jti } = payload;

        // 🔒 Vérifie si l'access token est révoqué
        if (jti && this.redisService.isRedisAvailable()) {
            const isRevoked = await this.redisService.exists(`revoked:access:${jti}`);
            if (isRevoked) {
                throw new UnauthorizedException('Token révoqué');
            }
        }

        return payload;
    }
}