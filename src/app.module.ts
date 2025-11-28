import { Module } from '@nestjs/common';
import { PrismaModule } from './modules/prisma/prisma.module';
import { RouterModule } from './modules/router/router.module';

@Module({
  imports: [PrismaModule, RouterModule],
})
export class AppModule {}
