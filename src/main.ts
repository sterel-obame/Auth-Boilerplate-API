import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import helmet from 'helmet'; // ← Ajoute cette ligne
import { HttpExceptionFilter } from './shared/security/filters/http-exception.filter';
import { setupSwagger } from './docs/swagger-config';
import * as path from 'path';


const logger = new Logger('Bootstrap');

async function bootstrap() {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);

    // ⚡ Sécurité des headers
    app.use(helmet());
    
    // ⚡ CORS - à adapter en prod
    app.enableCors({
        origin: (origin, callback) => {
            // Autoriser les requêtes sans origine (React Native, mobile apps, Postman)
            if (!origin) {
                return callback(null, true);
            }

            // Domaines autorisés
            const allowedOrigins = [
                'http://localhost:3000',
                'http://localhost:4200', 
                'http://localhost:5173',
                'http://localhost:8081', // React Native Metro Bundler
                'exp://localhost:19000', // Expo
            ];

            // En production, ajoute tes domaines
            if (process.env.NODE_ENV === 'production') {
                allowedOrigins.push('https://tonfrontend.com');
            }

            if (allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            // Pour le développement, on peut être plus permissif
            if (process.env.NODE_ENV !== 'production') {
                logger.log('CORS - Origine autorisée pour le dev:', origin);
                return callback(null, true);
            }

            callback(new Error('Not allowed by CORS'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: [
            'Content-Type', 
            'Authorization', 
            'X-Device-Type',
            'User-Agent',
            'X-Requested-With'
        ],
        exposedHeaders: ['Authorization'],
    });

    // ⚡ Filtre global des exceptions
    app.useGlobalFilters(new HttpExceptionFilter());

    // ⚡ Active ValidationPipe globalement
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true, // ← Supprime les propriétés non définies dans le DTO
            forbidNonWhitelisted: true, // ← Renvoie une erreur si des propriétés inconnues sont envoyées
            transform: true, // ← Transforme les payloads en instances de classe
            transformOptions: {
                enableImplicitConversion: true, // ← Convertit automatiquement les types (ex: string → number)
            },
        }),
    );

    // ⚡ Servir les fichiers uploadés
    app.useStaticAssets(path.join(process.cwd(), 'uploads'), {
        prefix: '/uploads',
    });

    // ⚡ Documentation Swagger
    if (process.env.NODE_ENV !== 'production') {
        setupSwagger(app);
    }

    await app.listen(3000);
    logger.log(`🚀 Application démarrée sur http://localhost:3000`);
}
bootstrap()
    .catch(err => {
        logger.error('🚨 Échec critique au démarrage de l’application :');
        logger.error(err);
        process.exit(1); // Arrêt du processus avec code d'erreur
    });