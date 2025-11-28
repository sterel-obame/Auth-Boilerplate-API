import { Module } from '@nestjs/common';
import { MailModule } from '@modules/mail/mail.module';
import { UserModule } from '@modules/user/user.module';
import { NotificationService } from './notification.service';
import { NotificationListener } from '../notification.listener';

@Module({
    imports: [MailModule, UserModule],
    providers: [NotificationService, NotificationListener],
    exports: [NotificationService],
})
export class NotificationModule {}