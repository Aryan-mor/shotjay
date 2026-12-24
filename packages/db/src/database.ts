import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { DatabaseSync } from "node:sqlite";

const connect = (client: DatabaseSync) => drizzle({ client });
export type Database = ReturnType<typeof connect>;

/** The database, or a transaction on it. */
export type Connection = Database | Parameters<Parameters<Database["transaction"]>[0]>[0];

// Drizzle's own message is only the query. What SQLite said is in the cause.
const reasonOf = (error: unknown): string => {
  const reason = error instanceof Error && error.cause ? error.cause : error;
  return reason instanceof Error ? reason.message : String(reason);
};

/** Opens the database file, creates it if needed, and brings its tables up to date. */
export const openDatabase = (file: string, migrationsFolder: string): Database => {
  const client = new DatabaseSync(file);
  try {
    // Saves thousands of small results quickly. A crash of the app still loses nothing.
    client.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;");
    const db = connect(client);
    migrate(db, { migrationsFolder });
    return db;
  } catch (error) {
    client.close();
    throw new Error(`The database could not be opened or updated: ${file}\n${reasonOf(error)}`, {
      cause: error,
    });
  }
};

export const closeDatabase = (db: Database): void => {
  db.$client.close();
};
