// src/modules/user/schemas/user.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { Role, DEFAULT_ROLE, ROLES } from '../enums/role.enum';
import { PASSWORD_REGEX, PASSWORD_REGEX_MESSAGE } from '@app/modules/auth/dtos/reset-password.dto';

export type UserDocument = User & Document & {
    // pour TypeScript : indiquer que les méthodes existent
    // (sinon erreur "Property 'comparePassword' does not exist on type 'User & Document<any, any, any> & { _id: any; }'")
    comparePassword: (candidatePassword: string) => Promise<boolean>;
    // 🔒 les nouveaux champs ici pour TypeScript
    newEmail?: string;
    newEmailVerificationCode?: string;
    newEmailVerificationToken?: string;
    newEmailVerificationExpires?: Date;
    lastEmailChangeRequestAt?: Date;
};

@Schema({ timestamps: true })
export class User {
    @Prop({ maxlength: 50 })
    firstName?: string;

    @Prop({ maxlength: 50 })
    lastName?: string;

    @Prop({ match: [/^\+?[1-9]\d{1,14}$/, 'Numéro de téléphone invalide'], unique: true, sparse: true })
    mobile?: string;

    @Prop({
        required: true,
        unique: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Email invalide'],
    })
    email: string;

    @Prop({ length: 6, select: false })
    emailVerificationCode?: string; // Code à 6 chiffres pour vérification pour mobile

    @Prop({ select: false })
    emailVerificationToken?: string; // Token JWT pour vérification par email (backup) UUID pour le web 

    @Prop({ default: false })
    isEmailVerified?: boolean;// Indique si l'email a été vérifié ou non (utile pour restreindre l'accès)

    @Prop({ 
        // default: Date.now, 
        // expires: 3600 
    }) // Expire après 1h
    emailVerificationExpires?: Date;// Date d'expiration du token ou code de vérification 

    @Prop({ default: null })
    newEmail?: string; // ← Nouvel email en attente de vérification 

    @Prop({ default: null })
    newEmailVerificationToken?: string; // ← Token pour la nouvelle adresse

    @Prop({ length: 6, select: false })
    newEmailVerificationCode?: string; // ← Code à 6 chiffres pour la nouvelle adresse (mobile)

    @Prop({ default: null })
    newEmailVerificationExpires?: Date; // ← Expiration du token

    @Prop({ type: Date, default: null })
    lastEmailChangeRequestAt?: Date; // ← Anti-spam

    @Prop({
        required: true,
        select: false, // ⚠️ Ne jamais sélectionner par défaut
        minlength: 8,
        validate: {
            validator: (value: string) => PASSWORD_REGEX.test(value),
            message: PASSWORD_REGEX_MESSAGE,
        },
    })
    password: string;

    @Prop({ match: [/^https?:\/\/.+\.(jpg|jpeg|png|gif)$/i, 'URL d\'avatar invalide'] })
    avatar?: string;

    @Prop({
        type: [String],
        enum: ROLES,
        default: [DEFAULT_ROLE],
    })
    roles: Role[];

    @Prop({ type: Date, default: null, required: false })
    lastVerificationEmailSentAt?: Date;

    @Prop({ select: false  })
    passwordResetCode?: string; // Code à 6 chiffres pour réinitialisation du mot de passe 

    @Prop({ select: false  })
    passwordResetToken?: string; // Token JWT pour réinitialisation du mot de passe (backup) UUID pour le web

    @Prop({ default: Date.now}) // Expire après 15min
    passwordResetExpires?: Date; // Date d'expiration du token ou code de réinitialisation

    @Prop({ default: false })
    isDeleted: boolean;

    @Prop({ default: 0 })
    verificationCodeAttempts?: number; // Nombre de tentatives de code de vérification (pour limiter les abus)

    @Prop({ type: Date, default: null })
    lastPasswordResetRequestAt?: Date; // Date de la dernière demande de réinitialisation de mot de passe 

    // ⚡ Ajoute cette ligne :
    readonly _id: string; // ← TypeScript sait maintenant que _id existe
}

export const UserSchema = SchemaFactory.createForClass(User);

// ⚡ Hook : hasher le mot de passe avant sauvegarde
UserSchema.pre<UserDocument>('save', async function (next) {
    if (!this.isModified('password')) return next();

    try {
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (err) {
        next(err);
    }
});

// ⚡ Méthode : comparer le mot de passe
UserSchema.methods.comparePassword = async function (
    candidatePassword: string,
): Promise<boolean> {
    return bcrypt.compare(candidatePassword, this.password);
};