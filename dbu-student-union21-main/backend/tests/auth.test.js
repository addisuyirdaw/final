/** @format */
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../utils/emailService', () => ({
	transporter: { verify: jest.fn() },
	sendEmail: jest.fn(),
	sendRepresentativeAppointmentEmail: jest.fn(),
	sendMemberApprovalEmail: jest.fn(),
	sendRestrictionEmail: jest.fn(),
	sendUnrestrictionEmail: jest.fn(),
}));

const app = require('../server');
const User = require('../models/User');
const Club = require('../models/Club');

let mongod;
let token;
let testUser;

const signToken = (user) =>
	jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

beforeAll(async () => {
	expect(process.env.NODE_ENV).toBe('test');
	expect(process.env.MONGODB_URI).toBeUndefined();
	mongod = await MongoMemoryServer.create();
	await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
	await mongoose.disconnect();
	await mongod.stop();
});

beforeEach(async () => {
	await User.deleteMany({});
	await Club.deleteMany({});
});

describe('Authentication Tests (Phase 1)', () => {

	// ── Registration Tests ──

	describe('POST /api/auth/register', () => {

		test('Registration with email should succeed and auto-link club applications', async () => {
			// Create a club with a pending member matching the email we'll register with
			const club = await Club.create({
				name: 'Test Club',
				description: 'Test',
				category: 'Academic',
				campus: 'Main Campus',
				members: [
					{
						email: 'student@example.com',
						status: 'approved'
					}
				]
			});

			const res = await request(app)
				.post('/api/auth/register')
				.send({
					name: 'Test Student',
					username: 'dbu12345678',
					password: 'TestPass123!',
					email: 'student@example.com',
					department: 'Computer Science',
					year: '1st Year'
				});

			expect(res.status).toBe(201);
			expect(res.body.success).toBe(true);
			expect(res.body.token).toBeDefined();
			expect(res.body.user.email).toBe('student@example.com');
			expect(res.body.user.username).toBe('dbu12345678');

			// Verify user was created
			const user = await User.findOne({ username: 'dbu12345678' });
			expect(user).toBeDefined();
			expect(user.email).toBe('student@example.com');

			// Verify club application was auto-linked
			const updatedClub = await Club.findById(club._id);
			expect(updatedClub.members[0].user).toBeDefined();
		});

		test('Registration without email should succeed', async () => {
			const res = await request(app)
				.post('/api/auth/register')
				.send({
					name: 'Test Student',
					username: 'dbu87654321',
					password: 'TestPass123!',
					department: 'Physics',
					year: '2nd Year'
				});

			expect(res.status).toBe(201);
			expect(res.body.success).toBe(true);
			expect(res.body.user.email).toBeUndefined();

			const user = await User.findOne({ username: 'dbu87654321' });
			expect(user).toBeDefined();
			expect(user.email).toBeUndefined();
		});

		test('Registration with duplicate student ID should fail', async () => {
			// Create first user
			await User.create({
				name: 'Existing User',
				username: 'dbu11111111',
				password: 'TestPass123!',
				department: 'Chemistry',
				year: '1st Year'
			});

			// Try to create another with same username
			const res = await request(app)
				.post('/api/auth/register')
				.send({
					name: 'Another Student',
					username: 'dbu11111111',
					password: 'TestPass123!',
					department: 'Physics',
					year: '1st Year'
				});

			expect(res.status).toBe(400);
			expect(res.body.success).toBe(false);
			expect(res.body.message).toContain('already exists');
		});

		test('Registration with invalid student ID format should fail', async () => {
			const res = await request(app)
				.post('/api/auth/register')
				.send({
					name: 'Test Student',
					username: 'invalid123',
					password: 'TestPass123!',
					department: 'Computer Science',
					year: '1st Year'
				});

			expect(res.status).toBe(400);
			expect(res.body.success).toBe(false);
		});

		test('Registration with weak password should fail with policy violation', async () => {
			const res = await request(app)
				.post('/api/auth/register')
				.send({
					name: 'Test Student',
					username: 'dbu22222222',
					password: 'weak',
					department: 'Computer Science',
					year: '1st Year'
				});

			expect(res.status).toBe(400);
			expect(res.body.success).toBe(false);
		});

	});

	// ── Login Tests ──

	describe('POST /api/auth/login', () => {

		beforeEach(async () => {
			// Create a test user for login tests
			testUser = await User.create({
				name: 'Login Test User',
				username: 'dbu99999999',
				password: 'TestPass123!',
				department: 'Computer Science',
				year: '1st Year'
			});
		});

		test('Login with valid credentials should succeed and return token', async () => {
			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu99999999',
					password: 'TestPass123!'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.token).toBeDefined();
			expect(res.body.user.username).toBe('dbu99999999');
		});

		test('Login with invalid credentials should fail with 401', async () => {
			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu99999999',
					password: 'WrongPassword123!'
				});

			expect(res.status).toBe(401);
			expect(res.body.success).toBe(false);
			expect(res.body.message).toContain('Invalid credentials');
		});

		test('Login with restricted account should fail with 403 and isRestricted=true', async () => {
			// Mark user as restricted
			testUser.isRestricted = true;
			testUser.restrictionReason = 'Violation of community guidelines';
			await testUser.save();

			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu99999999',
					password: 'TestPass123!'
				});

			expect(res.status).toBe(403);
			expect(res.body.isRestricted).toBe(true);
			expect(res.body.reason).toBe('Violation of community guidelines');
		});

		test('Login with locked account should fail with 423', async () => {
			// Lock the account
			testUser.isLocked = true;
			testUser.lockUntil = new Date(Date.now() + 30 * 60 * 1000);
			await testUser.save();

			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu99999999',
					password: 'TestPass123!'
				});

			expect(res.status).toBe(423);
			expect(res.body.message).toContain('temporarily locked');
		});

		test('After 5 failed login attempts, account should be locked for 30 minutes', async () => {
			// Make 5 failed attempts
			for (let i = 0; i < 5; i++) {
				await request(app)
					.post('/api/auth/login')
					.send({
						username: 'dbu99999999',
						password: 'WrongPassword'
					});
			}

			// 6th attempt should fail with lock status
			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu99999999',
					password: 'WrongPassword'
				});

			expect(res.status).toBe(423);
			expect(res.body.message).toContain('temporarily locked');
		});

	});

	// ── Admin Login Tests ──

	describe('POST /api/auth/admin-login', () => {

		beforeEach(async () => {
			// Create admin user
			testUser = await User.create({
				name: 'Admin User',
				username: 'dbu10101010',
				password: 'AdminPass123!',
				department: 'Administration',
				year: '1st Year',
				isAdmin: true,
				role: 'admin'
			});
		});

		test('Admin login with admin privileges should succeed', async () => {
			const res = await request(app)
				.post('/api/auth/admin-login')
				.send({
					username: 'dbu10101010',
					password: 'AdminPass123!'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.token).toBeDefined();
			expect(res.body.user.isAdmin).toBe(true);
		});

		test('Admin login with non-admin account should fail with 403', async () => {
			// Create a non-admin user
			await User.create({
				name: 'Regular User',
				username: 'dbu55555555',
				password: 'TestPass123!',
				department: 'Computer Science',
				year: '1st Year',
				isAdmin: false,
				role: 'student'
			});

			const res = await request(app)
				.post('/api/auth/admin-login')
				.send({
					username: 'dbu55555555',
					password: 'TestPass123!'
				});

			expect(res.status).toBe(403);
			expect(res.body.message).toContain('admin privileges');
		});

		test('Admin login with restricted account should fail with 403 and isRestricted=true', async () => {
			testUser.isRestricted = true;
			testUser.restrictionReason = 'Violation of policies';
			await testUser.save();

			const res = await request(app)
				.post('/api/auth/admin-login')
				.send({
					username: 'dbu10101010',
					password: 'AdminPass123!'
				});

			expect(res.status).toBe(403);
			expect(res.body.isRestricted).toBe(true);
			expect(res.body.reason).toBe('Violation of policies');
		});

	});

	// ── Password Change Tests ──

	describe('PUT /api/auth/change-password', () => {

		beforeEach(async () => {
			testUser = await User.create({
				name: 'Change Password User',
				username: 'dbu77777777',
				password: 'OldPass123!',
				department: 'Computer Science',
				year: '1st Year'
			});

			// Get a valid token for this user
			const loginRes = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu77777777',
					password: 'OldPass123!'
				});
			token = loginRes.body.token;
		});

		test('Password change with correct current password should succeed', async () => {
			const res = await request(app)
				.put('/api/auth/change-password')
				.set('Authorization', `Bearer ${token}`)
				.send({
					currentPassword: 'OldPass123!',
					newPassword: 'NewPass456!'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);

			// Verify new password works on login
			const loginRes = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu77777777',
					password: 'NewPass456!'
				});

			expect(loginRes.status).toBe(200);
			expect(loginRes.body.success).toBe(true);
		});

		test('Password change with wrong current password should fail with 400', async () => {
			const res = await request(app)
				.put('/api/auth/change-password')
				.set('Authorization', `Bearer ${token}`)
				.send({
					currentPassword: 'WrongPass123!',
					newPassword: 'NewPass456!'
				});

			expect(res.status).toBe(400);
			expect(res.body.message).toContain('Current password is incorrect');
		});

		test('Password change with weak new password should fail with 400 and show policy', async () => {
			const res = await request(app)
				.put('/api/auth/change-password')
				.set('Authorization', `Bearer ${token}`)
				.send({
					currentPassword: 'OldPass123!',
					newPassword: 'weak'
				});

			expect(res.status).toBe(400);
			expect(res.body.message).toContain('Password');
		});

	});

	// ── Password Reset Tests ──

	describe('POST /api/auth/forgot-password and PUT /api/auth/reset-password', () => {

		beforeEach(async () => {
			testUser = await User.create({
				name: 'Reset Password User',
				username: 'dbu88888888',
				email: 'reset@example.com',
				password: 'OldPass123!',
				department: 'Computer Science',
				year: '1st Year'
			});
		});

		test('Forgot password with existing email should return generic success message', async () => {
			const res = await request(app)
				.post('/api/auth/forgot-password')
				.send({
					email: 'reset@example.com'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.message).toContain('password reset');
		});

		test('Forgot password with non-existent email should return generic success message (not expose existence)', async () => {
			const res = await request(app)
				.post('/api/auth/forgot-password')
				.send({
					email: 'nonexistent@example.com'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.message).toContain('password reset');
		});

		test('Password reset with valid token should succeed', async () => {
			// Generate a reset token
			const crypto = require('crypto');
			const resetToken = crypto.randomBytes(20).toString('hex');
			testUser.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
			testUser.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
			await testUser.save();

			const res = await request(app)
				.put(`/api/auth/reset-password/${resetToken}`)
				.send({
					password: 'NewResetPass123!'
				});

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.token).toBeDefined();

			// Verify new password works
			const loginRes = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu88888888',
					password: 'NewResetPass123!'
				});

			expect(loginRes.status).toBe(200);
		});

		test('Password reset with expired token should fail with 400', async () => {
			// Generate an expired reset token
			const crypto = require('crypto');
			const resetToken = crypto.randomBytes(20).toString('hex');
			testUser.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
			testUser.resetPasswordExpire = Date.now() - 1000; // Expired
			await testUser.save();

			const res = await request(app)
				.put(`/api/auth/reset-password/${resetToken}`)
				.send({
					password: 'NewResetPass123!'
				});

			expect(res.status).toBe(400);
			expect(res.body.message).toContain('Invalid token');
		});

		test('Password reset with weak password should fail with 400 and show policy', async () => {
			// Generate a valid reset token
			const crypto = require('crypto');
			const resetToken = crypto.randomBytes(20).toString('hex');
			testUser.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
			testUser.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
			await testUser.save();

			const res = await request(app)
				.put(`/api/auth/reset-password/${resetToken}`)
				.send({
					password: 'weak'
				});

			expect(res.status).toBe(400);
			expect(res.body.message).toContain('Password');
		});

	});

	// ── Session Verification Tests ──

	describe('Session Verification', () => {

		beforeEach(async () => {
			testUser = await User.create({
				name: 'Session Test User',
				username: 'dbu66666666',
				password: 'SessionPass123!',
				department: 'Computer Science',
				year: '1st Year'
			});

			// Get a valid token
			const loginRes = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu66666666',
					password: 'SessionPass123!'
				});
			token = loginRes.body.token;
		});

		test('Session with valid token should verify via /api/auth/profile', async () => {
			const res = await request(app)
				.get('/api/auth/profile')
				.set('Authorization', `Bearer ${token}`);

			expect(res.status).toBe(200);
			expect(res.body.success).toBe(true);
			expect(res.body.user.username).toBe('dbu66666666');
		});

		test('Session with deactivated user should fail verification', async () => {
			// Deactivate the user
			testUser.isActive = false;
			await testUser.save();

			const res = await request(app)
				.get('/api/auth/profile')
				.set('Authorization', `Bearer ${token}`);

			expect(res.status).toBe(401);
			expect(res.body.message).toContain('deactivated');
		});

		test('Session with restricted user should fail verification', async () => {
			// Restrict the user
			testUser.isRestricted = true;
			await testUser.save();

			const res = await request(app)
				.get('/api/auth/profile')
				.set('Authorization', `Bearer ${token}`);

			expect(res.status).toBe(403);
			expect(res.body.isRestricted).toBe(true);
		});

	});

	// ── Administrative Role Authorization Tests ──

	describe('Administrative Role Authorization', () => {

		test('User with council_president role should be recognized as admin', async () => {
			const admin = await User.create({
				name: 'Council President',
				username: 'dbu44444444',
				password: 'AdminPass123!',
				department: 'Administration',
				year: '1st Year',
				isAdmin: true,
				role: 'council_president'
			});

			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu44444444',
					password: 'AdminPass123!'
				});

			expect(res.status).toBe(200);
			expect(res.body.user.role).toBe('council_president');
		});

		test('User with system_admin role should be recognized as admin', async () => {
			const admin = await User.create({
				name: 'System Admin',
				username: 'dbu33333333',
				password: 'AdminPass123!',
				department: 'IT',
				year: '1st Year',
				isAdmin: true,
				role: 'system_admin'
			});

			const res = await request(app)
				.post('/api/auth/login')
				.send({
					username: 'dbu33333333',
					password: 'AdminPass123!'
				});

			expect(res.status).toBe(200);
			expect(res.body.user.role).toBe('system_admin');
		});

	});

});
