import { mkdirSync, unlinkSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { requireEnv } from './env'

function getFilesBasePath(): string {
  return requireEnv('FILES_PATH')
}

export function ensureFilesDir(subDir: string = ''): string {
  const dir = getAbsolutePath(subDir)
  mkdirSync(dir, { recursive: true })
  return dir
}

export function getAbsolutePath(storagePath: string): string {
  return join(getFilesBasePath(), storagePath)
}

export function deleteFile(storagePath: string): void {
  try {
    unlinkSync(getAbsolutePath(storagePath))
  } catch {
    // ignore if already gone
  }
}

export function deleteNoteDir(noteId: string): void {
  try {
    const dir = getAbsolutePath(noteId)
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
  } catch {
    // ignore
  }
}
