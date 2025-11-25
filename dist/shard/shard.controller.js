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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShardController = void 0;
const common_1 = require("@nestjs/common");
const shard_service_1 = require("./shard.service");
let ShardController = class ShardController {
    shardService;
    constructor(shardService) {
        this.shardService = shardService;
    }
    async getUser(id) {
        return this.shardService.getUser(Number(id));
    }
    async getAllUsers() {
        return this.shardService.getAllUsers();
    }
    async createUser(body) {
        return this.shardService.createUser(body.id, body.name, body.email);
    }
    async compareShardMigration() {
        return this.shardService.compareShardMigration();
    }
    async testConnectionPool() {
        return this.shardService.testConnectionPool();
    }
    async testWithoutPool() {
        return this.shardService.testWithoutPool();
    }
    async testPoolExhaustion() {
        return this.shardService.testPoolExhaustion();
    }
};
exports.ShardController = ShardController;
__decorate([
    (0, common_1.Get)(":id"),
    __param(0, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "getUser", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "getAllUsers", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "createUser", null);
__decorate([
    (0, common_1.Get)("test/compare"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "compareShardMigration", null);
__decorate([
    (0, common_1.Get)("test/connection-pool"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "testConnectionPool", null);
__decorate([
    (0, common_1.Get)("test/without-pool"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "testWithoutPool", null);
__decorate([
    (0, common_1.Get)("test/pool-exhaustion"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ShardController.prototype, "testPoolExhaustion", null);
exports.ShardController = ShardController = __decorate([
    (0, common_1.Controller)("users"),
    __metadata("design:paramtypes", [shard_service_1.ShardService])
], ShardController);
//# sourceMappingURL=shard.controller.js.map