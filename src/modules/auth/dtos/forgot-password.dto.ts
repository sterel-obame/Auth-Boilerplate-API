import { IsEmail, IsNotEmpty } from "class-validator";

// DTO pour la demande de réinitialisation de mot de passe
export class ForgotPasswordDto {
    @IsNotEmpty({ message: 'L\'email est requis' })
    @IsEmail({}, { message: 'Email invalide' })
    email: string;
}