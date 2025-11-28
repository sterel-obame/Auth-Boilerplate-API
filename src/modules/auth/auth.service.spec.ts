// src/modules/auth/auth.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UserService } from '@modules/user/user.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@config/config.service';
import { TokenService } from '@modules/token/token.service';
import { MailService } from '@modules/mail/mail.service';
import { BadRequestException } from '@nestjs/common';
import { UserDocument } from '@modules/user/schemas/user.schema';
import { v4 as uuidv4 } from 'uuid';

// Mocks
const mockUserService = {
    findByEmail: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
};

const mockJwtService = {
    signAsync: jest.fn(),
};

const mockConfigService = {
    jwt: {
        secret: 'test-secret',
        refreshSecret: 'test-refresh-secret',
        accessExpiration: '15m',
        refreshExpiration: '7d',
    },
    get: jest.fn().mockReturnThis(),
};

const mockTokenService = {
    createToken: jest.fn(),
};

const mockMailService = {
    sendVerificationEmail: jest.fn(),
};

describe('AuthService', () => {
    let service: AuthService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                { provide: UserService, useValue: mockUserService },
                { provide: JwtService, useValue: mockJwtService },
                { provide: ConfigService, useValue: mockConfigService },
                { provide: TokenService, useValue: mockTokenService },
                { provide: MailService, useValue: mockMailService },
            ],
        }).compile();

        service = module.get<AuthService>(AuthService);
    });

    describe('register', () => {
        it('should throw BadRequestException if email already exists', async () => {
            mockUserService.findByEmail.mockResolvedValue({} as UserDocument);

            await expect(
                service.register({ email: 'test@example.com', password: 'Password123!', firstName: 'John', lastName: 'Doe' }, false),
            ).rejects.toThrow(BadRequestException);
        });

        it('should create user and send verification email', async () => {
            const mockUser = {
                _id: 'user-id',
                email: 'test@example.com',
                firstName: 'John',
                lastName: 'Doe',
                roles: ['user'],
                isEmailVerified: false,
                emailVerificationToken: 'token',
                emailVerificationExpires: new Date(Date.now() + 3600000),
            } as UserDocument;

            mockUserService.findByEmail.mockResolvedValue(null);
            mockUserService.create.mockResolvedValue(mockUser);
            mockMailService.sendVerificationEmail.mockResolvedValue(undefined);

            const result = await service.register(
                { email: 'test@example.com', password: 'Password123!', firstName: 'John', lastName: 'Doe' },
                false,
            );

            expect(result).toEqual(mockUser);
            expect(mockMailService.sendVerificationEmail).toHaveBeenCalledWith(
                'test@example.com',
                'token',
                false,
            );
        });
    });

    describe('validateUser', () => {
        it('should return payload if valid credentials', async () => {
            const mockUser = {
                _id: 'user-id',
                email: 'test@example.com',
                roles: ['user'],
                comparePassword: jest.fn().mockResolvedValue(true),
                toObject: jest.fn().mockReturnValue({
                _id: 'user-id',
                email: 'test@example.com',
                roles: ['user'],
                }),
            } as unknown as UserDocument;

            mockUserService.findByEmail.mockResolvedValue(mockUser);

            const result = await service.validateUser('test@example.com', 'password');

            expect(result).toEqual({
                sub: 'user-id',
                email: 'test@example.com',
                roles: ['user'],
            });
        });

        it('should return null if invalid password', async () => {
            const mockUser = {
                comparePassword: jest.fn().mockResolvedValue(false),
            } as unknown as UserDocument;

            mockUserService.findByEmail.mockResolvedValue(mockUser);

            const result = await service.validateUser('test@example.com', 'wrong');

            expect(result).toBeNull();
        });
    });
});