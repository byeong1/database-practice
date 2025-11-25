import { ShardService } from "./shard.service";
export declare class ShardController {
    private readonly shardService;
    constructor(shardService: ShardService);
    getUser(id: string): Promise<{
        id: number;
        name: string;
        email: string;
    } | null>;
    getAllUsers(): Promise<{
        id: number;
        name: string;
        email: string;
    }[]>;
    createUser(body: {
        id: number;
        name: string;
        email: string;
    }): Promise<{
        id: number;
        name: string;
        email: string;
    }>;
    compareShardMigration(): Promise<{
        simpleModulo: {
            changed: number;
            unchanged: number;
            changeRate: string;
        };
        consistentHashing: {
            changed: number;
            unchanged: number;
            changeRate: string;
        };
    }>;
    testConnectionPool(): Promise<{
        message: string;
        time: string;
    }>;
    testWithoutPool(): Promise<{
        message: string;
        time: string;
    }>;
    testPoolExhaustion(): Promise<{
        message: string;
        time: string;
        error?: undefined;
    } | {
        message: string;
        error: any;
        time: string;
    }>;
}
