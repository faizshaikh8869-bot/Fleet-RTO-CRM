import pg from 'pg';
declare const pool: import("pg").Pool;
export declare function query<T = any>(text: string, params?: any[]): Promise<pg.QueryResult<T>>;
export declare function queryWithTenant(tenantId: string, text: string, params?: any[]): Promise<pg.QueryResult<any>>;
export declare function getClient(): Promise<pg.PoolClient>;
export declare function closePool(): Promise<void>;
export { pool };
export default pool;
//# sourceMappingURL=pool.d.ts.map