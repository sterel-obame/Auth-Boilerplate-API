// src/modules/auth/auth.module.ts
import { Module, Provider } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { UserModule } from '@modules/user/user.module';
import { AuthService } from './auth.service';
import { LocalStrategy } from './strategies/local.strategy';
import { ConfigService } from '@config/config.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { TransformInterceptor } from '@app/shared/interceptors/transform.interceptor';
import { UserSerializerService } from '../user/serializers/user.serializer';
import { AuthController } from './auth.controller';
import { RefreshJwtStrategy } from './strategies/refresh-jwt.strategy';
import { TokenModule } from '../token/token.module';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MailModule } from '../mail/mail.module';
import { JwtStrategy } from './strategies/jwt.strategy';
import { RedisModule } from '../redis/redis.module';

const interceptorProvider: Provider = {
    provide: APP_INTERCEPTOR,
    useClass: TransformInterceptor,
};

@Module({
    imports: [
        UserModule,
        TokenModule,
        MailModule,
        PassportModule,
        RedisModule,
        JwtModule.registerAsync({
            useFactory: async (configService: ConfigService) => ({
                secret: configService.jwt.secret,
                signOptions: { expiresIn: configService.jwt.accessExpiration },
            }),
            inject: [ConfigService],
        }),
    ],
    controllers: [AuthController],
    providers: [    
        AuthService,
        LocalStrategy,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        TransformInterceptor,
        interceptorProvider,
        UserSerializerService,
        RefreshJwtStrategy,
    ],
    exports: [AuthService, JwtAuthGuard, RolesGuard], // ← Exporte JwtAuthGuard et RolesGuard
})
export class AuthModule {}