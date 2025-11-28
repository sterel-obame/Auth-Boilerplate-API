// src/config/dto/env-validation.dto.ts
import { IsString, IsInt, IsUrl, Min, Max, IsNotEmpty, IsEmail, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { IsMongoURI } from '../validators/mongo-uri.validator';

// Si une variable est manquante ou invalide → l’application ne démarre pas → sécurité maximale.
// on valide les variables d'environnement
export class EnvValidationDto {
    @IsString()
    @IsNotEmpty()
    NODE_ENV: string;

    @IsInt()
    @Type(() => Number)
    @Min(1)
    @Max(65535)
    APP_PORT: number;

    @IsMongoURI()// Validator personnalisé pour les URI MongoDB
    @IsNotEmpty()
    MONGODB_URI: string;

    @IsString()
    @IsNotEmpty()
    JWT_SECRET: string;

    @IsString()
    @IsNotEmpty()
    JWT_REFRESH_SECRET: string;

    @IsString()
    @IsNotEmpty()
    MAIL_HOST: string;

    @IsInt()
    @Type(() => Number)
    @Min(1)
    @Max(65535)
    MAIL_PORT: number;

    @IsEmail()
    @IsNotEmpty()
    MAIL_USER: string;

    @IsString()
    @IsNotEmpty()
    MAIL_PASSWORD: string;

    @IsEmail()
    @IsNotEmpty()
    MAIL_FROM: string;

    @IsInt()
    @Type(() => Number)
    @Min(1)
    THROTTLE_TTL: number;

    @IsInt()
    @Type(() => Number)
    @Min(1)
    THROTTLE_LIMIT: number;

    // @IsUrl() il peut y avoir des erreurs avec certains URL (ex: localhost)
    // @IsNotEmpty() il peut y avoir des erreurs avec certains URL (ex: localhost)
    FRONTEND_URL: string;

    // Configuration optionnelle de Redis
    @IsString()
    @IsOptional()
    REDIS_HOST?: string;

    @IsInt()
    @Type(() => Number)// Transformer la valeur en nombre pour la validation 
    @Min(1)
    @Max(65535)// Port valide pour Redis (1-65535) 
    @IsOptional()
    REDIS_PORT?: number;

    @IsString()
    @IsOptional()
    REDIS_PASSWORD?: string;

    @IsString()
    @IsNotEmpty()
    JWT_ACCESS_EXPIRATION: string;

    @IsString()
    @IsNotEmpty()
    JWT_REFRESH_EXPIRATION: string;
}