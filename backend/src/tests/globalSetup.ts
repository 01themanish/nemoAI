/**
 * Database for integration tests, in this order:
 * 1. TEST_MONGODB_URI (any MongoDB, e.g. local or a throwaway Atlas database)
 * 2. mongodb-memory-server (downloads a mongod binary on first run)
 * If neither works, DB integration tests are skipped loudly and non-DB tests still run.
 */
export default async function globalSetup() {
  if (process.env.TEST_MONGODB_URI) {
    process.env.TEST_DB_READY = '1';
    return;
  }
  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    (globalThis as any).__MONGOD__ = mongod;
    process.env.TEST_MONGODB_URI = mongod.getUri('nemo_test');
    process.env.TEST_DB_READY = '1';
  } catch (e: any) {
    console.warn(
      '\n[tests] No test database available. Integration tests will be SKIPPED.\n' +
        '        Set TEST_MONGODB_URI or allow mongodb-memory-server to download its binary.\n' +
        `        Reason: ${String(e?.message).split('\n')[0]}\n`,
    );
    process.env.TEST_DB_READY = '0';
  }
}
