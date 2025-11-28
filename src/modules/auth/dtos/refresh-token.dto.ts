// src/modules/auth/dtos/refresh-token.dto.ts
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshTokenDto {
    @IsString({ message: 'Le refresh token doit être une chaîne' })
    @IsNotEmpty({ message: 'Le refresh token est requis' })
    refresh_token: string;
}