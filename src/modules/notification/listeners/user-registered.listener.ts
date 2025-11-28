import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Injectable } from '@nestjs/common';
import { UserRegisteredEvent } from '../events/user-registered.event';
import { NotificationService } from '../events/notification.service';

@Injectable()
@EventsHandler(UserRegisteredEvent)
export class UserRegisteredListener implements IEventHandler<UserRegisteredEvent> {
    constructor(private readonly notificationService: NotificationService) {}

    handle(event: UserRegisteredEvent): void {
        this.notificationService.handleUserRegistered(event);
    }
}