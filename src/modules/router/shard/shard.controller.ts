import { Controller, Get, Post, Param, Body } from "@nestjs/common";
import { ShardService } from "./shard.service";

@Controller("users")
export class ShardController {
  constructor(private readonly shardService: ShardService) {}

  // 단일 유저 조회
  @Get(":id")
  async getUser(@Param("id") id: string) {
    return this.shardService.getUser(Number(id));
  }

  // 모든 유저 조회
  @Get()
  async getAllUsers() {
    return this.shardService.getAllUsers();
  }

  // 유저 생성
  @Post()
  async createUser(@Body() body: { id: number; name: string; email: string }) {
    return this.shardService.createUser(body.id, body.name, body.email);
  }

  @Get("test/compare")
  async compareShardMigration() {
    return this.shardService.compareShardMigration();
  }

  @Get("test/connection-pool")
  async testConnectionPool() {
    return this.shardService.testConnectionPool();
  }

  // 커넥션 풀 없이 테스트
  @Get("test/without-pool")
  async testWithoutPool() {
    return this.shardService.testWithoutPool();
  }

  // 커넥션 고갈 테스트
  @Get("test/pool-exhaustion")
  async testPoolExhaustion() {
    return this.shardService.testPoolExhaustion();
  }
}
