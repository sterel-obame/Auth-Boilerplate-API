// src/shared/security/middlewares/rate-limit.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Request, Response, NextFunction } from 'express';

// Middleware personnalisé pour la limitation de débit (rate limiting) ou le nombre de requêtes 
@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction) {
        // On peut ajouter des logs ou des règles custom ici
        next();
    }
}