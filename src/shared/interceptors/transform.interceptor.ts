// src/shared/interceptors/transform.interceptor.ts
import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
} from '@nestjs/common';
import { map } from 'rxjs/operators';
import { UserSerializerService } from '@modules/user/serializers/user.serializer';

@Injectable()
export class TransformInterceptor implements NestInterceptor {
    constructor(private readonly userSerializerService: UserSerializerService) {}

    intercept(context: ExecutionContext, next: CallHandler) {
        return next.handle().pipe(
            map((data) => {
                // Si c'est un utilisateur ou un tableau d'utilisateurs → sérialiser
                if (data && typeof data === 'object') {
                    if (data.hasOwnProperty('_id') && data.hasOwnProperty('email')) {
                        return this.userSerializerService.serialize(data);
                    }
                    if (Array.isArray(data) && data.length > 0 && data[0].hasOwnProperty('_id')) {
                        return this.userSerializerService.serializeArray(data);
                    }
                }
                return data;
            }),
        );
    }
}