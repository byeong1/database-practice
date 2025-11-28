import { Controller, Get, Query } from '@nestjs/common';
import { BenchmarkService } from './benchmark.service';

@Controller('benchmark')
export class BenchmarkController {
  constructor(private readonly benchmarkService: BenchmarkService) {}

  // GET /benchmark/normalized-vs-denormalized?day=1
  @Get('normalized-vs-denormalized')
  async compareNormalizedVsDenormalized(@Query('day') day = '1') {
    return this.benchmarkService.compareNormalizedVsDenormalized(parseInt(day));
  }

  // GET /benchmark/connection-pool?concurrency=100
  @Get('connection-pool')
  async testConnectionPool(@Query('concurrency') concurrency = '100') {
    return this.benchmarkService.testConnectionPool(parseInt(concurrency));
  }

  // GET /benchmark/without-pool?count=10
  @Get('without-pool')
  async testWithoutPool(@Query('count') count = '10') {
    return this.benchmarkService.testWithoutPool(parseInt(count));
  }

  // GET /benchmark/pool-comparison?count=10
  @Get('pool-comparison')
  async comparePoolVsNoPool(@Query('count') count = '10') {
    return this.benchmarkService.comparePoolVsNoPool(parseInt(count));
  }

  // GET /benchmark/pool-exhaustion?sleep=3&concurrency=10
  @Get('pool-exhaustion')
  async testPoolExhaustion(
    @Query('sleep') sleep = '3',
    @Query('concurrency') concurrency = '10',
  ) {
    return this.benchmarkService.testPoolExhaustion(
      parseInt(sleep),
      parseInt(concurrency),
    );
  }

  // GET /benchmark/pagination?page=100&pageSize=100
  @Get('pagination')
  async comparePagination(
    @Query('page') page = '100',
    @Query('pageSize') pageSize = '100',
  ) {
    return this.benchmarkService.comparePagination(
      parseInt(page),
      parseInt(pageSize),
    );
  }
}
