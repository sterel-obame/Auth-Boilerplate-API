import { Injectable, OnModuleInit } from '@nestjs/common';
import { UserRegisteredEvent } from './events/user-registered.event';
import { PasswordChangedEvent } from './events/password-changed.event';
import { UserDeletedEvent } from './events/user-deleted.event';
import { NotificationService } from './events/notification.service';

@Injectable()
export class NotificationListener implements OnModuleInit {
    constructor(private readonly notificationService: NotificationService) {}

    onModuleInit() {
        process.on('user.registered', (event: UserRegisteredEvent) => {
            this.notificationService.handleUserRegistered(event);
        });

        process.on('user.passwordChanged', (event: PasswordChangedEvent) => {
            this.notificationService.handlePasswordChanged(event);
        });

        process.on('user.deleted', (event: UserDeletedEvent) => {
            this.notificationService.handleUserDeleted(event);
        });
    }
}