import { Injectable, Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { MASTER_DATABASE, SLAVE_DATABASE } from '../../prisma/prisma.constants';

@Injectable()
export class BenchmarkService {
  constructor(
    @Inject(MASTER_DATABASE) private readonly master: PrismaClient,
    @Inject(SLAVE_DATABASE) private readonly slave: PrismaClient,
  ) {}

  /**
   * 정규화 vs 비정규화 쿼리 성능 비교
   * 특정 요일에 진행되는 강의 조회
   */
  async compareNormalizedVsDenormalized(dayIndex = 1) {
    // dayIndex: 0=일, 1=월, 2=화, 3=수, 4=목, 5=금, 6=토

    // 1. 정규화 방식 (JOIN) - 읽기 → slave
    const normalizedStart = Date.now();
    const dayToWeek = await this.slave.dayToWeek.findFirst({
      skip: dayIndex,
      orderBy: { id: 'asc' },
    });

    let normalizedCount = 0;
    if (dayToWeek) {
      normalizedCount = await this.slave.mapCourseDayToWeek.count({
        where: { dayToWeekId: dayToWeek.id },
      });
    }
    const normalizedTime = Date.now() - normalizedStart;

    // 2. 비정규화 방식 (bitmask LIKE) - 읽기 → slave
    const denormalizedStart = Date.now();

    // Raw query로 정확한 bitmask 검색
    const rawResult = await this.slave.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM course_test
      WHERE SUBSTRING(days_bitmask, ${dayIndex + 1}, 1) = '1'
    `;
    const denormalizedCountRaw = Number(rawResult[0]?.count || 0);
    const denormalizedTime = Date.now() - denormalizedStart;

    const days = ['일', '월', '화', '수', '목', '금', '토'];

    return {
      day: days[dayIndex],
      normalized: {
        method: 'JOIN (map_course_day_to_week)',
        count: normalizedCount,
        time: `${normalizedTime}ms`,
      },
      denormalized: {
        method: 'bitmask SUBSTRING',
        count: denormalizedCountRaw,
        time: `${denormalizedTime}ms`,
      },
      winner: normalizedTime < denormalizedTime ? 'normalized' : 'denormalized',
      timeDiff: `${Math.abs(normalizedTime - denormalizedTime)}ms`,
      source: 'slave(3308)',
    };
  }

  /**
   * 커넥션 풀 성능 테스트
   * 동시 쿼리 실행
   */
  async testConnectionPool(concurrency = 100) {
    const startTime = Date.now();

    const promises: Promise<any>[] = [];
    for (let i = 0; i < concurrency; i++) {
      promises.push(this.slave.course.findFirst());
    }

    await Promise.all(promises);

    const totalTime = Date.now() - startTime;
    return {
      message: `${concurrency}개 동시 쿼리 완료`,
      time: `${totalTime}ms`,
      avgPerQuery: `${(totalTime / concurrency).toFixed(2)}ms`,
      source: 'slave(3308)',
    };
  }

  /**
   * 커넥션 풀 없이 테스트 (매번 새 연결)
   */
  async testWithoutPool(queryCount = 10) {
    const startTime = Date.now();

    for (let i = 0; i < queryCount; i++) {
      const client = new PrismaClient({
        datasources: { db: { url: process.env.SLAVE_DATABASE_URL } },
      });
      await client.$connect();
      await client.course.findFirst();
      await client.$disconnect();
    }

    const totalTime = Date.now() - startTime;
    return {
      message: `${queryCount}개 쿼리 완료 (매번 새 연결)`,
      time: `${totalTime}ms`,
      avgPerQuery: `${(totalTime / queryCount).toFixed(2)}ms`,
    };
  }

  /**
   * 커넥션 풀 vs 새 연결 비교
   */
  async comparePoolVsNoPool(queryCount = 10) {
    // 1. 커넥션 풀 사용
    const poolStart = Date.now();
    for (let i = 0; i < queryCount; i++) {
      await this.slave.course.findFirst();
    }
    const poolTime = Date.now() - poolStart;

    // 2. 매번 새 연결
    const noPoolStart = Date.now();
    for (let i = 0; i < queryCount; i++) {
      const client = new PrismaClient({
        datasources: { db: { url: process.env.SLAVE_DATABASE_URL } },
      });
      await client.$connect();
      await client.course.findFirst();
      await client.$disconnect();
    }
    const noPoolTime = Date.now() - noPoolStart;

    return {
      queryCount,
      withPool: {
        time: `${poolTime}ms`,
        avgPerQuery: `${(poolTime / queryCount).toFixed(2)}ms`,
      },
      withoutPool: {
        time: `${noPoolTime}ms`,
        avgPerQuery: `${(noPoolTime / queryCount).toFixed(2)}ms`,
      },
      speedup: `${(noPoolTime / poolTime).toFixed(2)}x faster with pool`,
    };
  }

  /**
   * 커넥션 고갈 테스트 (느린 쿼리)
   */
  async testPoolExhaustion(sleepSeconds = 3, concurrency = 10) {
    const startTime = Date.now();

    try {
      const promises: Promise<any>[] = [];
      for (let i = 0; i < concurrency; i++) {
        promises.push(
          this.slave.$queryRaw`SELECT SLEEP(${sleepSeconds})`.then(() => {
            console.log(`쿼리 ${i + 1} 완료: ${Date.now() - startTime}ms`);
          }),
        );
      }

      await Promise.all(promises);

      return {
        message: '모든 쿼리 완료',
        time: `${Date.now() - startTime}ms`,
        concurrency,
        sleepSeconds,
      };
    } catch (error: any) {
      return {
        message: '커넥션 고갈 발생!',
        error: error.message,
        time: `${Date.now() - startTime}ms`,
      };
    }
  }

  /**
   * 페이지네이션 성능 비교: OFFSET vs Cursor
   */
  async comparePagination(page = 100, pageSize = 100) {
    // 1. OFFSET 방식
    const offsetStart = Date.now();
    await this.slave.course.findMany({
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { id: 'asc' },
    });
    const offsetTime = Date.now() - offsetStart;

    // 2. Cursor 방식 (ID 기반)
    const cursorStart = Date.now();
    const cursorId = BigInt((page - 1) * pageSize);
    await this.slave.course.findMany({
      take: pageSize,
      cursor: { id: cursorId },
      skip: 1,
      orderBy: { id: 'asc' },
    });
    const cursorTime = Date.now() - cursorStart;

    return {
      page,
      pageSize,
      offset: {
        method: 'OFFSET/LIMIT',
        time: `${offsetTime}ms`,
      },
      cursor: {
        method: 'Cursor-based',
        time: `${cursorTime}ms`,
      },
      winner: offsetTime < cursorTime ? 'offset' : 'cursor',
      note: 'Cursor is faster for large offsets (page > 1000)',
      source: 'slave(3308)',
    };
  }
}
