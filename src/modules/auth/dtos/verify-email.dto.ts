// src/modules/auth/dtos/verify-email.dto.ts
import { IsString, IsOptional, ValidateIf, IsUUID, Matches, IsEmail, IsNotEmpty } from 'class-validator';

export class VerifyEmailDto {
    @ValidateIf((o) => !o.code)
    @IsUUID(4, { message: 'Le token doit être un UUID valide' })
    @IsOptional()
    token?: string;

    @ValidateIf((o) => !o.token)
    // @Matches(/^\d{6}$/, { message: 'Le code doit être composé de 6 chiffres' })
    @IsOptional()
    code?: string;

    @IsNotEmpty({ message: 'L\'email est requis' })
    @IsEmail({}, { message: 'Email invalide' })
    email: string; 

    // Validation custom : au moins l'un des deux
    @IsOptional()
    validate() {
        if (!this.token && !this.code) {
            throw new Error('Soit token, soit code doit être fourni');
        }
        if (this.token && this.code) {
            throw new Error('Fournissez soit token, soit code, pas les deux');
        }
    }
}

/*
on essaye avec cette version plus simple mais moins robuste
import { IsString, IsOptional, IsUUID, Matches } from 'class-validator';
export class VerifyEmailDto {
    @IsString()
    @IsOptional()
    token?: string;

    @IsString()
    @Matches(/^\d{6}$/)
    @IsOptional()
    code?: string;
}
*/