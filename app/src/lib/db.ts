import fs from 'node:fs'
import path from 'node:path'

import type { DatabaseShape } from '@/types'

const DATA_DIR = path.join(process.cwd(), 'data')
const DB_FILE = path.join(DATA_DIR, 'db.json')

const EMPTY_DB: DatabaseShape = {
  users: [],
  tracks: [],
  topics: [],
  progress: [],
  notes: [],
  questions: [],
  answers: [],
  votes: [],
  moderationLog: [],
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

let cache: DatabaseShape | null = null

export function loadDb(): DatabaseShape {
  if (cache) return cache
  ensureDir()
  if (!fs.existsSync(DB_FILE)) {
    cache = structuredClone(EMPTY_DB)
    saveDb(cache)
    return cache
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8')
    const parsed = JSON.parse(raw) as Partial<DatabaseShape>
    cache = { ...EMPTY_DB, ...parsed } as DatabaseShape
    return cache
  } catch {
    cache = structuredClone(EMPTY_DB)
    saveDb(cache)
    return cache
  }
}

export function saveDb(db: DatabaseShape): void {
  ensureDir()
  cache = db
  const tmp = DB_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8')
  fs.renameSync(tmp, DB_FILE)
}

export function mutateDb<T>(fn: (db: DatabaseShape) => T): T {
  const db = loadDb()
  const result = fn(db)
  saveDb(db)
  return result
}

export function resetCache() {
  cache = null
}
