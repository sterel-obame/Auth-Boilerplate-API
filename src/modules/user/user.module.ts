// src/modules/user/user.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UserService } from './user.service';
import { UserSerializerService } from './serializers/user.serializer';
import { User, UserSchema } from './schemas/user.schema';
import { TokenModule } from '../token/token.module';
import { TokenService } from '../token/token.service';
import { UserController } from './user.controller';
import { UploadModule } from '../upload/upload.module';
import { RedisModule } from '../redis/redis.module';
import { MailModule } from '../mail/mail.module';

@Module({
    imports: [
        MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
        TokenModule,
        UploadModule,
        RedisModule,
        MailModule
    ],
    providers: [
        UserService, 
        UserSerializerService,
    ],
    controllers: [UserController],
    exports: [
        UserService, 
        UserSerializerService
        
    ], // ✅ Exporté pour être utilisé dans AuthModule
})
export class UserModule {}