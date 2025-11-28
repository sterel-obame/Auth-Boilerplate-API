// src/modules/auth/interfaces/refresh-request.interface.ts
import { Request } from 'express';
import { JwtPayload } from './jwt-payload.interface';

export interface RefreshRequest extends Request {
    user: JwtPayload;
}