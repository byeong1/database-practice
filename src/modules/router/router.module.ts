import { Module } from '@nestjs/common';
import { ShardModule } from './shard/shard.module';
import { CourseModule } from './course/course.module';
import { BenchmarkModule } from './benchmark/benchmark.module';

@Module({
  imports: [ShardModule, CourseModule, BenchmarkModule],
})
export class RouterModule {}
