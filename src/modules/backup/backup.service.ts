import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";
import { BACKUP_CONFIG, BACKUP_SCHEDULE } from "./backup.constants";

const execAsync = promisify(exec);

@Injectable()
export class BackupService implements OnModuleInit {
  private readonly logger = new Logger(BackupService.name);
  private readonly backupDir: string;

  constructor() {
    this.backupDir = path.resolve(process.cwd(), BACKUP_CONFIG.BACKUP_DIR);
  }

  async onModuleInit() {
    await this.ensureBackupDirectory();
    this.logger.log(`Backup service initialized. Directory: ${this.backupDir}`);
  }

  /**
   * 3일마다 백업 실행 (새벽 3시)
   */
  @Cron(BACKUP_SCHEDULE.EVERY_3_DAYS, {
    name: "database-backup-3days",
    timeZone: "Asia/Seoul",
  })
  private async handleBackupEvery3Days() {
    this.logger.log("Starting scheduled backup (every 3 days)...");
    await this.performBackup();
  }

  /**
   * 매주 백업 실행 (일요일 새벽 3시)
   * 필요시 이 메서드를 사용하세요
   */
  @Cron(BACKUP_SCHEDULE.EVERY_WEEK, {
    name: "database-backup-weekly",
    timeZone: "Asia/Seoul",
  })
  private async handleWeeklyBackup() {
    this.logger.log("Starting scheduled backup (weekly)...");
    await this.performBackup();
  }

  /**
   * 수동 백업 실행
   */
  public async manualBackup(): Promise<string> {
    this.logger.log("Starting manual backup...");
    return this.performBackup();
  }

  /**
   * 백업 실행 로직
   */
  private async performBackup(): Promise<string> {
    const databaseUrl = process.env.MASTER_DATABASE_URL;

    if (!databaseUrl) {
      throw new Error("MASTER_DATABASE_URL is not defined");
    }

    const { host, port, user, password, database } =
      this.parseDatabaseUrl(databaseUrl);
    const timestamp = this.getTimestamp();
    const filename = `${BACKUP_CONFIG.FILE_PREFIX}_${timestamp}.sql`;
    const filepath = path.join(this.backupDir, filename);

    try {
      // mysqldump 명령 실행
      const command = this.buildMysqldumpCommand({
        host,
        port,
        user,
        password,
        database,
        filepath,
      });

      this.logger.log(`Executing backup for database: ${database}`);
      await execAsync(command);

      // 백업 파일 압축
      await this.compressBackup(filepath);

      // 오래된 백업 파일 정리
      await this.cleanOldBackups();

      const compressedFile = `${filename}.gz`;
      this.logger.log(`Backup completed successfully: ${compressedFile}`);

      return compressedFile;
    } catch (error) {
      this.logger.error(`Backup failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * MySQL URL 파싱
   */
  private parseDatabaseUrl(url: string): {
    host: string;
    port: string;
    user: string;
    password: string;
    database: string;
  } {
    // mysql://user:password@host:port/database
    const regex = /mysql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/;
    const match = url.match(regex);

    if (!match) {
      throw new Error("Invalid MASTER_DATABASE_URL format");
    }

    return {
      user: match[1],
      password: match[2],
      host: match[3],
      port: match[4],
      database: match[5],
    };
  }

  /**
   * mysqldump 명령 생성
   */
  private buildMysqldumpCommand(params: {
    host: string;
    port: string;
    user: string;
    password: string;
    database: string;
    filepath: string;
  }): string {
    const { host, port, user, password, database, filepath } = params;

    // MYSQL_PWD 환경변수를 사용하여 보안 경고 방지
    return `MYSQL_PWD='${password}' mysqldump -h ${host} -P ${port} -u ${user} --single-transaction --triggers ${database} > ${filepath}`;
  }

  /**
   * 백업 파일 압축 (gzip)
   */
  private async compressBackup(filepath: string): Promise<void> {
    try {
      await execAsync(`gzip -f ${filepath}`);
      this.logger.log(`Backup compressed: ${filepath}.gz`);
    } catch (error) {
      this.logger.warn(
        `Compression failed, keeping uncompressed file: ${error.message}`,
      );
    }
  }

  /**
   * 오래된 백업 파일 정리
   */
  private async cleanOldBackups(): Promise<void> {
    const retentionMs = BACKUP_CONFIG.RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const now = Date.now();

    try {
      const files = await fs.promises.readdir(this.backupDir);

      for (const file of files) {
        if (!file.startsWith(BACKUP_CONFIG.FILE_PREFIX)) continue;

        const filepath = path.join(this.backupDir, file);
        const stats = await fs.promises.stat(filepath);

        if (now - stats.mtime.getTime() > retentionMs) {
          await fs.promises.unlink(filepath);
          this.logger.log(`Deleted old backup: ${file}`);
        }
      }
    } catch (error) {
      this.logger.warn(`Failed to clean old backups: ${error.message}`);
    }
  }

  /**
   * 백업 디렉토리 생성
   */
  private async ensureBackupDirectory(): Promise<void> {
    try {
      await fs.promises.mkdir(this.backupDir, { recursive: true });
    } catch (error) {
      if (error.code !== "EEXIST") {
        throw error;
      }
    }
  }

  /**
   * 타임스탬프 생성 (YYYYMMDD_HHMMSS)
   */
  private getTimestamp(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");

    return `${year}${month}${day}_${hours}${minutes}${seconds}`;
  }

  /**
   * 백업 목록 조회
   */
  public async listBackups(): Promise<
    { filename: string; size: number; createdAt: Date }[]
  > {
    try {
      const files = await fs.promises.readdir(this.backupDir);
      const backups: { filename: string; size: number; createdAt: Date }[] = [];

      for (const file of files) {
        if (!file.startsWith(BACKUP_CONFIG.FILE_PREFIX)) continue;

        const filepath = path.join(this.backupDir, file);
        const stats = await fs.promises.stat(filepath);

        backups.push({
          filename: file,
          size: stats.size,
          createdAt: stats.mtime,
        });
      }

      return backups.sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
    } catch (error) {
      this.logger.error(`Failed to list backups: ${error.message}`);
      return [];
    }
  }

  /**
   * 백업 파일로부터 DB 복원
   */
  public async restoreBackup(filename: string): Promise<void> {
    const databaseUrl = process.env.MASTER_DATABASE_URL;

    if (!databaseUrl) {
      throw new Error("MASTER_DATABASE_URL is not defined");
    }

    const filepath = path.join(this.backupDir, filename);

    // 파일 존재 확인
    try {
      await fs.promises.access(filepath);
    } catch {
      throw new Error(`Backup file not found: ${filename}`);
    }

    const { host, port, user, password, database } =
      this.parseDatabaseUrl(databaseUrl);

    try {
      this.logger.log(`Starting restore from: ${filename}`);

      // gzip 압축 파일인 경우
      if (filename.endsWith(".gz")) {
        const command = `gunzip -c ${filepath} | MYSQL_PWD='${password}' mysql -h ${host} -P ${port} -u ${user} ${database}`;
        await execAsync(command);
      } else {
        const command = `MYSQL_PWD='${password}' mysql -h ${host} -P ${port} -u ${user} ${database} < ${filepath}`;
        await execAsync(command);
      }

      this.logger.log(`Restore completed successfully from: ${filename}`);
    } catch (error) {
      this.logger.error(`Restore failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * 가장 최근 백업 파일로 복원
   */
  public async restoreLatest(): Promise<string> {
    const backups = await this.listBackups();

    if (backups.length === 0) {
      throw new Error("No backup files found");
    }

    const latestBackup = backups[0].filename;
    await this.restoreBackup(latestBackup);

    return latestBackup;
  }
}
