import { Controller, Get, Post, Param } from "@nestjs/common";
import { BackupService } from "./backup.service";

@Controller("backup")
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  /**
   * 수동 백업 실행
   * POST /backup/manual
   */
  @Post("manual")
  async manualBackup() {
    const filename = await this.backupService.manualBackup();
    return {
      success: true,
      message: "Backup completed successfully",
      filename,
    };
  }

  /**
   * 백업 목록 조회
   * GET /backup/list
   */
  @Get("list")
  async listBackups() {
    const backups = await this.backupService.listBackups();
    return {
      success: true,
      count: backups.length,
      backups,
    };
  }

  /**
   * 특정 백업 파일로 복원
   * POST /backup/restore/:filename
   */
  @Post("restore/:filename")
  async restoreBackup(@Param("filename") filename: string) {
    await this.backupService.restoreBackup(filename);
    return {
      success: true,
      message: "Database restored successfully",
      filename,
    };
  }

  /**
   * 가장 최근 백업으로 복원
   * POST /backup/restore-latest
   */
  @Post("restore-latest")
  async restoreLatest() {
    const filename = await this.backupService.restoreLatest();
    return {
      success: true,
      message: "Database restored from latest backup",
      filename,
    };
  }
}
