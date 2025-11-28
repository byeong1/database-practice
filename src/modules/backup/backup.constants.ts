export const BACKUP_SCHEDULE = {
  // 3일마다 새벽 3시에 백업 (0 3 */3 * *)
  EVERY_3_DAYS: '0 3 */3 * *',

  // 매주 일요일 새벽 3시에 백업 (0 3 * * 0)
  EVERY_WEEK: '0 3 * * 0',

  // 테스트용: 매분 실행
  EVERY_MINUTE: '* * * * *',

  // 테스트용: 30초마다 실행
  EVERY_30_SECONDS: '*/30 * * * * *',
} as const;

export const BACKUP_CONFIG = {
  // 백업 파일 보관 일수
  RETENTION_DAYS: 30,

  // 백업 저장 디렉토리 (프로젝트 루트 기준)
  BACKUP_DIR: 'backups',

  // 백업 파일 접두사
  FILE_PREFIX: 'master_backup',
} as const;
