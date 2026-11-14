import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"

let db: ReturnType<typeof drizzle> | undefined

export function getDb() {
  if (db) return db

  const databaseUrl = process.env.DATABASE_URL?.trim()

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to access PostgreSQL")
  }

  db = drizzle(postgres(databaseUrl))
  return db
}
