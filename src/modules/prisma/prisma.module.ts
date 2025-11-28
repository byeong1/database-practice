import {
  Global,
  Logger,
  Module,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { MASTER_DATABASE, SLAVE_DATABASE } from './prisma.constants';

const masterClient = new PrismaClient({
  datasources: { db: { url: process.env.MASTER_DATABASE_URL } },
});

const slaveClient = new PrismaClient({
  datasources: { db: { url: process.env.SLAVE_DATABASE_URL } },
});

@Global()
@Module({
  providers: [
    {
      provide: MASTER_DATABASE,
      useValue: masterClient,
    },
    {
      provide: SLAVE_DATABASE,
      useValue: slaveClient,
    },
  ],
  exports: [MASTER_DATABASE, SLAVE_DATABASE],
})
export class PrismaModule implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaModule.name);

  async onModuleInit() {
    await Promise.all([masterClient.$connect(), slaveClient.$connect()]);
    this.logger.log('Master(3307) + Slave(3308) connected');
  }

  async onModuleDestroy() {
    await Promise.all([masterClient.$disconnect(), slaveClient.$disconnect()]);
    this.logger.log('Database connections closed');
  }
}
