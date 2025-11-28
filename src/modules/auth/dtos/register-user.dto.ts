// src/modules/auth/dtos/register-user.dto.ts
import { IsEmail, IsString, IsNotEmpty, MinLength, Matches, IsOptional, IsStrongPassword } from 'class-validator';

export class RegisterUserDto {
    @IsEmail({}, { message: 'Email invalide' })
    @IsNotEmpty({ message: 'Email requis' })
    email: string;

    @IsString({ message: 'Mot de passe doit être une chaîne' })
    @IsNotEmpty({ message: 'Mot de passe requis' })
    @MinLength(8, { message: 'Mot de passe trop court (min 8 caractères)' })
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/, {
        message: 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre',
    })
    // @IsStrongPassword({
    //     minLength: 8,
    //     minLowercase: 1,
    //     minUppercase: 1,
    //     minNumbers: 1,
    //     minSymbols: 1,
    // })
    password: string;

    @IsString()
    @IsNotEmpty()
    firstName: string;

    @IsString()
    @IsNotEmpty()
    lastName: string;

    @IsString({ message: 'Numéro de téléphone doit être une chaîne' })
    @Matches(/^\+?[1-9]\d{1,14}$/, { message: 'Numéro de téléphone invalide' })
    @IsOptional()
    mobile?: string; // Numéro de téléphone optionnel pour vérification mobile
}
