import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { UsersModule } from '../users/users.module';
import { AdminBootstrapService } from './admin-bootstrap.service';

@Module({
  imports: [ConfigModule, UsersModule],
  providers: [AdminBootstrapService],
})
export class BootstrapModule {}
