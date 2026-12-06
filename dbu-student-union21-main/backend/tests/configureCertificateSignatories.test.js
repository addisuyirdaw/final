const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadMongodbUri } = require('../scripts/configure-certificate-signatories');

describe('certificate signatory configuration environment', () => {
  let tempDir;
  let originalMongoUri;

  beforeEach(() => {
    originalMongoUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'certificate-config-'));
  });

  afterEach(() => {
    if (originalMongoUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalMongoUri;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('loads MONGODB_URI from the specified backend environment file', () => {
    const envPath = path.join(tempDir, '.env');
    fs.writeFileSync(envPath, 'MONGODB_URI=unit-test-config-value\n');

    expect(loadMongodbUri({ envPath })).toBe('unit-test-config-value');
  });

  it('keeps an explicitly configured process environment value ahead of .env', () => {
    const envPath = path.join(tempDir, '.env');
    fs.writeFileSync(envPath, 'MONGODB_URI=file-config-value\n');
    process.env.MONGODB_URI = 'process-config-value';

    expect(loadMongodbUri({ envPath })).toBe('process-config-value');
  });

  it('explains how to configure a missing backend .env without selecting a database', () => {
    const missingEnvPath = path.join(tempDir, 'missing.env');

    expect(() => loadMongodbUri({ envPath: missingEnvPath })).toThrow(
      /Backend \.env file is missing.*set MONGODB_URI.*No database was selected/
    );
    expect(process.env.MONGODB_URI).toBeUndefined();
  });

  it('explains when the environment file exists but has no MONGODB_URI', () => {
    const envPath = path.join(tempDir, '.env');
    fs.writeFileSync(envPath, 'NODE_ENV=test\n');

    expect(() => loadMongodbUri({ envPath })).toThrow(
      /MONGODB_URI is not configured.*No database was selected/
    );
  });
});
