// src/docs/swagger-config.ts
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
    const config = new DocumentBuilder()
        .setTitle('Auth Boilerplate API')
        .setDescription('API d\'authentification sécurisée avec Nest.js, MongoDB, et JWT')
        .setVersion('1.0')
        .addTag('Auth', 'Routes d\'authentification (login, register, refresh, logout)')
        .addTag('User', 'Gestion des utilisateurs (profil, mise à jour)')
        .addBearerAuth(
            {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                name: 'JWT',
                description: 'Entrez votre JWT token',
                in: 'header',
            },
            'access-token', // ← Nom de la sécurité
        )
        .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document, {
        swaggerOptions: {
            persistAuthorization: true, // ← Garde le token entre les reloads
        },
    });
}