import {
    Controller,
    Get,
    Patch,
    Post,
    Delete,
    Body,
    UseGuards,
    Request,
    HttpCode,
    HttpStatus,
    NotFoundException,
    BadRequestException,
    Headers,
} from '@nestjs/common';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { UserService } from './user.service';
import { UpdateUserDto } from './dtos/update-user.dto';
import { ChangePasswordDto } from './dtos/change-password.dto';
import { UserSerializerService } from './serializers/user.serializer';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { USER_ROUTES } from '@app/common/routes/user-routes';
import { SUCCESS_MESSAGES } from '@app/common/constants/success-messages';
import { ERROR_MESSAGES } from '@app/common/constants/error-messages';
import { UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerOptions } from '@modules/upload/multer.config';
import { UploadService } from '../upload/upload.service';
import type { AuthRequest } from '../auth/interfaces/auth-request.interface';
import { ChangeEmailDto } from './dtos/change-email.dto';
import { ThrottlerGuard } from '@nestjs/throttler';

@ApiTags('User')
@Controller(USER_ROUTES.USER)
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@ApiBearerAuth('access-token')
export class UserController {
    constructor(
        private readonly userService: UserService,
        private readonly userSerializerService: UserSerializerService,
        private readonly uploadService: UploadService,
    ) {}

    @Get(USER_ROUTES.PROFILE)
    @ApiOperation({ summary: 'Obtenir le profil de l\'utilisateur connecté' })
    @ApiResponse({ status: 200, description: 'Profil récupéré', type: Object })
    async getProfile(@Request() req: AuthRequest): Promise<any> {
        const user = await this.userService.findByIdAndNotDeleted(req.user.sub);
        if (!user) {
            throw new NotFoundException(ERROR_MESSAGES.USER_NOT_FOUND);
        }

        const serializedUser = this.userSerializerService.serialize(user);
        // ⚡ Ajoute l'URL Gravatar si pas d'avatar
        if (!serializedUser.avatar) {
            serializedUser.avatar = 'http://localhost:3000/uploads/avatars/avatar-default.png';// Exemple d'URL par défaut pour l'avatar
        }

        return serializedUser;
    }

    @Patch(USER_ROUTES.UPDATE_PROFILE)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Mettre à jour le profil' })
    @ApiResponse({ status: 200, description: SUCCESS_MESSAGES.PROFILE_UPDATED, type: Object })
    async updateProfile(@Request() req: AuthRequest, @Body() updateUserDto: UpdateUserDto): Promise<any> {
        const user = await this.userService.updateProfile(req.user.sub, updateUserDto);
        if (!user) {
            throw new NotFoundException(ERROR_MESSAGES.USER_NOT_FOUND);
        }
        return this.userSerializerService.serialize(user);
    }

    @Post(USER_ROUTES.CHANGE_PASSWORD)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Changer de mot de passe' })
    @ApiResponse({ status: 200, description: SUCCESS_MESSAGES.PASSWORD_CHANGED })
    @ApiResponse({ status: 400, description: ERROR_MESSAGES.INCORRECT_OLD_PASSWORD })
    async changePassword(@Request() req: AuthRequest, @Body() changePasswordDto: ChangePasswordDto): Promise<{ message: string }> {
        const success = await this.userService.changePassword(
            req.user.sub,
            changePasswordDto.oldPassword,
            changePasswordDto.newPassword,
        );
        if (!success) {
            throw new BadRequestException(ERROR_MESSAGES.INCORRECT_OLD_PASSWORD);
        }
        return { message: SUCCESS_MESSAGES.PASSWORD_CHANGED };
    }

    @Delete(USER_ROUTES.DELETE_ACCOUNT)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Supprimer le compte' })
    @ApiResponse({ status: 200, description: SUCCESS_MESSAGES.ACCOUNT_DELETED })
    async deleteAccount(@Request() req: AuthRequest): Promise<{ message: string }> {
        const success = await this.userService.deleteAccount(req.user.sub);
        if (!success) {
            throw new NotFoundException(ERROR_MESSAGES.USER_NOT_FOUND);
        }
        return { message: SUCCESS_MESSAGES.ACCOUNT_DELETED };
    }

    // ⚡ Endpoints pour l'upload et la suppression d'avatar
    // ---------------------------------------------------
    // ---------------------------------------------------
    @Post(USER_ROUTES.UPLOAD_AVATAR)
    @UseInterceptors(FileInterceptor('avatar', multerOptions))
    @ApiOperation({ summary: 'Uploader un avatar' })
    @ApiResponse({ status: 200, description: 'Avatar uploadé avec succès', type: Object })
    async uploadAvatar(@Request() req: AuthRequest, @UploadedFile() file): Promise<any> {
        if (!file) {
            throw new BadRequestException('Fichier non fourni ou invalide');
        }

        const user = await this.userService.findByIdAndNotDeleted(req.user.sub);
        if (!user) {
            throw new NotFoundException('Utilisateur non trouvé');
        }

        // ⚡ Supprime l'ancien avatar si existe
        if (user.avatar) {
            const oldFilename = user.avatar.split('/').pop();
            if (oldFilename) {
                this.uploadService.deleteAvatar(oldFilename);
            }
        }

        const avatarUrl = this.uploadService.getAvatarUrl(file.filename);
        const updatedUser = await this.userService.updateProfile(req.user.sub, { avatar: avatarUrl });
        if (!updatedUser) {
            throw new NotFoundException('Utilisateur non trouvé');
        }
        return this.userSerializerService.serialize(updatedUser);
    }

    // ---------------------------------------------------------------------------------------------------
    // ---------------------------------------------------------------------------------------------------
    // ⚡ Injection du service d'upload pour gérer les avatars
    @Delete(USER_ROUTES.DELETE_AVATAR)
    @ApiOperation({ summary: 'Supprimer l\'avatar' })
    @ApiResponse({ status: 200, description: 'Avatar supprimé avec succès' })
    async deleteAvatar(@Request() req: AuthRequest): Promise<{ message: string }> {
        const user = await this.userService.findByIdAndNotDeleted(req.user.sub);
        if (!user || !user.avatar) {
            throw new NotFoundException('Avatar non trouvé');
        }

        const filename = user.avatar.split('/').pop();
        if (filename) {
            this.uploadService.deleteAvatar(filename);
        }

        await this.userService.updateProfile(req.user.sub, { avatar: undefined });
        return { message: 'Avatar supprimé avec succès' };
    }

    // Endpoint pour demander un changement d'email 
    @Post('change-email')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Demander un changement d\'email' })
    @ApiBody({ type: ChangeEmailDto })
    async changeEmail(
        @Request() req: AuthRequest,
        @Body() changeEmailDto: ChangeEmailDto,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.userService.changeEmail(req.user.sub, changeEmailDto.newEmail, isMobile);
        return { message: 'Un email de vérification a été envoyé à la nouvelle adresse' };
    }

    // Endpoint pour vérifier le nouvel email avec code/token de vérification 
    @Post('verify-new-email')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Vérifier le nouveau email' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                token: { type: 'string', description: 'Token (web)' },
                code: { type: 'string', description: 'Code (mobile)' },
            },
        },
    })
    async verifyNewEmail(
        @Request() req: AuthRequest,
        @Body() body: { token?: string; code?: string },
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.userService.verifyNewEmail(
            req.user.sub,
            body.token,
            body.code,
            isMobile
        );
        return { message: 'Email mis à jour avec succès' };
    }

    // une route pour renvoyer le code/token de vérification pour le nouvel email quand l'utilisateur change d'email
    @Post('resend-new-email-verification')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Renvoyer le code/token de vérification pour le nouvel email' })
    async resendNewEmailVerification(
        @Request() req,
        @Headers('x-client-type') clientType: 'web' | 'mobile' = 'web',
    ): Promise<{ message: string }> {
        const isMobile = clientType === 'mobile';
        await this.userService.resendNewEmailVerification(req.user.sub, isMobile);
        return { message: 'Email de vérification renvoyé' };
    }
}