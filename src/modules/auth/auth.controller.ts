// src/modules/auth/auth.controller.ts
import {
    Controller,
    Post,
    Body,
    UseGuards,
    Request,
    HttpCode,
    HttpStatus,
    Headers,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard'; // ← On le créera après
import { LoginUserDto } from './dtos/login-user.dto';
import { RegisterUserDto } from './dtos/register-user.dto';
import { TokenResponseDto } from './dtos/token-response.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { TokenService } from '../token/token.service';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AUTH_ROUTES } from '@app/common/routes/auth-routes';
import { SUCCESS_MESSAGES } from '@app/common/constants/success-messages';
import { VerifyEmailDto } from './dtos/verify-email.dto';
import { ResendVerificationDto } from './dtos/resend-verification.dto';
import type { RefreshRequest } from './interfaces/refresh-request.interface';
import { RefreshTokenDto } from './dtos/refresh-token.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { LogoutDto } from './dtos/logout.dto';
import type { AuthRequest } from './interfaces/auth-request.interface';
import { ForgotPasswordDto } from './dtos/forgot-password.dto';
import { ResetPasswordDto } from './dtos/reset-password.dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@app/config/config.service';
import { getTtlFromExpiration } from '@app/common/helpers/time.helper';

// on doit modifier le header 'x-client-type' pour indiquer si c'est mobile ou web (mobile: code, web: token)
// Par défaut, on considère que c'est 'web' si l'en-tête est absent (utile pour Postman) 
@ApiTags('Authentification') // ← Pour Swagger
@Controller(AUTH_ROUTES.AUTH)
export class AuthController {
    private readonly logger = new Logger(AuthController.name); // ← Pour logger les erreurs
    constructor(
        private readonly authService: AuthService,
        private readonly tokenService: TokenService, // ← Ajoute cette ligne
        private readonly jwtService: JwtService,
        private readonly ConfigService: ConfigService,
    ) {}

    // ⚡ Nouvelle route pour s'inscrire (POST /auth/register) 
    @Post(AUTH_ROUTES.REGISTER)
    @UseGuards(ThrottlerGuard)
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Inscrire un nouvel utilisateur' })
    @ApiBody({ type: RegisterUserDto })
    @ApiResponse({ status: 201, description: 'Utilisateur créé avec succès', type: TokenResponseDto })
    @ApiResponse({ status: 400, description: 'Données invalides' })
    async register(
        @Body() registerUserDto: RegisterUserDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.authService.register(registerUserDto, isMobile);
        // ✅ Message générique, même si l'email existe déjà (évite de révéler l'existence d'un compte) 
        return { message: SUCCESS_MESSAGES.VERIFICATION_EMAIL_SENT };
    }

    // ⚡ Nouvelle route pour se connecter (POST /auth/login)
    @Post(AUTH_ROUTES.LOGIN)
    @HttpCode(HttpStatus.OK)
    @UseGuards(LocalAuthGuard, ThrottlerGuard) // ← Utilise le LocalAuthGuard et le ThrottlerGuard
    @ApiOperation({ summary: 'Se connecter avec email et mot de passe' })
    @ApiBody({ type: LoginUserDto })
    @ApiResponse({ status: 200, description: 'Authentification réussie', type: TokenResponseDto })
    @ApiResponse({ status: 401, description: 'Email ou mot de passe incorrect' })
    @ApiResponse({ status: 429, description: 'Trop de tentatives' })
    async login(@Request() req: RefreshRequest): Promise<TokenResponseDto> {
        return this.authService.generateTokens(req.user);
    }

    // ⚡ Nouvelle route pour rafraîchir le token
    @Post(AUTH_ROUTES.REFRESH)
    @HttpCode(HttpStatus.OK)
    @UseGuards(AuthGuard('refresh-jwt')) // ← Utilise la stratégie refresh
    @ApiOperation({ summary: 'Rafraîchir le token d\'accès' })
    @ApiBody({ schema: { type: 'object', properties: { refresh_token: { type: 'string' } } } })
    @ApiResponse({ status: 200, description: 'Nouveau token généré', type: TokenResponseDto })
    async refresh(
        @Body() refreshTokenDto: RefreshTokenDto, 
        @Request() req: RefreshRequest
    ): Promise<TokenResponseDto> {
        const { refresh_token } = refreshTokenDto;
        // ⚠️ Nettoie le payload pour éviter les champs superflus 
        // (par exemple, iat, exp, etc. qui pourraient être présents) 
        const cleanPayload: JwtPayload = {
            sub: req.user.sub,
            email: req.user.email,
            roles: req.user.roles,
            isEmailVerified: req.user.isEmailVerified,
        };
        try {
            await this.tokenService.revokeToken(refresh_token, req.user.sub);
        } catch (error) {
            this.logger.error('Échec de la révocation du refresh token', error);
            throw new InternalServerErrorException('Impossible de traiter la demande de renouvellement');
        }

        return this.authService.generateTokens(cleanPayload);
    }

    // ⚡ Nouvelle route pour la déconnexion (POST /auth/logout)
    @Post(AUTH_ROUTES.LOGOUT)
    @HttpCode(HttpStatus.OK)
    @UseGuards(JwtAuthGuard) // ← Nécessite d'être authentifié
    @ApiOperation({ summary: 'Déconnexion (révoque le refresh token)' })
    @ApiBody({ schema: { type: 'object', properties: { refresh_token: { type: 'string' } } } })
    @ApiResponse({ status: 200, description: SUCCESS_MESSAGES.LOGOUT_SUCCESS })
    async logout(
        @Body() logoutDto: LogoutDto,
        @Request() req: AuthRequest,
        @Headers('authorization') authHeader?: string,
    ): Promise<{ message: string }> {
        const { refresh_token } = logoutDto;
        const userId = req.user.sub;
        try {
            // 1. Révoquer le refresh token (avec vérification de propriété)
            await this.tokenService.revokeToken(refresh_token, userId);

            // 2. Révoquer l'access token courant
            if (authHeader?.startsWith('Bearer ')) {
                const accessToken = authHeader.substring(7);
                try {
                    const decoded = this.jwtService.decode(accessToken) as JwtPayload & { jti?: string };
                    if (decoded.jti) {
                        // Durée de révocation = durée de l'access token
                        // const ttl = this.getTtlFromExpiration(this.ConfigService.jwt.accessExpiration);
                        const ttl = getTtlFromExpiration(this.ConfigService.jwt.accessExpiration);
                        await this.tokenService.revokeAccessToken(decoded.jti, ttl);
                    }
                } catch (e) {
                    // Ignore les tokens invalides
                }
            }
        } catch (error) {
            this.logger.error(`Échec déconnexion utilisateur ${userId}`, error);
        }

        return { message: SUCCESS_MESSAGES.LOGOUT_SUCCESS };
    }

    // ⚡ Nouvelle route pour vérifier l'email (POST /auth/verify-email)
    @Post(AUTH_ROUTES.VERIFY_EMAIL)
    @UseGuards(ThrottlerGuard)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Vérifier l\'email (web: token, mobile: code)' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                token: { type: 'string', description: 'Token de vérification (web)' },
                code: { type: 'string', description: 'Code de vérification (mobile)' },
            },
        },
    })
    @ApiResponse({ status: 200, description: 'Email vérifié avec succès' })
    @ApiResponse({ status: 400, description: 'Token ou code invalide' })
    async verifyEmail(
        @Body() verifyDto: VerifyEmailDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.authService.verifyEmail(
            verifyDto.token, 
            verifyDto.code, 
            verifyDto.email,
            isMobile
        );
        return { message: SUCCESS_MESSAGES.EMAIL_VERIFIED };
    }

    // ⚡ Nouvelle route pour renvoyer l'email de vérification (POST /auth/resend-verification)
    @Post(AUTH_ROUTES.RESEND_VERIFICATION)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Renvoyer l\'email de vérification' })
    @ApiBody({ type: LoginUserDto }) // email seulement
    @ApiResponse({ status: 200, description: 'Email de vérification renvoyé' })
    async resendVerification(
        @Body() body: ResendVerificationDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.authService.resendVerificationEmail(body.email, isMobile);
        return { message: SUCCESS_MESSAGES.EMAIL_VERIFICATION_RESENT };
    }

    // ⚡ Nouvelle route pour demander une réinitialisation de mot de passe (POST /auth/forgot-password)
    @Post(AUTH_ROUTES.FORGOT_PASSWORD)
    @UseGuards(ThrottlerGuard)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Demander une réinitialisation de mot de passe' })
    @ApiBody({ type: LoginUserDto }) // email seulement
    @ApiResponse({ status: 200, description: 'Email de réinitialisation envoyé' })
    async forgotPassword(
        @Body() forgotPasswordDto: ForgotPasswordDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.authService.forgotPassword(forgotPasswordDto.email, isMobile);
        return { message: SUCCESS_MESSAGES.PASSWORD_RESET_EMAIL_SENT };
    }

    // ⚡ Nouvelle route pour réinitialiser le mot de passe (POST /auth/reset-password)
    @Post(AUTH_ROUTES.RESET_PASSWORD)
    @UseGuards(ThrottlerGuard)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Réinitialiser le mot de passe' })
    @ApiBody({ type: ResetPasswordDto })
    @ApiResponse({ status: 200, description: 'Mot de passe réinitialisé avec succès' })
    @ApiResponse({ status: 400, description: 'Code ou token invalide' })
    async resetPassword(
        @Body() body: ResetPasswordDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.authService.resetPassword(body.token, body.code, body.newPassword, isMobile);
        return { message: SUCCESS_MESSAGES.PASSWORD_RESET_SUCCESS };
    }
}
