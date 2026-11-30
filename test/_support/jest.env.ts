process.env.NODE_ENV = 'test';
process.env.DB_DRIVER ??= 'sqlite';
process.env.SQLITE_PATH ??= ':memory:';
process.env.JWT_SECRET ??= 'test-only-jwt-secret-key-for-jest-suites-32chars';
process.env.JWT_EXPIRES_IN ??= '1h';
process.env.BCRYPT_ROUNDS ??= '4';
