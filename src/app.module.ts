// src/app.module.ts
import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigService } from '@config/config.service';
import { ConfigModule } from '@config/config.module';
import { DatabaseModule } from '@modules/database/database.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { TokenModule } from './modules/token/token.module';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { RedisModule } from './modules/redis/redis.module';

@Module({
  imports: [
    ConfigModule,
    EventEmitterModule.forRoot(),
    RedisModule,
    // Module de journalisation Winston avec console colorée et timestamps 
    WinstonModule.forRoot({
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.ms(),
            winston.format.colorize({ all: true }),
            winston.format.printf(
              (info) => `${info.timestamp} ${info.level} [${info.context}] ${info.message}`,
            ),
          ),
        }),
      ],
    }),
    // Configuration dynamique du ThrottlerModule pour la limitation de débit (global) de requêtes HTTP
    ThrottlerModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            ttl: configService.throttle.ttl * 1000, // ⚠️ En millisecondes maintenant
            limit: configService.throttle.limit,
          },
        ],
      }),
      inject: [ConfigService],
    }),
    DatabaseModule,
    UserModule,       // ✅ Module User
    AuthModule,    // AuthModule à importer ici
    TokenModule,  // ← Ajoute cette ligne
  ],
})
export class AppModule {}