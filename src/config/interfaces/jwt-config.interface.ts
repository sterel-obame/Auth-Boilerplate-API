// src/config/interfaces/jwt-config.interface.ts
export interface JwtConfig {
    secret: string;
    refreshSecret: string;
    accessExpiration: string;     // ex: "15m"
    refreshExpiration: string;    // ex: "7d"
}