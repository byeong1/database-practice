import { Injectable } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class ShardService {
  private shard1: PrismaClient;
  private shard2: PrismaClient;
  private shard3: PrismaClient;

  // Consistent Hashing용
  private ring: Map<number, number> = new Map();
  private sortedKeys: number[] = [];

  constructor() {
    this.shard1 = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_SHARD1 } },
    });
    this.shard2 = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_SHARD2 } },
    });
    this.shard3 = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_SHARD3 } },
    });

    this.initializeRing();
  }

  // 해시 함수
  private hashCode(value: number): number {
    let hash = value;
    hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
    hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
    hash = (hash >> 16) ^ hash;
    return Math.abs(hash) % 1000000;
  }

  // Consistent Hashing 링 초기화
  private initializeRing() {
    const virtualNodes = 100;

    for (let shard = 1; shard <= 3; shard++) {
      for (let i = 0; i < virtualNodes; i++) {
        const hash = this.hashCode(shard * 1000 + i);
        this.ring.set(hash, shard);
      }
    }

    this.sortedKeys = Array.from(this.ring.keys()).sort((a, b) => a - b);
    console.log(
      `Consistent Hashing 링 초기화: ${this.sortedKeys.length}개 노드`,
    );
  }

  // Consistent Hashing으로 샤드 선택
  private getShardConsistent(userId: number): {
    shard: PrismaClient;
    shardNumber: number;
  } {
    const hash = this.hashCode(userId);

    let shardNumber = this.ring.get(this.sortedKeys[0])!;

    for (const key of this.sortedKeys) {
      if (hash <= key) {
        shardNumber = this.ring.get(key)!;
        break;
      }
    }

    const shard =
      shardNumber === 1
        ? this.shard1
        : shardNumber === 2
          ? this.shard2
          : this.shard3;

    return { shard, shardNumber };
  }

  // 유저 조회 (단일)
  async getUser(userId: number) {
    const { shard, shardNumber } = this.getShardConsistent(userId);
    console.log(`[Consistent Hashing] userId=${userId} → Shard ${shardNumber}`);

    return shard.user.findUnique({
      where: { id: userId },
    });
  }

  // 모든 유저 조회
  async getAllUsers() {
    console.log("모든 샤드에서 조회 중...");

    const [users1, users2, users3] = await Promise.all([
      this.shard1.user.findMany(),
      this.shard2.user.findMany(),
      this.shard3.user.findMany(),
    ]);

    console.log(
      `Shard1: ${users1.length}건, Shard2: ${users2.length}건, Shard3: ${users3.length}건`,
    );

    return [...users1, ...users2, ...users3].sort((a, b) => a.id - b.id);
  }

  // 유저 생성
  async createUser(userId: number, name: string, email: string) {
    const { shard, shardNumber } = this.getShardConsistent(userId);
    console.log(
      `[Consistent Hashing] userId=${userId} 생성 → Shard ${shardNumber}`,
    );

    return shard.user.create({
      data: { id: userId, name, email },
    });
  }

  compareShardMigration() {
    const results = {
      simpleModulo: { changed: 0, unchanged: 0, details: [] as string[] },
      consistentHashing: { changed: 0, unchanged: 0, details: [] as string[] },
    };

    // 1~100까지 테스트
    for (let userId = 1; userId <= 100; userId++) {
      // 단순 나머지 방식
      const shard3_simple = (userId % 3) + 1;
      const shard4_simple = (userId % 4) + 1;

      if (shard3_simple !== shard4_simple) {
        results.simpleModulo.changed++;
        results.simpleModulo.details.push(
          `userId=${userId}: Shard${shard3_simple} → Shard${shard4_simple}`,
        );
      } else {
        results.simpleModulo.unchanged++;
      }

      // Consistent Hashing 방식
      const shard3_consistent = this.getShardForTest(userId, 3);
      const shard4_consistent = this.getShardForTest(userId, 4);

      if (shard3_consistent !== shard4_consistent) {
        results.consistentHashing.changed++;
        results.consistentHashing.details.push(
          `userId=${userId}: Shard${shard3_consistent} → Shard${shard4_consistent}`,
        );
      } else {
        results.consistentHashing.unchanged++;
      }
    }

    return {
      simpleModulo: {
        changed: results.simpleModulo.changed,
        unchanged: results.simpleModulo.unchanged,
        changeRate: `${results.simpleModulo.changed}%`,
      },
      consistentHashing: {
        changed: results.consistentHashing.changed,
        unchanged: results.consistentHashing.unchanged,
        changeRate: `${results.consistentHashing.changed}%`,
      },
    };
  }

  // 테스트용: N개 샤드일 때 샤드 번호 계산
  private getShardForTest(userId: number, shardCount: number): number {
    const hash = this.hashCode(userId);

    // 가상 링 생성
    const testRing: Map<number, number> = new Map();
    const virtualNodes = 100;

    for (let shard = 1; shard <= shardCount; shard++) {
      for (let i = 0; i < virtualNodes; i++) {
        const nodeHash = this.hashCode(shard * 1000 + i);
        testRing.set(nodeHash, shard);
      }
    }

    const sortedKeys = Array.from(testRing.keys()).sort((a, b) => a - b);

    let shardNumber = testRing.get(sortedKeys[0])!;
    for (const key of sortedKeys) {
      if (hash <= key) {
        shardNumber = testRing.get(key)!;
        break;
      }
    }

    return shardNumber;
  }
}
