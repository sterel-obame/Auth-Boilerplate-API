import { IsEmail } from 'class-validator';

export class ChangeEmailDto {
    @IsEmail({}, { message: 'Format d\'email invalide' })
    newEmail: string;
}