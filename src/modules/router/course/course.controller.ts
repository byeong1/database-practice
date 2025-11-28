import { Controller, Get, Post, Delete, Query } from '@nestjs/common';
import { CourseService } from './course.service';

@Controller('course')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  // POST /course/generate?count=10000&batchSize=1000
  @Post('generate')
  async generate(
    @Query('count') count = '10000',
    @Query('batchSize') batchSize = '1000',
  ) {
    return this.courseService.generate(parseInt(count), parseInt(batchSize));
  }

  // GET /course/stats
  @Get('stats')
  async getStats() {
    return this.courseService.getStats();
  }

  // GET /course/scan/courses
  @Get('scan/courses')
  async scanCourses(@Query('batchSize') batchSize = '10000') {
    return this.courseService.scanCourses(parseInt(batchSize));
  }

  // GET /course/scan/course-tests
  @Get('scan/course-tests')
  async scanCourseTests(@Query('batchSize') batchSize = '10000') {
    return this.courseService.scanCourseTests(parseInt(batchSize));
  }

  // DELETE /course/truncate
  @Delete('truncate')
  async truncate() {
    return this.courseService.truncate();
  }
}
