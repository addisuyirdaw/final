/** @format */
// Isolated test environment setup: never load backend/.env or connect to any remote database.
process.env.NODE_ENV = 'test';
process.env.ALLOW_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'isolated_test_jwt_secret_key_for_phase1_security_suite';
process.env.CERTIFICATE_HMAC_SECRET = 'isolated_test_cert_hmac_secret_for_phase1_security_suite';
process.env.CLIENT_URL = 'http://localhost:5173';

// Explicitly clear any inherited remote MongoDB URI variables
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;
delete process.env.EMAIL_USER;
delete process.env.EMAIL_PASS;
delete process.env.EMAIL_PASSWORD;
delete process.env.SMTP_HOST;
delete process.env.EMAIL_HOST;
