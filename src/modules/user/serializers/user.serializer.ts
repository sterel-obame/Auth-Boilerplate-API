// src/modules/user/serializers/user.serializer.ts
import { Injectable } from '@nestjs/common';
import { User, UserDocument } from '../schemas/user.schema';

export type SerializedUser = Omit<User, 'password'>;

@Injectable()
export class UserSerializerService {
    serialize(user: User | UserDocument): SerializedUser {
        let userObject: any;

        // ✅ Vérifie si c'est un document Mongoose
        if ((user as UserDocument).toObject) {
            userObject = (user as UserDocument).toObject();
        } else {
            userObject = { ...user }; // Clone l'objet simple
        }

        const { password, ...rest } = userObject;
        return rest;
    }

    serializeArray(users: (User | UserDocument)[]): SerializedUser[] {
        return users.map(user => this.serialize(user));
    }
}