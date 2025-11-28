import { Module } from '@nestjs/common';
import { PrismaModule } from './modules/prisma/prisma.module';
import { RouterModule } from './modules/router/router.module';
import { BackupModule } from './modules/backup/backup.module';

@Module({
  imports: [PrismaModule, RouterModule, BackupModule],
})
export class AppModule {}
