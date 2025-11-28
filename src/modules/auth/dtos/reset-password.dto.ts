import { IsString, Matches, IsOptional } from 'class-validator';

// 🔒 Regex partagée (à mettre dans un fichier commun si réutilisée)
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
export const PASSWORD_REGEX_MESSAGE = 'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre';

export class ResetPasswordDto {
    @IsOptional()
    @IsString()
    token?: string;

    @IsOptional()
    @IsString()
    code?: string;

    @IsString()
    @Matches(PASSWORD_REGEX, { message: PASSWORD_REGEX_MESSAGE })
    newPassword: string;
}