import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MailService } from '@modules/mail/mail.service';
import { UserRegisteredEvent } from './user-registered.event';
import { PasswordChangedEvent } from './password-changed.event';
import { UserDeletedEvent } from './user-deleted.event';

@Injectable()
export class NotificationService {
    private readonly logger = new Logger(NotificationService.name);
    constructor(private readonly mailService: MailService) {}

    @OnEvent('user.registered')
    async handleUserRegistered(event: UserRegisteredEvent): Promise<void> {
        try {
            await this.mailService.sendWelcomeEmail(event.email, event.firstName);
        } catch (error) {
            this.logger.error('Échec de l\'envoi de l\'email de bienvenue', error);
        }
    }

    @OnEvent('user.passwordChanged')
    async handlePasswordChanged(event: PasswordChangedEvent): Promise<void> {
        try {
                await this.mailService.sendMail(
                    event.email,
                    'Mot de passe modifié',
                    'password-changed',
                    { year: new Date().getFullYear() },
                );
            } catch (error) {
            this.logger.error('Échec de l\'envoi de l\'email de changement de mot de passe', error);
        }
    }

    @OnEvent('user.deleted')
    async handleUserDeleted(event: UserDeletedEvent): Promise<void> {
        try {
            await this.mailService.sendMail(
                event.email,
                'Compte supprimé',
                'account-deleted',
                { year: new Date().getFullYear() },
            );
        } catch (error) {
            this.logger.error('Échec de l\'envoi de l\'email de suppression de compte', error);
        }
    }
}