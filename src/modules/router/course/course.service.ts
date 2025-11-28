import { Injectable, Inject } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { MASTER_DATABASE, SLAVE_DATABASE } from '../../prisma/prisma.constants';

@Injectable()
export class CourseService {
  private courseCounter = 0;
  private dayToWeekIds: bigint[] = [];

  constructor(
    @Inject(MASTER_DATABASE) private readonly master: PrismaClient,
    @Inject(SLAVE_DATABASE) private readonly slave: PrismaClient,
  ) {}

  // 요일 초기화 (쓰기 → master)
  async initializeDays(): Promise<void> {
    const days = [
      { valueEn: 'SUN', valueKr: '일' },
      { valueEn: 'MON', valueKr: '월' },
      { valueEn: 'TUE', valueKr: '화' },
      { valueEn: 'WED', valueKr: '수' },
      { valueEn: 'THU', valueKr: '목' },
      { valueEn: 'FRI', valueKr: '금' },
      { valueEn: 'SAT', valueKr: '토' },
    ];

    for (const day of days) {
      await this.master.dayToWeek.upsert({
        where: { valueEn: day.valueEn },
        update: {},
        create: day,
      });
    }

    const allDays = await this.master.dayToWeek.findMany();
    this.dayToWeekIds = allDays.map((d) => d.id);
    console.log('✅ Days initialized:', this.dayToWeekIds.length);
  }

  // 과목명 생성
  private generateCourseTitle(): string {
    const subjects = [
      '데이터베이스', '알고리즘', '운영체제', '네트워크',
      '소프트웨어공학', '인공지능', '머신러닝', '웹개발',
      '모바일프로그래밍', '컴퓨터구조',
    ];
    const levels = ['기초', '중급', '고급', '심화'];
    const subject = subjects[Math.floor(Math.random() * subjects.length)];
    const level = levels[Math.floor(Math.random() * levels.length)];
    return `${subject} ${level} ${this.courseCounter++}`;
  }

  // 날짜 생성
  private generateDate(future = true): Date {
    const now = new Date();
    const offset = Math.floor(Math.random() * 365) * (future ? 1 : -1);
    return new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
  }

  // bitmask 생성 (예: "0101010" = 월,수,금)
  private generateDaysBitmask(): string {
    const bitmask = Array(7).fill('0');
    const dayCount = Math.floor(Math.random() * 7) + 1;
    const selectedDays = this.shuffleArray([0, 1, 2, 3, 4, 5, 6]).slice(0, dayCount);
    selectedDays.forEach((day) => (bitmask[day] = '1'));
    return bitmask.join('');
  }

  private shuffleArray<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // 데이터 생성 (쓰기 → master)
  async generate(count: number, batchSize = 1000): Promise<{ message: string; time: string; count: number }> {
    await this.initializeDays();

    const startTime = Date.now();
    let inserted = 0;

    while (inserted < count) {
      const currentBatch = Math.min(batchSize, count - inserted);

      // 1. Course 생성
      const courses: Prisma.CourseCreateManyInput[] = [];
      for (let i = 0; i < currentBatch; i++) {
        courses.push({
          title: this.generateCourseTitle(),
          startDate: this.generateDate(true),
          endDate: this.generateDate(true),
          description: '테스트 강의 설명입니다.',
        });
      }

      const result = await this.master.course.createMany({
        data: courses,
        skipDuplicates: true,
      });

      // 2. 매핑 생성 (각 과목당 1-3개 요일)
      const lastCourses = await this.master.course.findMany({
        orderBy: { id: 'desc' },
        take: result.count,
        select: { id: true },
      });

      const mappings: Prisma.MapCourseDayToWeekCreateManyInput[] = [];
      for (const course of lastCourses) {
        const dayCount = Math.floor(Math.random() * 3) + 1;
        const selectedDays = this.shuffleArray([...this.dayToWeekIds]).slice(0, dayCount);
        for (const dayId of selectedDays) {
          mappings.push({ courseId: course.id, dayToWeekId: dayId });
        }
      }

      await this.master.mapCourseDayToWeek.createMany({
        data: mappings,
        skipDuplicates: true,
      });

      // 3. CourseTest 생성 (bitmask 방식)
      const courseTests: Prisma.CourseTestCreateManyInput[] = [];
      for (let i = 0; i < currentBatch; i++) {
        courseTests.push({
          title: this.generateCourseTitle(),
          startDate: this.generateDate(true),
          endDate: this.generateDate(true),
          description: '테스트 강의 설명입니다.',
          daysBitmask: this.generateDaysBitmask(),
        });
      }

      await this.master.courseTest.createMany({
        data: courseTests,
        skipDuplicates: true,
      });

      inserted += currentBatch;

      if (inserted % 10000 === 0) {
        console.log(`📊 Generated: ${inserted.toLocaleString()} / ${count.toLocaleString()}`);
      }
    }

    const totalTime = Date.now() - startTime;
    return {
      message: '데이터 생성 완료',
      time: `${(totalTime / 1000).toFixed(2)}s`,
      count: inserted,
    };
  }

  // 통계 조회 (읽기 → slave)
  async getStats() {
    const [courseCount, courseTestCount, mappingCount, dayCount] = await Promise.all([
      this.slave.course.count(),
      this.slave.courseTest.count(),
      this.slave.mapCourseDayToWeek.count(),
      this.slave.dayToWeek.count(),
    ]);

    return {
      courses: courseCount,
      courseTests: courseTestCount,
      mappings: mappingCount,
      days: dayCount,
      source: 'slave(3308)',
    };
  }

  // Full Scan (courses) - 읽기 → slave
  async scanCourses(batchSize = 10000): Promise<{ count: number; time: string; speed: number; source: string }> {
    const startTime = Date.now();
    let count = 0;
    let cursor: bigint | undefined = undefined;

    while (true) {
      const args: Prisma.CourseFindManyArgs = {
        take: batchSize,
        orderBy: { id: 'asc' },
      };

      if (cursor) {
        args.skip = 1;
        args.cursor = { id: cursor };
      }

      const courses = await this.slave.course.findMany(args);
      if (courses.length === 0) break;

      count += courses.length;
      cursor = courses[courses.length - 1].id;
    }

    const totalTime = Date.now() - startTime;
    return {
      count,
      time: `${(totalTime / 1000).toFixed(2)}s`,
      speed: Math.floor((count / totalTime) * 1000),
      source: 'slave(3308)',
    };
  }

  // Full Scan (course_test) - 읽기 → slave
  async scanCourseTests(batchSize = 10000): Promise<{ count: number; time: string; speed: number; source: string }> {
    const startTime = Date.now();
    let count = 0;
    let cursor: bigint | undefined = undefined;

    while (true) {
      const args: Prisma.CourseTestFindManyArgs = {
        take: batchSize,
        orderBy: { id: 'asc' },
      };

      if (cursor) {
        args.skip = 1;
        args.cursor = { id: cursor };
      }

      const courseTests = await this.slave.courseTest.findMany(args);
      if (courseTests.length === 0) break;

      count += courseTests.length;
      cursor = courseTests[courseTests.length - 1].id;
    }

    const totalTime = Date.now() - startTime;
    return {
      count,
      time: `${(totalTime / 1000).toFixed(2)}s`,
      speed: Math.floor((count / totalTime) * 1000),
      source: 'slave(3308)',
    };
  }

  // 테이블 초기화 (쓰기 → master)
  async truncate(): Promise<{ message: string }> {
    await this.master.mapCourseDayToWeek.deleteMany();
    await this.master.course.deleteMany();
    await this.master.courseTest.deleteMany();
    return { message: '모든 Course 데이터 삭제 완료' };
  }
}
