"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShardService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
let ShardService = class ShardService {
    shard1;
    shard2;
    shard3;
    ring = new Map();
    sortedKeys = [];
    constructor() {
        this.shard1 = new client_1.PrismaClient({
            datasources: { db: { url: process.env.DATABASE_URL_SHARD1 } },
        });
        this.shard2 = new client_1.PrismaClient({
            datasources: { db: { url: process.env.DATABASE_URL_SHARD2 } },
        });
        this.shard3 = new client_1.PrismaClient({
            datasources: { db: { url: process.env.DATABASE_URL_SHARD3 } },
        });
        this.initializeRing();
    }
    hashCode(value) {
        let hash = value;
        hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
        hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
        hash = (hash >> 16) ^ hash;
        return Math.abs(hash) % 1000000;
    }
    initializeRing() {
        const virtualNodes = 100;
        for (let shard = 1; shard <= 3; shard++) {
            for (let i = 0; i < virtualNodes; i++) {
                const hash = this.hashCode(shard * 1000 + i);
                this.ring.set(hash, shard);
            }
        }
        this.sortedKeys = Array.from(this.ring.keys()).sort((a, b) => a - b);
        console.log(`Consistent Hashing 링 초기화: ${this.sortedKeys.length}개 노드`);
    }
    getShardConsistent(userId) {
        const hash = this.hashCode(userId);
        let shardNumber = this.ring.get(this.sortedKeys[0]);
        for (const key of this.sortedKeys) {
            if (hash <= key) {
                shardNumber = this.ring.get(key);
                break;
            }
        }
        const shard = shardNumber === 1
            ? this.shard1
            : shardNumber === 2
                ? this.shard2
                : this.shard3;
        return { shard, shardNumber };
    }
    async getUser(userId) {
        const { shard, shardNumber } = this.getShardConsistent(userId);
        console.log(`[Consistent Hashing] userId=${userId} → Shard ${shardNumber}`);
        return shard.user.findUnique({
            where: { id: userId },
        });
    }
    async getAllUsers() {
        console.log("모든 샤드에서 조회 중...");
        const [users1, users2, users3] = await Promise.all([
            this.shard1.user.findMany(),
            this.shard2.user.findMany(),
            this.shard3.user.findMany(),
        ]);
        console.log(`Shard1: ${users1.length}건, Shard2: ${users2.length}건, Shard3: ${users3.length}건`);
        return [...users1, ...users2, ...users3].sort((a, b) => a.id - b.id);
    }
    async createUser(userId, name, email) {
        const { shard, shardNumber } = this.getShardConsistent(userId);
        console.log(`[Consistent Hashing] userId=${userId} 생성 → Shard ${shardNumber}`);
        return shard.user.create({
            data: { id: userId, name, email },
        });
    }
    compareShardMigration() {
        const results = {
            simpleModulo: { changed: 0, unchanged: 0, details: [] },
            consistentHashing: { changed: 0, unchanged: 0, details: [] },
        };
        for (let userId = 1; userId <= 100; userId++) {
            const shard3_simple = (userId % 3) + 1;
            const shard4_simple = (userId % 4) + 1;
            if (shard3_simple !== shard4_simple) {
                results.simpleModulo.changed++;
                results.simpleModulo.details.push(`userId=${userId}: Shard${shard3_simple} → Shard${shard4_simple}`);
            }
            else {
                results.simpleModulo.unchanged++;
            }
            const shard3_consistent = this.getShardForTest(userId, 3);
            const shard4_consistent = this.getShardForTest(userId, 4);
            if (shard3_consistent !== shard4_consistent) {
                results.consistentHashing.changed++;
                results.consistentHashing.details.push(`userId=${userId}: Shard${shard3_consistent} → Shard${shard4_consistent}`);
            }
            else {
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
    getShardForTest(userId, shardCount) {
        const hash = this.hashCode(userId);
        const testRing = new Map();
        const virtualNodes = 100;
        for (let shard = 1; shard <= shardCount; shard++) {
            for (let i = 0; i < virtualNodes; i++) {
                const nodeHash = this.hashCode(shard * 1000 + i);
                testRing.set(nodeHash, shard);
            }
        }
        const sortedKeys = Array.from(testRing.keys()).sort((a, b) => a - b);
        let shardNumber = testRing.get(sortedKeys[0]);
        for (const key of sortedKeys) {
            if (hash <= key) {
                shardNumber = testRing.get(key);
                break;
            }
        }
        return shardNumber;
    }
    async testConnectionPool() {
        const startTime = Date.now();
        const promises = [];
        for (let i = 0; i < 100; i++) {
            promises.push(this.shard1.user.findMany());
        }
        await Promise.all(promises);
        const endTime = Date.now();
        return {
            message: "100개 동시 쿼리 완료",
            time: `${endTime - startTime}ms`,
        };
    }
    async testWithoutPool() {
        const startTime = Date.now();
        for (let i = 0; i < 10; i++) {
            const client = new client_1.PrismaClient({
                datasources: { db: { url: process.env.DATABASE_URL_SHARD1 } },
            });
            await client.$connect();
            await client.user.findMany();
            await client.$disconnect();
        }
        const endTime = Date.now();
        return {
            message: "10개 쿼리 완료 (매번 새 연결)",
            time: `${endTime - startTime}ms`,
        };
    }
    async testPoolExhaustion() {
        const startTime = Date.now();
        try {
            const promises = [];
            for (let i = 0; i < 10; i++) {
                promises.push(this.shard1.$queryRaw `SELECT SLEEP(3)`.then(() => {
                    console.log(`쿼리 ${i + 1} 완료: ${Date.now() - startTime}ms`);
                }));
            }
            await Promise.all(promises);
            return {
                message: "모든 쿼리 완료",
                time: `${Date.now() - startTime}ms`,
            };
        }
        catch (error) {
            return {
                message: "커넥션 고갈 발생!",
                error: error.message,
                time: `${Date.now() - startTime}ms`,
            };
        }
    }
};
exports.ShardService = ShardService;
exports.ShardService = ShardService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], ShardService);
//# sourceMappingURL=shard.service.js.map