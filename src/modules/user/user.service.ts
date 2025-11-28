// src/modules/user/user.service.ts
import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';
import { TokenService } from '../token/token.service';
// import * as crypto from 'crypto'; // ← Ajoute cette ligne
import { PasswordChangedEvent } from '@modules/notification/events/password-changed.event';
import { UserDeletedEvent } from '@modules/notification/events/user-deleted.event';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { RedisService } from '@modules/redis/redis.service';
import { MailService } from '../mail/mail.service';
import { v4 as uuidv4 } from 'uuid';
import { ERROR_MESSAGES } from '@app/common/constants/error-messages';

@Injectable()
export class UserService {
    private readonly logger = new Logger(UserService.name);
    constructor(
        @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
        private readonly tokenService: TokenService,
        private readonly eventEmitter: EventEmitter2,
        private readonly redisService: RedisService,
        private readonly mailService: MailService,
    ) {}

    async create(createUserDto: Partial<User>): Promise<UserDocument> {
        const createdUser = new this.userModel(createUserDto);
        return createdUser.save();
    }

    async findByEmail(email: string): Promise<UserDocument | null> {
        return this.userModel.findOne({ email })
        .select('+password +emailVerificationCode +verificationCodeAttempts')
        .exec();
    }

    async findById(id: string): Promise<UserDocument | null> {
        return this.userModel.findById(id)
        .select('+newEmailVerificationCode +newEmailVerificationToken')
        .exec();
    }

    async findAll(): Promise<UserDocument[]> {
        return this.userModel.find().exec();
    }

    async update(id: string, updateData: Partial<User>): Promise<UserDocument | null> {
        return this.userModel
        .findByIdAndUpdate(id, updateData, { new: true })
        .exec();
    }

    async delete(id: string): Promise<UserDocument | null> {
        return this.userModel.findByIdAndDelete(id).exec();
    }

    async findByVerificationCode(code: string): Promise<UserDocument | null> {
        return this.userModel.findOne({ 
            emailVerificationCode: code,
            isEmailVerified: false, // ← crucial ! pour éviter réutilisation du code après vérification
            emailVerificationExpires: { $gt: new Date() },
        })
        .select('+emailVerificationCode +verificationCodeAttempts')
        .exec();
    }

    async findByVerificationToken(token: string): Promise<UserDocument | null> {
        return this.userModel.findOne({
            emailVerificationToken: token,
            isEmailVerified: false, // ← crucial ! pour éviter réutilisation du token après vérification 
            emailVerificationExpires: { $gt: new Date() },
        })
        .select('+emailVerificationToken')
        .exec();
    }

    async findByPasswordResetCode(code: string): Promise<UserDocument | null> {
        return this.userModel.findOne({ passwordResetCode: code }).select('+passwordResetCode').exec();
    }

    async findByPasswordResetToken(token: string): Promise<UserDocument | null> {
        return this.userModel.findOne({ passwordResetToken: token }).select('+passwordResetToken').exec();
    }

    async updatePassword(userId: string, newPassword: string): Promise<UserDocument | null> {
        const user = await this.userModel.findById(userId);
        if (!user) return null;

        user.password = newPassword;
        await user.save(); // ⚡ Le hook pre('save') hashera le mot de passe

        // ⚡ Révoquer tous les refresh tokens (sécurité)
        await this.tokenService.revokeAllUserTokens(userId);

        return user;
    }

    // ⚡ Méthode pour mettre à jour le profil utilisateur (exclut le mot de passe). Si l'email change, déclenche une nouvelle vérification 
    async updateProfile(userId: string, updateData: Partial<User>): Promise<UserDocument | null> {
        // 🔒 Liste blanche stricte : SEULEMENT ces champs sont modifiables
        const allowedFields = ['firstName', 'lastName', 'avatar'];
        const filteredData = Object.keys(updateData)
            .filter(key => allowedFields.includes(key))
            .reduce((obj, key) => {
                obj[key] = updateData[key];
                return obj;
            }, {} as Partial<User>);

        const result = await this.userModel
            .findByIdAndUpdate(userId, filteredData, { new: true })
            .exec();

        if (result && this.redisService.isRedisAvailable()) {
            await this.redisService.del(`user:profile:${userId}`);
        }

        return result;
    }

    // ⚡ Méthode pour changer le mot de passe en fournissant l'ancien mot de passe (sécurité) 
    async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<boolean> {
        const user = await this.userModel.findById(userId);
        if (!user) return false;

        const isMatch = await user.comparePassword(oldPassword);
        if (!isMatch) return false;

        user.password = newPassword;
        await user.save();
        
        // ⚡ Émettre l'événement
        this.eventEmitter.emit('user.passwordChanged', new PasswordChangedEvent(userId, user.email));

        // ⚡ Révoquer tous les refresh tokens (sécurité)
        await this.tokenService.revokeAllUserTokens(userId);
        
        return true;
    }

    // ⚡ Méthode pour "supprimer" un compte utilisateur (soft delete) et révoquer tous les tokens associés 
    async deleteAccount(userId: string): Promise<boolean> {
        const result = await this.userModel.findByIdAndUpdate(
            userId,
            { isDeleted: true },
            { new: true }
        ).exec();

        if (result) {
            await this.tokenService.revokeAllUserTokens(userId);
            
            // ⚡ Invalide le cache
            if (this.redisService.isRedisAvailable()) {
                await this.redisService.del(`user:profile:${userId}`);
            }

            this.eventEmitter.emit('user.deleted', new UserDeletedEvent(result.email));
            return true;
        }
        return false;
    }

    // ⚡ Méthode pour exclure les utilisateurs supprimés (soft delete) dans les recherches par ID 
    async findByIdAndNotDeleted(id: string): Promise<UserDocument | null> {
        const cacheKey = `user:profile:${id}`;

        // ⚡ Vérifie dans Redis
        if (this.redisService.isRedisAvailable()) {
            const cached = await this.redisService.get(cacheKey);
            if (cached) {
                return JSON.parse(cached) as UserDocument;
            }
        }

        // ⚡ Sinon, cherche dans MongoDB
        const user = await this.userModel.findOne({ _id: id, isDeleted: false }).exec();
        
        // ⚡ Met en cache (TTL = 5min)
        if (user && this.redisService.isRedisAvailable()) {
            await this.redisService.set(cacheKey, JSON.stringify(user), 300);
        }

        return user;
    }

    /**
     * Déclenche un changement d'email sécurisé.
     * Envoie un email de vérification à la NOUVELLE adresse.
     * 
     * 🔒 Sécurité :
     * - Vérifie que le nouvel email est différent et non utilisé
     * - Anti-spam : 1 minute entre deux demandes
     * - Rollback en cas d'erreur
     * - Durée de validité : 10 minutes
     */
    async changeEmail(userId: string, newEmail: string, isMobile: boolean): Promise<void> {
        const normalizedNewEmail = newEmail.toLowerCase().trim();
        
        // 🔍 Récupère l'utilisateur actuel
        const currentUser = await this.findById(userId);
        if (!currentUser) {
            throw new BadRequestException(ERROR_MESSAGES.USER_NOT_FOUND);
        }

        // 🔒 Vérifie que le nouvel email est différent
        if (currentUser.email === normalizedNewEmail) {
            throw new BadRequestException(ERROR_MESSAGES.EMAIL_MUST_BE_DIFFERENT);
        }

        // 🔒 Vérifie qu'aucune demande n'est déjà en cours
        if (currentUser.newEmail) {
            throw new BadRequestException(ERROR_MESSAGES.EMAIL_CHANGE_IN_PROGRESS);
        }

        // 🔒 Vérifie que le nouvel email n'est pas déjà utilisé
        const existingUser = await this.findByEmail(normalizedNewEmail);
        if (existingUser) {
            throw new BadRequestException(ERROR_MESSAGES.EMAIL_ALREADY_USED);
        }

        // 🕒 Anti-spam : 1 minute entre deux demandes
        const MIN_CHANGE_INTERVAL = 60 * 1000; // 1 minute
        if (
            currentUser.lastEmailChangeRequestAt &&
            Date.now() - currentUser.lastEmailChangeRequestAt.getTime() < MIN_CHANGE_INTERVAL
        ) {
            throw new BadRequestException(ERROR_MESSAGES.EMAIL_CHANGE_RATE_LIMIT);
        }

        // ⏳ Durée de validité du token/code (10 minutes - recommandé en production)
        const CHANGE_EXPIRES_IN = 10 * 60 * 1000;
        const newEmailVerificationExpires = new Date(Date.now() + CHANGE_EXPIRES_IN);

        // ⚡ Génère code ou token selon le client
        let newEmailVerificationCode: string | undefined;
        let newEmailVerificationToken: string | undefined;

        if (isMobile) {
            // 🔢 Code à 6 chiffres pour mobile
            newEmailVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        } else {
            // 🔑 Token UUID pour web
            newEmailVerificationToken = uuidv4();
        }

        // 🔒 Sauvegarde de l'état initial pour le rollback
        const originalNewEmail = currentUser.newEmail;
        const originalNewEmailVerificationCode = currentUser.newEmailVerificationCode;
        const originalNewEmailVerificationToken = currentUser.newEmailVerificationToken;
        const originalNewEmailVerificationExpires = currentUser.newEmailVerificationExpires;
        const originalLastEmailChangeRequestAt = currentUser.lastEmailChangeRequestAt;

        try {
            // ⚡ Met à jour l'utilisateur avec les données temporaires
            await this.update(userId, {
                newEmail: normalizedNewEmail,
                newEmailVerificationCode,
                newEmailVerificationToken,
                newEmailVerificationExpires,
                lastEmailChangeRequestAt: new Date(),
            });

            // 📧 Envoie l'email de vérification à la NOUVELLE adresse
            await this.mailService.sendNewEmailVerification(
                normalizedNewEmail,
                newEmailVerificationCode,
                newEmailVerificationToken,
                isMobile,
            );
        } catch (error) {
            // 🔄 ROLLBACK : restaure l'état initial en cas d'erreur
            await this.update(userId, {
                newEmail: originalNewEmail,
                newEmailVerificationCode: originalNewEmailVerificationCode,
                newEmailVerificationToken: originalNewEmailVerificationToken,
                newEmailVerificationExpires: originalNewEmailVerificationExpires,
                lastEmailChangeRequestAt: originalLastEmailChangeRequestAt,
            });

            this.logger.error(
                `${ERROR_MESSAGES.EMAIL_CHANGE_FAILED} ${userId}`,
                error
            );

            // ❗ Réponse générique pour éviter les fuites d'information
            throw new InternalServerErrorException(ERROR_MESSAGES.EMAIL_CHANGE_FAILED);
        }
    }

    /**
     * Vérifie le token/code pour le nouveau email et met à jour l'email principal.
     */
    async verifyNewEmail(
        userId: string,
        token: string | undefined,
        code: string | undefined,
        isMobile: boolean,
    ): Promise<void> {
        const user = await this.findById(userId);
        if (!user || !user.newEmail) {
            throw new BadRequestException('Aucune demande de changement d\'email en cours');
        }

        // 🔒 Vérifie expiration
        if (!user.newEmailVerificationExpires || user.newEmailVerificationExpires < new Date()) {
            throw new BadRequestException('Token ou code expiré');
        }

        console.log({ token, code, isMobile });
        console.log("code attendu:", user.newEmailVerificationCode);
        // 🔒 Vérifie le code/token
        if (isMobile) {
            if (user.newEmailVerificationCode !== code) {
                throw new BadRequestException('Code invalide');
            }
        } else {
            if (user.newEmailVerificationToken !== token) {
                throw new BadRequestException('Token invalide');
            }
        }

        // ✅ Met à jour l'email principal
        const oldEmail = user.email;
        await this.update(userId, {
            email: user.newEmail,
            isEmailVerified: true, // ← La nouvelle adresse est vérifiée
            // Nettoie les champs temporaires
            newEmail: undefined,
            newEmailVerificationCode: undefined,
            newEmailVerificationToken: undefined,
            newEmailVerificationExpires: undefined,
        });

        // 🔒 Révoque toutes les sessions (sécurité maximale)
        await this.tokenService.revokeAllUserTokens(userId);

        // 📧 Envoie des emails de confirmation
        try {
            await this.mailService.sendMail(
                oldEmail,
                'Votre email a été changé',
                'email-changed-old',
                { newEmail: user.newEmail, year: new Date().getFullYear() }
            );
            await this.mailService.sendMail(
                user.newEmail,
                'Confirmation de changement d\'email',
                'email-changed-new',
                { oldEmail, year: new Date().getFullYear() }
            );
        } catch (error) {
            this.logger.error('Échec envoi emails de confirmation', error);
        }
    }

    // ⚡ Méthode pour renvoyer le code/token de vérification pour le nouvel email quand l'utilisateur change d'email
    async resendNewEmailVerification(userId: string, isMobile: boolean): Promise<void> {
        const user = await this.findById(userId);
        if (!user || !user.newEmail) {
            throw new BadRequestException('Aucune demande de changement en cours');
        }

        // 🕒 Anti-spam : 1 minute entre deux envois
        const MIN_RESEND_INTERVAL = 60 * 1000;
        if (
            user.lastEmailChangeRequestAt &&
            Date.now() - user.lastEmailChangeRequestAt.getTime() < MIN_RESEND_INTERVAL
        ) {
            throw new BadRequestException('Veuillez patienter avant de réessayer');
        }

        // ⏳ Génère nouveau code/token
        const CHANGE_EXPIRES_IN = 10 * 60 * 1000;
        const newEmailVerificationExpires = new Date(Date.now() + CHANGE_EXPIRES_IN);

        let newEmailVerificationCode: string | undefined;
        let newEmailVerificationToken: string | undefined;

        if (isMobile) {
            newEmailVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        } else {
            newEmailVerificationToken = uuidv4();
        }

        // ⚡ Met à jour
        await this.update(userId, {
            newEmailVerificationCode,
            newEmailVerificationToken,
            newEmailVerificationExpires,
            lastEmailChangeRequestAt: new Date(),
        });

        // 📧 Envoi
        await this.mailService.sendNewEmailVerification(
            user.newEmail,
            newEmailVerificationCode,
            newEmailVerificationToken,
            isMobile,
        );
    }
}