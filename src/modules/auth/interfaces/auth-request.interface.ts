// src/modules/auth/interfaces/auth-request.interface.ts
import { Request } from 'express';
import { JwtPayload } from './jwt-payload.interface';

export interface AuthRequest extends Request {
    user: JwtPayload;
}