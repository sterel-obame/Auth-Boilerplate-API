// src/modules/auth/strategies/refresh-jwt.strategy.ts
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@config/config.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { TokenService } from '@modules/token/token.service';
import { ERROR_MESSAGES } from '@app/common/constants/error-messages';

@Injectable()
export class RefreshJwtStrategy extends PassportStrategy(Strategy, 'refresh-jwt') {
    private readonly logger = new Logger(RefreshJwtStrategy.name);
    constructor(
        private readonly configService: ConfigService,
        private readonly tokenService: TokenService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromBodyField('refresh_token'),
            secretOrKey: configService.jwt.refreshSecret,
            passReqToCallback: true,
        });
    }

    async validate(req: any, payload: JwtPayload): Promise<JwtPayload> {
        const refreshToken = req.body.refresh_token;

        if (!refreshToken) {
            this.logger.warn(ERROR_MESSAGES.MISSING_REFRESH_TOKEN);
            throw new UnauthorizedException();
        }

        try {
            // 🔒 Vérification complète : existe + non révoqué + correspond à l'utilisateur
            const isValid = await this.tokenService.isTokenValidForUser(refreshToken, payload.sub);
            if (!isValid) {
                throw new UnauthorizedException(ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
            }
            return payload;
        } catch (error) {
            // 🛡️ En cas d'erreur DB, ne pas révéler d'info → 500 interne, mais 401 pour le client
            if (error instanceof UnauthorizedException) throw error;
            // Loggue l'erreur réelle
            this.logger.error('Erreur DB dans RefreshJwtStrategy:', error);
            throw new UnauthorizedException(ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
        }
    }
}