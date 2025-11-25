export declare class ShardService {
    private shard1;
    private shard2;
    private shard3;
    private ring;
    private sortedKeys;
    constructor();
    private hashCode;
    private initializeRing;
    private getShardConsistent;
    getUser(userId: number): Promise<{
        id: number;
        name: string;
        email: string;
    } | null>;
    getAllUsers(): Promise<{
        id: number;
        name: string;
        email: string;
    }[]>;
    createUser(userId: number, name: string, email: string): Promise<{
        id: number;
        name: string;
        email: string;
    }>;
    compareShardMigration(): {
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
    };
    private getShardForTest;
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
