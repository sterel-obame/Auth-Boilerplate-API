// src/modules/auth/auth.controller.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { ConfigModule } from '@config/config.module';

describe('AuthController (e2e)', () => {
    let app: INestApplication;
    let mongoServer: MongoMemoryServer;

    beforeAll(async () => {
        // ⚡ Démarrer une DB en mémoire
        mongoServer = await MongoMemoryServer.create();
        process.env.MONGODB_URI = mongoServer.getUri();

        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
        await mongoServer.stop();
    });

    describe('/auth/register (POST)', () => {
        it('should register a new user', () => {
            return request(app.getHttpServer())
                .post('/auth/register')
                .send({
                    email: 'e2e@test.com',
                    password: 'Password123!',
                    firstName: 'E2E',
                    lastName: 'Test',
                })
                .expect(201)
                .expect((res) => {
                    expect(res.body.email).toBe('e2e@test.com');
                    expect(res.body.firstName).toBe('E2E');
                });
        });

        it('should return 400 if email already exists', async () => {
            // Premier enregistrement
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({
                    email: 'duplicate@test.com',
                    password: 'Password123!',
                    firstName: 'Dup',
                    lastName: 'Test',
                })
                .expect(201);

            // Deuxième enregistrement → échec
            return request(app.getHttpServer())
                .post('/auth/register')
                .send({
                    email: 'duplicate@test.com',
                    password: 'Password123!',
                    firstName: 'Dup',
                    lastName: 'Test',
                })
                .expect(400);
        });
    });

    describe('/auth/login (POST)', () => {
        beforeAll(async () => {
            // Créer un utilisateur pour le test de login
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({
                    email: 'login@test.com',
                    password: 'Password123!',
                    firstName: 'Login',
                    lastName: 'Test',
                });
        });

        it('should login with valid credentials', () => {
        return request(app.getHttpServer())
            .post('/auth/login')
            .send({
                email: 'login@test.com',
                password: 'Password123!',
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.access_token).toBeDefined();
                expect(res.body.refresh_token).toBeDefined();
            });
        });

        it('should return 401 with invalid credentials', () => {
            return request(app.getHttpServer())
                .post('/auth/login')
                .send({
                    email: 'login@test.com',
                    password: 'wrong',
                })
                .expect(401);
        });
    });
});