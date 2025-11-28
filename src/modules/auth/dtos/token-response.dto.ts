// src/modules/auth/dtos/token-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class TokenResponseDto {
    @ApiProperty({
        description: 'Token JWT d\'accès (à envoyer dans le header Authorization: Bearer ...)',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    })
    access_token: string;

    @ApiProperty({
        description: 'Token de rafraîchissement (à stocker côté client, ne jamais exposer dans le frontend public)',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    })
    refresh_token: string;

    @ApiProperty({
        description: 'Durée de validité du token d\'accès en secondes',
        example: 900, // 15min
    })
    expires_in: number;
}