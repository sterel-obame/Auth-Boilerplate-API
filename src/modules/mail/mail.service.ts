// src/modules/mail/mail.service.ts
import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import { ConfigService } from '@config/config.service';
import { EMAIL_TEMPLATES } from '@app/common/constants/email-templates';

@Injectable()
export class MailService {
    private transporter: nodemailer.Transporter;
    private readonly logger = new Logger(MailService.name);

    constructor(private readonly configService: ConfigService) {
        this.transporter = nodemailer.createTransport({
            host: this.configService.mail.host,
            port: this.configService.mail.port,
            secure: this.configService.mail.port === 465,
            auth: {
                user: this.configService.mail.user,
                pass: this.configService.mail.password,
            },
        });
    }

    // Méthode générique pour envoyer un email avec un template Handlebars et un contexte dynamique 
    async sendMail(to: string, subject: string, template: string, context: any): Promise<void> {
        try {
            const templatePath = path.join(process.cwd(), 'src', 'modules', 'mail', 'templates', `${template}.hbs`);
            const source = fs.readFileSync(templatePath, 'utf8');
            const compiledTemplate = handlebars.compile(source);
            const html = compiledTemplate(context);

            await this.transporter.sendMail({
                from: this.configService.mail.from,
                to,
                subject,
                html,
            });

            this.logger.log(`✅ Email envoyé à ${to} : ${subject}`);
        } catch (error) {
            this.logger.error(
                `❌ Échec de l'envoi d'email à ${to} : ${subject}`,
                error instanceof Error ? error.stack : String(error),
            );
            // ⚠️ Pour la vérification d'email, on lève une exception → car c'est critique
            throw new InternalServerErrorException('Échec de l\'envoi de l\'email de vérification');
        }
    }

    async sendVerificationEmail(
        email: string,
        code: string | undefined,
        token: string | undefined,
        isMobile: boolean,
    ): Promise<void> {
        const frontendUrl = process.env.FRONTEND_URL;
        if (!frontendUrl) {
            throw new InternalServerErrorException('FRONTEND_URL non configuré');
        }

        if (isMobile) {
            // 📱 Mobile : envoie le code dans l'email
            await this.sendMail(email, 'Code de vérification', EMAIL_TEMPLATES.VERIFY_CODE, {
                code,
                year: new Date().getFullYear(),
            });
        } else {
            // 🌐 Web : envoie le lien
            const verifyUrl = `${frontendUrl}/verify-email?token=${token}`;
            await this.sendMail(email, 'Vérifiez votre email', EMAIL_TEMPLATES.VERIFY_EMAIL, {
                verifyUrl,
                year: new Date().getFullYear(),
            });
        }
    }

    async sendPasswordResetEmail(
        email: string,
        code: string | undefined,
        token: string | undefined,
        isMobile: boolean,
    ): Promise<void> {
        const frontendUrl = process.env.FRONTEND_URL;
        if (!frontendUrl) {
            throw new InternalServerErrorException('FRONTEND_URL non configuré');
        }

        if (isMobile) {
            await this.sendMail(email, 'Code de réinitialisation', 'reset-code', {
                code,
                year: new Date().getFullYear(),
            });
        } else {
            const resetUrl = `${frontendUrl}/reset-password?token=${token}`;
            await this.sendMail(email, 'Réinitialisation de votre mot de passe', 'reset-password', {
                resetUrl,
                year: new Date().getFullYear(),
            });
        }
    }

    async sendWelcomeEmail(email: string, firstName: string): Promise<void> {
        await this.sendMail(email, 'Bienvenue sur Auth Boilerplate !', 'welcome', {
            firstName,
            year: new Date().getFullYear(),
        });
    }

    async sendNewEmailVerification(
        email: string,
        code: string | undefined,
        token: string | undefined,
        isMobile: boolean,
    ): Promise<void> {
        const frontendUrl = process.env.FRONTEND_URL;
        if (!frontendUrl) {
            throw new InternalServerErrorException('FRONTEND_URL non configuré');
        }

        if (isMobile) {
            // 📱 Mobile : envoie le code
            await this.sendMail(email, 'Vérifiez votre nouvelle adresse email', 'new-email-code', {
                code,
                year: new Date().getFullYear(),
            });
        } else {
            // 🌐 Web : envoie le lien
            const verifyUrl = `${frontendUrl}/verify-new-email?token=${token}`;
            await this.sendMail(email, 'Vérifiez votre nouvelle adresse email', 'new-email-verify', {
                verifyUrl,
                year: new Date().getFullYear(),
            });
        }
    }
}