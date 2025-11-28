// src/modules/auth/auth.service.ts
import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '@modules/user/user.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { ConfigService } from '@config/config.service';
import { TokenResponseDto } from './dtos/token-response.dto';
import { RegisterUserDto } from './dtos/register-user.dto';
import { UserDocument } from '../user/schemas/user.schema';
import { DEFAULT_ROLE } from '../user/enums/role.enum';
import { TokenService } from '../token/token.service';
import { MailService } from '../mail/mail.service';
import { v4 as uuidv4 } from 'uuid'; // ← Installe uuid: npm install uuid @types/uuid
import { ERROR_MESSAGES } from '@app/common/constants/error-messages';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserRegisteredEvent } from '../notification/events/user-registered.event';
import { SUCCESS_MESSAGES } from '@app/common/constants/success-messages';
import { PasswordChangedEvent } from '../notification/events/password-changed.event';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);
    constructor(
        private readonly userService: UserService,
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        private readonly tokenService: TokenService,
        private readonly mailService: MailService,
        private readonly eventEmitter: EventEmitter2,
    ) {}

    /**
     * Inscription d'un nouvel utilisateur.
     * Ne révèle jamais si l'email existe déjà (sécurité anti-enumeration).
     */
    async register(registerUserDto: RegisterUserDto, isMobile: boolean = false): Promise<void> {
        // 🔒 Normalisation de l'email
        const email = registerUserDto.email.toLowerCase().trim();

        // 🔍 Cherche un utilisateur existant (vérifié ou non)
        const existingUser = await this.userService.findByEmail(email);

        // 🕒 Durée de validité du token/code
        const verificationExpiresIn = isMobile ? 5 * 60 * 1000 : 60 * 60 * 1000; // 5 min (mobile) / 60 min (web)
        const emailVerificationExpires = new Date(Date.now() + verificationExpiresIn);

        if (existingUser) {
            // Cas 1 : Compte déjà vérifié → ne rien faire, mais répondre positivement
            if (existingUser.isEmailVerified) {
                // ✅ Comportement sécurisé : on ne dit rien
                return;
            }

            // Cas 2 : Compte non vérifié → on met à jour le code/token et on renvoie l'email
            let emailVerificationCode: string | undefined;
            let emailVerificationToken: string | undefined;

            if (isMobile) {
                emailVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
            } else {
                emailVerificationToken = uuidv4();
            }

            // ⚡ Met à jour les données de vérification
            await this.userService.update(existingUser._id.toString(), {
                emailVerificationCode,
                emailVerificationToken,
                emailVerificationExpires,
                lastVerificationEmailSentAt: new Date(),
            });

            // 📧 Envoie le nouvel email
            try {
                await this.mailService.sendVerificationEmail(
                    email,
                    emailVerificationCode,
                    emailVerificationToken,
                    isMobile,
                );
            } catch (error) {
                this.logger.error(`Échec renvoi email de vérification à ${email}`, error);
                // ❗ On ne lève pas d'erreur → pas de fuite d'info
            }

            return;
        }

        // Cas 3 : Nouvel utilisateur → création
        let emailVerificationCode: string | undefined;
        let emailVerificationToken: string | undefined;

        if (isMobile) {
            emailVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        } else {
            emailVerificationToken = uuidv4();
        }

        // 👤 Création de l'utilisateur
        const user = await this.userService.create({
            ...registerUserDto,
            email,
            roles: [DEFAULT_ROLE],
            isEmailVerified: false,
            emailVerificationCode,
            emailVerificationToken,
            emailVerificationExpires,
            lastVerificationEmailSentAt: new Date(),
            verificationCodeAttempts: 0,
        });

        // 📧 Envoi de l'email de vérification
        try {
            await this.mailService.sendVerificationEmail(
                email,
                emailVerificationCode,
                emailVerificationToken,
                isMobile,
            );
        } catch (emailError) {
            this.logger.error(
                `Échec envoi email à ${email}. Tentative de suppression de l'utilisateur.`,
                emailError instanceof Error ? emailError.stack : String(emailError),
            );

            // 🧹 Nettoyage : suppression de l'utilisateur en cas d'échec critique
            try {
                await this.userService.delete(user._id.toString());
                this.logger.log(`Utilisateur ${user._id} supprimé après échec d'email.`);
            } catch (deleteError) {
                this.logger.error(
                    `⚠️ ÉCHEC CRITIQUE : Impossible de supprimer l'utilisateur ${user._id}.`,
                    deleteError instanceof Error ? deleteError.stack : String(deleteError),
                );
            }

            // ❗ On ne lève pas d'exception ici non plus → toujours réponse "succès apparent"
            // L'utilisateur ne saura pas que l'email a échoué → c'est voulu pour la sécurité
        }
    }

    async validateUser(email: string, password: string): Promise<JwtPayload | null> {
        const user = await this.userService.findByEmail(email);
        // 🔒 Ne vérifie PAS isEmailVerified ici → laissé à la stratégie
        if (user && (await user.comparePassword(password))) {
            return {
                sub: user._id.toString(),
                email: user.email,
                roles: user.roles,
                isEmailVerified: !!user.isEmailVerified, 
            };
        }
        return null;
    }

    async generateTokens(payload: JwtPayload): Promise<TokenResponseDto> {
        // JWT ID (jti) unique pour chaque session (rafraîchissement/revocation future) 
        // 🔑 Génère des identifiants uniques pour chaque token
        const accessJti = uuidv4();
        const refreshJti = uuidv4();

        // ⚠️ Supprime les champs réservés JWT si présents
        const { iat, exp, ...cleanPayload } = payload as any;
        const [accessToken, refreshToken] = await Promise.all([
            // ⚡ Génère le token d'accès (court, secret principal)
            this.jwtService.signAsync(
                // cleanPayload, 
                { ...cleanPayload, jti: accessJti },
                {
                    secret: this.configService.jwt.secret,
                    expiresIn: this.configService.jwt.accessExpiration,
                }
        ),
            // ⚡ Génère aussi le refresh token (plus long, secret différent)
            this.jwtService.signAsync(
                // cleanPayload, 
                { ...cleanPayload, jti: refreshJti },
                {
                    secret: this.configService.jwt.refreshSecret,
                    expiresIn: this.configService.jwt.refreshExpiration,
                }
            ),
        ]);

        // ⚡ Stocke le refresh token
        try {
            await this.tokenService.createToken(refreshToken, cleanPayload.sub, refreshJti);
        } catch (error) {
            this.logger.error('Échec création refresh token', error);
            throw new InternalServerErrorException('Impossible de créer la session');
        }

        return {
            access_token: accessToken,
            refresh_token: refreshToken,
            expires_in: this.getExpirationInSeconds(this.configService.jwt.accessExpiration),
        };
    }

    private getExpirationInSeconds(expiration: string): number {
        const match = expiration.match(/^(\d+)([smhd])$/);
        if (!match) return 900; // default 15min

        const value = parseInt(match[1], 10);
        const unit = match[2];

        switch (unit) {
            case 's': return value;
            case 'm': return value * 60;
            case 'h': return value * 3600;
            case 'd': return value * 86400;
            default: return 900;
        }
    }

    /**
     * Vérifie l'email avec token (web) ou code (mobile).
     * Pour mobile : limite les tentatives à 3 essais.
     */
    async verifyEmail(
        token: string | undefined,
        code: string | undefined,
        email: string,
        isMobile: boolean,
    ): Promise<void> {
        if (isMobile) {
            if (!code) {
                throw new BadRequestException(ERROR_MESSAGES.MISSING_VERIFICATION_CODE);
            }

            // 🔑 Charge l'utilisateur par EMAIL, pas par code
            const user = await this.userService.findByEmail(email);
            if (!user || user.isEmailVerified) {
                throw new BadRequestException(ERROR_MESSAGES.INVALID_VERIFICATION_CODE);
            }


            // Vérifie expiration
            if (!user.emailVerificationExpires || user.emailVerificationExpires < new Date()) {
                throw new BadRequestException(ERROR_MESSAGES.INVALID_VERIFICATION_CODE);
            }
            // 🔒 Limite les tentatives de code (max 3)
            const maxAttempts = 3;
            const currentAttempts = user.verificationCodeAttempts || 0;

            if (currentAttempts >= maxAttempts) {
                throw new BadRequestException(ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
            }
            // 
            // ❌ Code incorrect ?
            if (user.emailVerificationCode !== code) {
                await this.userService.update(user._id.toString(), {
                    verificationCodeAttempts: currentAttempts + 1,
                });
                throw new BadRequestException(ERROR_MESSAGES.INVALID_VERIFICATION_CODE);
            }
            // ✅ Code correct → active le compte
            try {
                await this.userService.update(user._id.toString(), {
                    isEmailVerified: true,
                    emailVerificationCode: undefined,
                    emailVerificationToken: undefined,
                    emailVerificationExpires: undefined,
                    verificationCodeAttempts: 0, // Réinitialise les tentatives
                });

                this.eventEmitter.emit('user.registered', new UserRegisteredEvent(
                    user._id.toString(),
                    user.email,
                    user.firstName ?? '',
                    isMobile,
                ));
            } catch (updateError) {
                this.logger.error(ERROR_MESSAGES.EMAIL_VERIFICATION_UPDATE_FAILED, updateError);
                throw new InternalServerErrorException(ERROR_MESSAGES.EMAIL_VERIFICATION_FAILED);
            }
        } else {
            // === MODE WEB (TOKEN UUID) ===
            if (!token) {
                throw new BadRequestException(ERROR_MESSAGES.MISSING_VERIFICATION_TOKEN);
            }

            const user = await this.userService.findByVerificationToken(token);
            if (!user || !user.emailVerificationExpires || user.emailVerificationExpires < new Date()) {
                throw new BadRequestException(ERROR_MESSAGES.INVALID_VERIFICATION_TOKEN);
            }

            // ✅ Token valide → active le compte (pas de tentative à limiter pour UUID)
            try {
                await this.userService.update(user._id.toString(), {
                    isEmailVerified: true,
                    emailVerificationCode: undefined,
                    emailVerificationToken: undefined,
                    emailVerificationExpires: undefined,
                    verificationCodeAttempts: 0, // Bonne pratique : réinitialise aussi ici
                });

                this.eventEmitter.emit('user.registered', new UserRegisteredEvent(
                    user._id.toString(),
                    user.email,
                    user.firstName ?? '',
                    isMobile,
                ));
            } catch (updateError) {
                this.logger.error(ERROR_MESSAGES.EMAIL_VERIFICATION_UPDATE_FAILED, updateError);
                throw new InternalServerErrorException(ERROR_MESSAGES.EMAIL_VERIFICATION_FAILED);
            }
        }
    }

    // Renvoyer l'email de vérification (si pas encore vérifié) 
    async resendVerificationEmail(email: string, isMobile: boolean): Promise<void> {
        // 🔒 Normalisation de l'email
        const normalizedEmail = email.toLowerCase().trim();
        const user = await this.userService.findByEmail(normalizedEmail);

        // ✅ Si l'utilisateur n'existe pas ou est déjà vérifié → silencieux (sécurité)
        if (!user || user.isEmailVerified) {
            // ⚠️ Message générique
            return;
        }

        // 🕒 Vérifie si le précédent email n’est pas trop récent (anti-spam)
        const MIN_RESEND_INTERVAL = 60000; // 1 minute
        if (
            user.lastVerificationEmailSentAt &&
            Date.now() - user.lastVerificationEmailSentAt.getTime() < MIN_RESEND_INTERVAL
        ) {
            // Optionnel : lever une erreur ou juste ignorer
            return;
        }

        // ⚡ Génère nouveau code/token
        let emailVerificationCode: string | undefined;
        let emailVerificationToken: string | undefined;
        const emailVerificationExpires = new Date(Date.now() + (isMobile ? 5 * 60 * 1000 : 60 * 60 * 1000));

        if (isMobile) {
            emailVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        } else {
            emailVerificationToken = uuidv4();
        }

        // ⚡ Met à jour l'utilisateur
        await this.userService.update(user._id.toString(), {
            emailVerificationCode,
            emailVerificationToken,
            emailVerificationExpires,
            lastVerificationEmailSentAt: new Date(),
            verificationCodeAttempts: 0, // Réinitialise les tentatives aussi ici (au cas où)
        });

        // 📧 Envoi email
        try {
            await this.mailService.sendVerificationEmail(
                normalizedEmail,
                emailVerificationCode,
                emailVerificationToken,
                isMobile,
            );
        } catch (error) {
            this.logger.error(`Échec renvoi email à ${normalizedEmail}`, error);
            // ⚠️ On ne lève pas d'erreur → pas de fuite d'info
            // L'utilisateur verra juste que "l'email n’est pas arrivé"
        }
    }

    /**
     * Déclenche une réinitialisation de mot de passe.
     * 
     * 🔒 Sécurité :
     * - Ne révèle jamais si l'email existe (anti-enumeration)
     * - Bloque les comptes non vérifiés
     * - Limite les requêtes par utilisateur (anti-spam)
     * 
     * ⏱️ Durées recommandées en production :
     * - Token/code de réinitialisation : **10 à 15 minutes** (on utilise 10 min ici)
     * - Cooldown entre deux demandes : **1 minute**
     */
    async forgotPassword(email: string, isMobile: boolean): Promise<void> {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await this.userService.findByEmail(normalizedEmail);

        // 🔒 Ne rien faire si utilisateur inexistant ou non vérifié
        if (!user || !user.isEmailVerified) {
            // ✅ Comportement sécurisé : toujours silencieux
            return;
        }

        // 🕒 Anti-spam : 1 minute entre deux demandes
        const MIN_RESET_INTERVAL = 60 * 1000; // 1 minute (recommandé en production)
        if (
            user.lastPasswordResetRequestAt &&
            Date.now() - user.lastPasswordResetRequestAt.getTime() < MIN_RESET_INTERVAL
        ) {
            return; // silencieux
        }

        // ⏳ Durée de validité du token/code
        // 🔹 Recommandé en production : 10 minutes (600 000 ms)
        //     → assez long pour l'utilisateur, assez court pour la sécurité
        const RESET_EXPIRES_IN = 10 * 60 * 1000; // 10 minutes
        const passwordResetExpires = new Date(Date.now() + RESET_EXPIRES_IN);

        // ⚡ Génère code ou token
        let passwordResetCode: string | undefined;
        let passwordResetToken: string | undefined;

        if (isMobile) {
            // 🔢 Code à 6 chiffres (utilisé uniquement pour mobile)
            passwordResetCode = Math.floor(100000 + Math.random() * 900000).toString();
        } else {
            // 🔑 Token UUID (plus sécurisé pour le web)
            passwordResetToken = uuidv4();
        }

        // ⚡ Met à jour l'utilisateur
        await this.userService.update(user._id.toString(), {
            passwordResetCode,
            passwordResetToken,
            passwordResetExpires,
            lastPasswordResetRequestAt: new Date(), // ← pour le cooldown
        });

        // 📧 Envoi de l'email
        try {
            await this.mailService.sendPasswordResetEmail(
                normalizedEmail,
                passwordResetCode,
                passwordResetToken,
                isMobile,
            );
        } catch (error) {
            this.logger.error(`Échec envoi email de réinitialisation à ${normalizedEmail}`, error);
            // ❗ Ne pas lever d'erreur → pas de fuite d'information
        }
    }

    /**
     * Réinitialise le mot de passe avec un token ou un code.
     * 
     * 🔒 Sécurité :
     * - Valide la force du nouveau mot de passe
     * - Révoque toutes les sessions actives
     * - Nettoie les données de réinitialisation
     * 
     * ⏱️ Durée recommandée en production :
     * - Token/code de réinitialisation : **10 minutes** (déjà géré dans forgotPassword)
     */
    async resetPassword(
        token: string | undefined,
        code: string | undefined,
        newPassword: string,
        isMobile: boolean,
    ): Promise<void> {
        let user: UserDocument | null = null;

        if (isMobile) {
            if (!code) {
                throw new BadRequestException(ERROR_MESSAGES.MISSING_RESET_CODE);
            }
            user = await this.userService.findByPasswordResetCode(code);
        } else {
            if (!token) {
                throw new BadRequestException(ERROR_MESSAGES.MISSING_VERIFICATION_TOKEN);
            }
            user = await this.userService.findByPasswordResetToken(token);
        }

        // 🔒 2. Vérification de l'existence et de l'expiration
        if (!user || !user.passwordResetExpires || user.passwordResetExpires < new Date()) {
            throw new BadRequestException(ERROR_MESSAGES.INVALID_RESET_CODE);
        }

            // 🔒 Sauvegarde de l'état initial (pour rollback)
        const originalResetCode = user.passwordResetCode;
        const originalResetToken = user.passwordResetToken;
        const originalResetExpires = user.passwordResetExpires;

        try {
            // 1. Rendre le code/token inutilisable
            await this.userService.update(user._id.toString(), {
                passwordResetCode: undefined,
                passwordResetToken: undefined,
                passwordResetExpires: undefined,
            });

            // 2. Mettre à jour le mot de passe
            await this.userService.updatePassword(user._id.toString(), newPassword);

            // 3. Révoquer les sessions
            await this.tokenService.revokeAllUserTokens(user._id.toString());

            // 4. ✅ Succès → émettre l'événement
            this.eventEmitter.emit('user.passwordChanged', new PasswordChangedEvent(
                user._id.toString(),
                user.email
            ));

            this.logger.log(`${SUCCESS_MESSAGES.PASSWORD_RESET_FOR_USER} ${user.email} (${user._id})`);
        } catch (error) {
            // 🔄 ROLLBACK : restaurer le code/token en cas d'erreur
            await this.userService.update(user._id.toString(), {
                passwordResetCode: originalResetCode,
                passwordResetToken: originalResetToken,
                passwordResetExpires: originalResetExpires,
            });

            this.logger.error(`Échec critique lors de la réinitialisation du mot de passe pour ${user.email}`, error);
            throw new InternalServerErrorException('Impossible de réinitialiser le mot de passe. Veuillez réessayer.');
        }
    }
}