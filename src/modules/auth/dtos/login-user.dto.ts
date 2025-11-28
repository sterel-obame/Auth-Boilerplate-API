// src/modules/auth/dtos/login-user.dto.ts
import { IsEmail, IsString, IsNotEmpty, MinLength } from 'class-validator';

export class LoginUserDto {
    @IsEmail({}, { message: 'Email invalide' })
    @IsNotEmpty({ message: 'Email requis' })
    email: string;

    @IsString({ message: 'Mot de passe doit être une chaîne' })
    @IsNotEmpty({ message: 'Mot de passe requis' })
    @MinLength(8, { message: 'Mot de passe trop court (min 8 caractères)' })
    password: string;
}