// src/modules/token/token.service.ts
import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Token, TokenDocument } from './schemas/token.schema';
import { RedisService } from '@modules/redis/redis.service';

@Injectable()
export class TokenService {
    private readonly logger = new Logger(TokenService.name); // ← Pour logger les erreurs
    constructor(
        @InjectModel(Token.name) private tokenModel: Model<TokenDocument>,
        private readonly redisService: RedisService,
    ) {}

    async createToken(token: string, userId: string, jti?: string): Promise<TokenDocument> {
        // ⚡ Stocke dans Redis (TTL = 7 jours)
        if (this.redisService.isRedisAvailable()) {
            await this.redisService.set(`token:refresh:${token}`, userId, 604800); // 7j en secondes
        }
        
        const newToken = new this.tokenModel({ token, userId, jti });
        return newToken.save();
    }

    // ✅  Méthode : vérifie existence, non-révocation, et appartenance
    async isTokenValidForUser(token: string, userId: string): Promise<boolean> {
        // 🔒 1. Vérifie si le token est révoqué (dans Redis)
        if (this.redisService.isRedisAvailable()) {
            const isRevoked = await this.redisService.exists(`revoked:refresh:${token}`);
            if (isRevoked) {
                return false; // ⚠️ Révoqué = invalide
            }
        }

        // 🔒 2. Vérifie si le token est révoqué (dans MongoDB)
        const revokedToken = await this.tokenModel.findOne({ token, isRevoked: true }).exec();
        if (revokedToken) {
            return false; // ⚠️ Révoqué = invalide
        }

        // 🔒 3. Vérifie que le token existe ET appartient à l'utilisateur
        const validToken = await this.tokenModel.findOne({ token, userId, isRevoked: false }).exec();
        return !!validToken; // ✅ Valide seulement s'il existe et n'est pas révoqué
    }

    // token.service.ts
    async revokeToken(token: string, userId: string): Promise<void> {
        if (this.redisService.isRedisAvailable()) {
            // Stocke la révocation avec TTL (ex: 1h)
            await this.redisService.set(`revoked:refresh:${token}`, '1', 3600);
        }
        // 🔒 Vérifie que le token appartient à l'utilisateur
        await this.tokenModel.updateOne(
            { token, userId }, // ← Filtrer par userId
            { isRevoked: true }
        ).exec();
    }

    /**
     * Révoque un access token via son jti (JWT ID).
     * TTL = durée de validité de l'access token (ex: 15 min)
     */
    async revokeAccessToken(jti: string, ttl: number = 900): Promise<void> {
        if (this.redisService.isRedisAvailable()) {
            await this.redisService.set(`revoked:access:${jti}`, '1', ttl);
        }
    }

    async revokeAllUserTokens(userId: string): Promise<void> {
        try {
            await this.tokenModel.updateMany({ userId }, { isRevoked: true }).exec();
        } catch (error) {
            this.logger.error('Erreur révocation tokens utilisateur:', error);
            throw new InternalServerErrorException('Échec de la déconnexion');
        }
    }
}