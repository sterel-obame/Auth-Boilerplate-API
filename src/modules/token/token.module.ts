// src/modules/token/token.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TokenService } from './token.service';
import { Token, TokenSchema } from './schemas/token.schema';
import { RedisModule } from '../redis/redis.module';

@Module({
    imports: [
        MongooseModule.forFeature([{ name: Token.name, schema: TokenSchema }]),
        RedisModule,
    ],
    providers: [TokenService],
    exports: [TokenService],
})
export class TokenModule {}