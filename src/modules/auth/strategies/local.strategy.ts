// src/modules/auth/strategies/local.strategy.ts
import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service'; // ← On le créera à l’étape 6 — pour l’instant, on le mock
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { ERROR_MESSAGES } from '@app/common/constants/error-messages';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
    constructor(private readonly authService: AuthService) {
        super({
            usernameField: 'email', // ← Passport utilise "username" par défaut → on le remplace par "email"
            passwordField: 'password',
        });
    }

    async validate(email: string, password: string): Promise<JwtPayload> {
        // 🔑 Normalise l'email (minuscules)
        const normalizedEmail = email.toLowerCase().trim();
        const user = await this.authService.validateUser(normalizedEmail, password);
        if (!user) {
            throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
        }
        
        // ❌ Ne jamais distinguer "email inconnu" vs "non vérifié"
        if (!user || !user.isEmailVerified) {
            // ⚠️ Même erreur dans les deux cas
            throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
        }
        return user;
    }
}