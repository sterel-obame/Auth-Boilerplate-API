// src/modules/token/schemas/token.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TokenDocument = Token & Document;

@Schema({ timestamps: true, expires: '7d' }) // ⚡ Auto-expire après 7 jours
export class Token {
    @Prop({ required: true, index: true })
    token: string; // ← Le refresh token

    @Prop({ required: true, index: true })
    userId: string; // ← Pour lier au user

    @Prop({ default: false })
    isRevoked: boolean; // ← true = blacklisté

    @Prop({ default: Date.now, expires: 604800 }) // 7 jours en secondes
    createdAt: Date;

    @Prop()
    jti?: string
}

export const TokenSchema = SchemaFactory.createForClass(Token);