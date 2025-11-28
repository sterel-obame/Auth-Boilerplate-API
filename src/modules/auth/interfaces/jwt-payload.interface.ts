// src/modules/auth/interfaces/jwt-payload.interface.ts
export interface JwtPayload {
    sub: string; // ID de l'utilisateur
    email: string;
    roles: string[];
    isEmailVerified: boolean;
}