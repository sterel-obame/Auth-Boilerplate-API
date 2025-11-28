import { PASSWORD_REGEX, PASSWORD_REGEX_MESSAGE } from '@app/modules/auth/dtos/reset-password.dto';
import { IsString, IsEmail, IsOptional, MinLength, Matches } from 'class-validator';

export class UpdateUserDto {
    @IsString()
    @IsOptional()
    firstName?: string;

    @IsString()
    @IsOptional()
    lastName?: string;

    // @IsEmail()
    // @IsOptional()
    // email?: string; // ← Changement d'email → nouvelle vérification

    // @IsString()
    // @IsOptional()
    // @MinLength(8)
    // @Matches(PASSWORD_REGEX, { message: PASSWORD_REGEX_MESSAGE })
    // password?: string; // ← Optionnel ici, mais géré dans change-password
}