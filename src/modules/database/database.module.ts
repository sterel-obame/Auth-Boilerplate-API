// src/modules/database/database.module.ts
import { Inject, Logger, Module, OnModuleInit } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { ConfigService } from '@config/config.service';
import { Connection } from 'mongoose';
import { ConfigModule } from '@config/config.module'; 

@Module({
    imports: [
        ConfigModule,
        MongooseModule.forRootAsync({
            imports: [ConfigModule], 
            useFactory: async (configService: ConfigService) => {
                const uri = configService.database.uri;
                return {
                    uri,
                    serverSelectionTimeoutMS: 5000,
                    socketTimeoutMS: 45000,
                    maxPoolSize: 10,
                    retryWrites: true,
                    retryReads: true,
                    tls: true,
                };
            },
            inject: [ConfigService],
        }),
    ],
})
export class DatabaseModule implements OnModuleInit {
    private readonly logger = new Logger(DatabaseModule.name);
    constructor(
        @Inject(getConnectionToken()) private readonly connection: Connection,
        private readonly configService: ConfigService,
    ) {}

    async onModuleInit() {
        this.connection.on('connected', () => {
            this.logger.log('🟢 MongoDB connecté à : on a caché 😂😂😂');
            // this.logger.log('🟢 MongoDB connecté à :', this.configService.database.uri);
        });

        this.connection.on('error', (err) => {
            this.logger.error('🔴 Erreur de connexion MongoDB :', err);
        });

        this.connection.on('disconnected', () => {
            this.logger.warn('🟡 MongoDB déconnecté');
        });

        this.connection.on('reconnected', () => {
            this.logger.log('🟢 MongoDB reconnecté');
        });

        if (this.configService.app.env === 'development') {
            await this.testConnection();
        }
    }

    private async testConnection() {
        if (!this.connection || !this.connection.db) {
            this.logger.error('❌ Connexion MongoDB non initialisée');
            process.exit(1);
        }

        try {
            await this.connection.db.admin().ping();
            this.logger.log('✅ Test de connexion MongoDB : OK');
        } catch (err) {
            this.logger.error('❌ Échec du test de connexion MongoDB');
            process.exit(1);
        }
    }
}