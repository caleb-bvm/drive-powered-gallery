import 'server-only';
import { env } from '@/lib/env';
import { sha256 } from '@/lib/crypto';
import { settings } from '@/lib/settings';
import type { DriveSource } from './types';
import { MockDrive } from './mock';
import { GoogleDrive } from './google';

let instance: { of: string; drive: DriveSource } | null = null;

/** The Drive of the settings, kept until they change. */
export async function getDrive(): Promise<DriveSource> {
  const s = await settings();
  const of = `${s.driveMode}:${s.driveFolderId}:${s.driveKey === null ? 'file' : sha256(s.driveKey)}`;
  if (instance?.of === of) return instance.drive;
  const drive = s.driveMode === 'google' ? new GoogleDrive(s.driveFolderId, s.driveKey ?? env.serviceAccountJson) : new MockDrive(env.mockDriveDir);
  instance = { of, drive };
  return drive;
}

export type { DriveSource, FolderScan, DriveFolder, DriveImage, FolderListing, FolderHit } from './types';
