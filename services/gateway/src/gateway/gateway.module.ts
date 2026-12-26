import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { GatewayController } from './gateway.controller';
import { ProxyService } from './proxy.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
          throw new Error('JWT_SECRET est obligatoire (même valeur que dans le service users).');
        }
        return { secret };
      },
    }),
  ],
  controllers: [GatewayController],
  providers: [ProxyService],
})
export class GatewayModule {}
