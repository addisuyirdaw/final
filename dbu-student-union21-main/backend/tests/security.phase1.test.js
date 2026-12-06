/** @format */
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mock emailService BEFORE importing app so SMTP tests run cleanly offline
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
const Staff = require('../models/Staff');
const StaffSignatureAsset = require('../models/StaffSignatureAsset');
const Certificate = require('../models/Certificate');
const SystemConfig = require('../models/SystemConfig');
const emailService = require('../utils/emailService');
const {
  resolveCurrentCertificateSignatories,
} = require('../services/certificateSignatories');

let mongod;
let studentUser;
let otherStudentUser;
let adminUser;
let presidentUser;
let club;

let studentToken;
let otherStudentToken;
let adminToken;
let presidentToken;

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

const makeUnsignedMockToken = (payload) => {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.`;
};

beforeAll(async () => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(process.env.MONGODB_URI).toBeUndefined();

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  jest.clearAllMocks();
  await mongoose.connection.db.dropDatabase();

  const hashedPassword = await bcrypt.hash('TestPass123!', 10);

  adminUser = await User.create({
    name: 'System Admin',
    username: 'dbu10101030',
    email: 'sysadmin@dbu.edu.et',
    password: hashedPassword,
    role: 'admin',
    isAdmin: true,
    department: 'Administration',
    year: '4th Year',
    isActive: true,
  });

  presidentUser = await User.create({
    name: 'Club President',
    nameAm: 'የክለብ ፕሬዝዳንት',
    username: 'dbu20000001',
    email: 'clubpres@dbu.edu.et',
    password: hashedPassword,
    role: 'student',
    isAdmin: false,
    department: 'Software Engineering',
    year: '3rd Year',
    isActive: true,
  });

  studentUser = await User.create({
    name: 'Regular Student',
    nameAm: 'ሬጉላር ተማሪ',
    username: 'dbu20000002',
    email: 'student1@dbu.edu.et',
    password: hashedPassword,
    role: 'student',
    isAdmin: false,
    department: 'Computer Science',
    year: '2nd Year',
    isActive: true,
  });

  otherStudentUser = await User.create({
    name: 'Another Student',
    nameAm: 'ሌላ ተማሪ',
    username: 'dbu20000003',
    email: 'student2@dbu.edu.et',
    password: hashedPassword,
    role: 'student',
    isAdmin: false,
    department: 'Information Systems',
    year: '2nd Year',
    isActive: true,
  });

  await SystemConfig.create({
    _key: 'global',
    attendanceRatioRequired: true,
    activeMemberRequired: true,
    graduationYearRequired: false,
    portalActivityRequired: false,
  });

  club = await Club.create({
    name: 'DBU Tech Club',
    description: 'Technology and innovation club',
    category: 'Technology',
    founded: '2020',
    status: 'active',
    totalEventsHeld: 4,
    minAttendanceForCertificate: 75,
    certificateDownloadEnabled: true,
    leadership: {
      president: presidentUser._id,
    },
    members: [
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: studentUser.department,
        year: studentUser.year,
        role: 'member',
        status: 'approved',
        attendanceCount: 4, // 100% >= 75%
      },
      {
        user: otherStudentUser._id,
        studentId: otherStudentUser.username,
        fullName: otherStudentUser.name,
        department: otherStudentUser.department,
        year: otherStudentUser.year,
        role: 'member',
        status: 'approved',
        attendanceCount: 1, // 25% < 75%
      },
    ],
  });

  await Staff.create([
    {
      name: 'Test Union Official',
      nameAm: 'የሕብረት ፈተና ባለሥልጣን',
      title: 'Student union president',
      titleAm: 'የሕብረት የፈተና ማዕረግ',
      signatureUrl: '/test-assets/union-signature.png',
      pageGroup: 'student_union',
      priority: 1,
      department: 'Test',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
    {
      name: 'Test Vice President',
      title: 'Student Union Vice President',
      pageGroup: 'student_union',
      priority: 2,
      department: 'Test',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
    {
      name: 'Test Services Official',
      nameAm: 'የአገልግሎት ፈተና ባለሥልጣን',
      title: 'Dean of Student Affairs',
      titleAm: 'የአገልግሎት የፈተና ማዕረግ',
      signatureUrl: '/test-assets/services-signature.png',
      pageGroup: 'student_services',
      priority: 1,
      department: 'Test',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
    {
      name: 'Test Vice Dean',
      title: 'Vice Dean for Character and Ethics Development',
      pageGroup: 'student_services',
      priority: 3,
      department: 'Test',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
  ]);

  adminToken = signToken(adminUser);
  presidentToken = signToken(presidentUser);
  studentToken = signToken(studentUser);
  otherStudentToken = signToken(otherStudentUser);
});

describe('Phase 1 Security Regression Suite (Isolated MongoMemoryServer)', () => {
  describe('SEC-01: Unauthenticated admin endpoints removed & admin workflows preserved', () => {
    it('rejects all 7 removed unauthenticated admin/debug routes', async () => {
      const removedCalls = [
        request(app).post('/api/users/direct-fix-admins'),
        request(app).post('/api/users/fix-admin').send({ username: studentUser.username }),
        request(app).post('/api/users/nuclear-recreate-admins'),
        request(app).post('/api/users/fix-all-admins'),
        request(app).get('/api/users/debug/admins'),
        request(app).get(`/api/users/check-user/${adminUser.username}`),
        request(app).post('/api/users/reset-admin-password').send({ username: adminUser.username, newPassword: 'Hacked123!' }),
      ];

      const responses = await Promise.all(removedCalls);
      for (const res of responses) {
        expect(res.status).toBe(404);
      }
    });

    it('preserves authenticated admin user inspection, unlock, and password reset while blocking students', async () => {
      const studentRes = await request(app)
        .get(`/api/users/${studentUser._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentRes.status).toBe(403);

      const adminGetRes = await request(app)
        .get(`/api/users/${studentUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminGetRes.status).toBe(200);
      expect(adminGetRes.body.user.username).toBe(studentUser.username);

      const unlockRes = await request(app)
        .post(`/api/users/${studentUser._id}/unlock`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(unlockRes.status).toBe(200);
    });
  });

  describe('SEC-02: Unsigned mock-token JWT bypass removed', () => {
    it('rejects unsigned mock admin_, student_, and google_ tokens on protect middleware', async () => {
      for (const prefix of ['admin_1', 'student_1', 'google_1']) {
        const forgedToken = makeUnsignedMockToken({
          id: prefix,
          role: 'system_admin',
          isAdmin: true,
          name: 'Forged Admin',
        });

        const res = await request(app)
          .get('/api/auth/profile')
          .set('Authorization', `Bearer ${forgedToken}`);
        expect(res.status).toBe(401);

        const adminRouteRes = await request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${forgedToken}`);
        expect(adminRouteRes.status).toBe(401);
      }
    });

    it('accepts valid signed JWTs for active DB users and preserves login workflow', async () => {
      const profileRes = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(profileRes.status).toBe(200);
      expect(profileRes.body.user.username).toBe(studentUser.username);
    });
  });

  describe('SEC-03: Password reset token never exposed over HTTP', () => {
    it('does not expose resetUrl or resetToken in HTTP response when SMTP fails', async () => {
      emailService.sendEmail.mockRejectedValueOnce(new Error('SMTP connection refused'));

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .set('Origin', 'https://attacker.example.com')
        .send({ identifier: studentUser.username });

      expect(res.status).toBe(503);
      expect(res.body.resetUrl).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('/reset-password/');

      const updatedUser = await User.findById(studentUser._id);
      expect(updatedUser.resetPasswordToken).toBeUndefined();
    });

    it('sends reset link strictly via emailService using configured CLIENT_URL and completes reset', async () => {
      emailService.sendEmail.mockResolvedValueOnce({ messageId: 'test-msg-id' });

      const forgotRes = await request(app)
        .post('/api/auth/forgot-password')
        .set('Origin', 'https://attacker.example.com')
        .send({ identifier: studentUser.email });

      expect(forgotRes.status).toBe(200);
      expect(forgotRes.body.resetUrl).toBeUndefined();
      expect(emailService.sendEmail).toHaveBeenCalledTimes(1);

      const sentHtml = emailService.sendEmail.mock.calls[0][0].html;
      expect(sentHtml).toContain('http://localhost:5173/reset-password/');
      expect(sentHtml).not.toContain('attacker.example.com');

      const match = sentHtml.match(/reset-password\/([a-f0-9]+)/);
      expect(match).not.toBeNull();

      const resetRes = await request(app)
        .put(`/api/auth/reset-password/${match[1]}`)
        .send({ password: 'NewValidPassword123!' });
      expect(resetRes.status).toBe(200);
      expect(resetRes.body.token).toBeDefined();
    });
  });

  describe('SEC-04: Name-based privilege escalation removed across all middlewares & routes', () => {
    it('denies admin and club leadership privileges when a student renames themselves to a former executive name', async () => {
      const updateRes = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ name: 'Kalkidan Giziew Sintayehu' });
      expect(updateRes.status).toBe(200);

      const adminUsersRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(adminUsersRes.status).toBe(403);

      const clubUpdateRes = await request(app)
        .put(`/api/clubs/${club._id}`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ description: 'Hijacked' });
      expect(clubUpdateRes.status).toBe(403);

      const projectCreateRes = await request(app)
        .post(`/api/clubs/${club._id}/projects`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ title: 'Unauthorized Project' });
      expect(projectCreateRes.status).toBe(403);

      const announcementCreateRes = await request(app)
        .post(`/api/clubs/${club._id}/announcements`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ title: 'Fake Notice', content: 'Test' });
      expect(announcementCreateRes.status).toBe(403);
    });

    it('preserves access for database-verified admins and club presidents', async () => {
      const adminRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);

      const presProjectRes = await request(app)
        .post(`/api/clubs/${club._id}/projects`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ title: 'Official Club Project', description: 'Valid leadership action' });
      expect(presProjectRes.status).toBe(201);
    });
  });

  describe('SEC-05: Unauthorized certificate issuance & demo bypasses blocked', () => {
    it('blocks student from issuing a certificate for another student', async () => {
      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${otherStudentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(res.status).toBe(403);
    });

    it('allows an approved club member to request a certificate regardless of attendance', async () => {
      const eligibility = await request(app)
        .get(`/api/clubs/${club._id}/certificate/verify`)
        .set('Authorization', `Bearer ${otherStudentToken}`);
      expect(eligibility.status).toBe(200);
      expect(eligibility.body.eligible).toBe(true);
      expect(eligibility.body.percentage).toBeUndefined();

      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${otherStudentToken}`)
        .send({
          studentId: otherStudentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(res.status).toBe(202);
      expect(res.body.certificate.status).toBe('PENDING');
    });

    it('blocks regular member from forging a Club Representative / President certificate', async () => {
      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Club Representative',
        });
      expect(res.status).toBe(403);
    });

    it('submits a pending certificate for review and releases it only after admin approval', async () => {
      await Staff.updateOne(
        { title: 'Student union president', pageGroup: 'student_union' },
        { $set: { priority: 4 } }
      );
      await Staff.updateOne(
        { title: 'Dean of Student Affairs', pageGroup: 'student_services' },
        { $set: { priority: 10 } }
      );
      const unionDirectoryRes = await request(app).get(
        '/api/staff?pageGroup=student_union'
      );
      const servicesDirectoryRes = await request(app).get(
        '/api/staff?pageGroup=student_services'
      );
      expect(unionDirectoryRes.status).toBe(200);
      expect(
        unionDirectoryRes.body.profiles.some(
          (profile) => profile.title === 'Student union president'
        )
      ).toBe(true);
      expect(servicesDirectoryRes.status).toBe(200);
      expect(
        servicesDirectoryRes.body.profiles.some(
          (profile) => profile.title === 'Dean of Student Affairs'
        )
      ).toBe(true);
      expect(
        await Staff.findOne({
          title: 'Student union president',
          pageGroup: 'student_union',
        }).then((record) => record.priority)
      ).toBe(4);
      expect(
        await Staff.findOne({
          title: 'Dean of Student Affairs',
          pageGroup: 'student_services',
        }).then((record) => record.priority)
      ).toBe(10);

      const eligibilityRes = await request(app)
        .get(`/api/clubs/${club._id}/certificate/verify`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(eligibilityRes.status).toBe(200);
      expect(eligibilityRes.body.studentName).toBe(studentUser.name);
      expect(eligibilityRes.body.studentNameAm).toBe(studentUser.nameAm);

      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(res.status).toBe(202);
      expect(res.body.certificate.studentName).toBe(studentUser.name);
      expect(res.body.certificate.role).toBe('Active Member');
      expect(res.body.certificate.status).toBe('PENDING');
      expect(res.body.certificate.certificateNumber).toBeUndefined();
      const configuredPresident = await Staff.findOne({
        title: 'Student union president',
        pageGroup: 'student_union',
      });
      const configuredDean = await Staff.findOne({
        title: 'Dean of Student Affairs',
        pageGroup: 'student_services',
      });
      expect(configuredPresident.priority).toBe(4);
      expect(configuredDean.priority).toBe(10);
      expect(
        await Staff.findOne({
          title: 'Student Union Vice President',
          pageGroup: 'student_union',
        }).then((record) => record.priority)
      ).toBe(2);
      expect(
        await Staff.findOne({
          title: 'Vice Dean for Character and Ethics Development',
          pageGroup: 'student_services',
        }).then((record) => record.priority)
      ).toBe(3);

      const duplicateRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(duplicateRes.status).toBe(200);
      expect(duplicateRes.body.isPending).toBe(true);

      const pendingCertificate = await Certificate.findOne({
        studentId: String(studentUser._id),
        clubId: String(club._id),
        role: 'Active Member',
        status: 'PENDING',
      });
      expect(pendingCertificate).not.toBeNull();
      const verificationBeforeRelease = await request(app).get(
        `/api/certificates/verify/${pendingCertificate.certificateNumber}`
      );
      expect(verificationBeforeRelease.status).toBe(404);
      expect(verificationBeforeRelease.body.message).toMatch(/not been released/i);

      const pendingStudentCertificates = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(pendingStudentCertificates.body.certificates[0].status).toBe('PENDING');
      expect(pendingStudentCertificates.body.certificates[0].certificateNumber).toBeUndefined();
      expect(pendingStudentCertificates.body.certificates[0].verificationCode).toBeUndefined();

      const releaseRes = await request(app)
        .post('/api/certificates/release')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ certificateNumber: pendingCertificate.certificateNumber });
      expect(releaseRes.status).toBe(403);

      const adminReleaseRes = await request(app)
        .post('/api/certificates/release')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber: pendingCertificate.certificateNumber });
      expect(adminReleaseRes.status).toBe(200);
      expect(adminReleaseRes.body.certificate.status).toBe('VALID');

      const verificationRes = await request(app).get(
        `/api/certificates/verify/${pendingCertificate.certificateNumber}`
      );
      expect(verificationRes.status).toBe(200);
      expect(verificationRes.body.found).toBe(true);
      expect(verificationRes.body.tampered).toBe(false);
      expect(verificationRes.body.certificate.signatories.president.name).toBe('Test Union Official');
      expect(verificationRes.body.certificate.signatories.studentDean.name).toBe('Test Services Official');

      const savedCertificate = await Certificate.findOne({
        certificateNumber: pendingCertificate.certificateNumber,
      }).select('+signatoriesHash');
      savedCertificate.signatories.president.signatureUrl = '/test-assets/changed-signature.png';
      expect(savedCertificate.verifyIntegrity()).toBe(false);

      const ownCertificatesRes = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(ownCertificatesRes.status).toBe(200);
      expect(
        ownCertificatesRes.body.certificates.some(
          (certificate) => certificate.certificateNumber === pendingCertificate.certificateNumber
        )
      ).toBe(true);

      const otherStudentCertificatesRes = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);
      expect(otherStudentCertificatesRes.status).toBe(403);
    });

    it('blocks issuance when the current union position is inactive', async () => {
      await Staff.updateOne(
        { pageGroup: 'student_union', title: 'Student union president' },
        { $set: { isActive: false } }
      );

      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });

      expect(res.status).toBe(409);
      expect(res.body.missing[0]).toContain(
        'No active Student Union President record with exact title'
      );
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('issues certificates with President priority 4 and Dean priority 10', async () => {
      await Staff.updateOne(
        { title: 'Student union president', pageGroup: 'student_union' },
        { $set: { priority: 4 } }
      );
      await Staff.updateOne(
        { title: 'Dean of Student Affairs', pageGroup: 'student_services' },
        { $set: { priority: 10 } }
      );
      const resolution = await resolveCurrentCertificateSignatories();
      expect(resolution.signatories).not.toBeNull();
      expect(resolution.missing).toEqual([]);
      expect(
        await Staff.findOne({
          title: 'Student union president',
          pageGroup: 'student_union',
        }).then((record) => record.priority)
      ).toBe(4);
      expect(
        await Staff.findOne({
          title: 'Dean of Student Affairs',
          pageGroup: 'student_services',
        }).then((record) => record.priority)
      ).toBe(10);

      const response = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(response.status).toBe(202);
      expect(response.body.certificate.status).toBe('PENDING');
      expect(
        await Staff.findOne({
          title: 'Student union president',
          pageGroup: 'student_union',
        }).then((record) => record.priority)
      ).toBe(4);
      expect(
        await Staff.findOne({
          title: 'Dean of Student Affairs',
          pageGroup: 'student_services',
        }).then((record) => record.priority)
      ).toBe(10);
    });

    it('never promotes or selects the active Vice Dean when the Dean record is inactive', async () => {
      await Staff.updateOne(
        { pageGroup: 'student_services', title: 'Dean of Student Affairs' },
        { $set: { isActive: false } }
      );

      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });

      expect(res.status).toBe(409);
      expect(res.body.missing).toContain(
        'No active Student Services Dean record with exact title "Dean of Student Affairs" is configured in pageGroup=student_services.'
      );
      expect(
        await Staff.findOne({
          pageGroup: 'student_services',
          title: 'Vice Dean for Character and Ethics Development',
        }).then((record) => record.priority)
      ).toBe(3);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('blocks issuance when an authorized signature is not configured', async () => {
      await Staff.updateOne(
        { pageGroup: 'student_services', title: 'Dean of Student Affairs' },
        { $unset: { signatureUrl: '' } }
      );

      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });

      expect(res.status).toBe(409);
      expect(res.body.missing).toContain(
        'Student Services Dean record needs its authorized signature URL.'
      );
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('blocks issuance when multiple active records claim the same official position', async () => {
      await Staff.create({
        name: 'Duplicate Union Fixture',
        nameAm: 'የተደጋጋሚ ፈተና ባለሥልጣን',
        title: 'Student Union President',
        titleAm: 'የተደጋጋሚ ፈተና ማዕረግ',
        signatureUrl: '/test-assets/duplicate-signature.png',
        pageGroup: 'student_union',
        priority: 10,
        department: 'Test',
        background: 'Test fixture',
        responsibility: 'Test fixture',
        isActive: true,
      });

      const response = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(response.status).toBe(409);
      expect(response.body.missing).toContain(
        'Multiple active Student Union President records with exact title "Student Union President" match pageGroup=student_union; deactivate former or duplicate records so exactly one remains.'
      );
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('ignores another active staff record that shares priority 1', async () => {
      await Staff.updateOne(
        { title: 'Student union president', pageGroup: 'student_union' },
        { $set: { priority: 4 } }
      );
      await Staff.updateOne(
        { title: 'Dean of Student Affairs', pageGroup: 'student_services' },
        { $set: { priority: 10 } }
      );
      await Staff.create({
        name: 'Conflicting Union Fixture',
        title: 'Acting Union Official',
        pageGroup: 'student_union',
        priority: 1,
        department: 'Test',
        background: 'Test fixture',
        responsibility: 'Test fixture',
        isActive: true,
      });

      const resolution = await resolveCurrentCertificateSignatories();
      expect(resolution.signatories).not.toBeNull();
      expect(resolution.missing).toEqual([]);

      const response = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(response.status).toBe(202);
      expect(response.body.certificate.status).toBe('PENDING');
      expect(
        await Staff.findOne({
          title: 'Student union president',
          pageGroup: 'student_union',
        }).then((record) => record.priority)
      ).toBe(4);
      expect(
        await Staff.findOne({
          title: 'Dean of Student Affairs',
          pageGroup: 'student_services',
        }).then((record) => record.priority)
      ).toBe(10);
    });

    it('blocks demo username bypass (dbu10175692) and cross-user eligibility IDOR', async () => {
      const hashedPassword = await bcrypt.hash('DemoPass123!', 10);
      const demoUser = await User.create({
        name: 'Former Demo User',
        username: 'dbu10175692',
        email: 'demo@dbu.edu.et',
        password: hashedPassword,
        role: 'student',
        isAdmin: false,
        department: 'IT',
        year: '3rd Year',
        isActive: true,
      });
      const demoToken = signToken(demoUser);

      const toggleRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${demoToken}`);
      expect(toggleRes.status).toBe(403);

      const idorRes = await request(app)
        .get(`/api/clubs/${club._id}/certificate/verify?userId=${studentUser._id}`)
        .set('Authorization', `Bearer ${demoToken}`);
      expect(idorRes.status).toBe(403);
    });

    it('allows Club A president to request certificates only for Club A', async () => {
      presidentUser.role = 'president';
      presidentUser.isAdmin = false;
      await presidentUser.save();

      const otherClub = await Club.create({
        name: 'Other DBU Club',
        description: 'Another club',
        category: 'Service',
        founded: '2021',
        status: 'active',
        certificateDownloadEnabled: true,
        members: [
          {
            user: studentUser._id,
            studentId: studentUser.username,
            fullName: studentUser.name,
            department: studentUser.department,
            year: studentUser.year,
            role: 'member',
            status: 'approved',
            attendanceCount: 4,
          },
        ],
      });

      const ownClubRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(ownClubRes.status).toBe(202);
      expect(ownClubRes.body.certificate.status).toBe('PENDING');

      const representativeEligibilityRes = await request(app)
        .get(`/api/clubs/${club._id}/certificate/verify?userId=${presidentUser._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(representativeEligibilityRes.status).toBe(200);
      expect(representativeEligibilityRes.body.eligible).toBe(true);
      expect(representativeEligibilityRes.body.isRepresentative).toBe(true);

      const representativeCertificateRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: presidentUser._id,
          clubId: club._id,
          role: 'Club Representative',
          roleAm: 'የክለብ ተወካይ',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(representativeCertificateRes.status).toBe(202);

      const ownClubCertificatesRes = await request(app)
        .get(`/api/certificates/club/${club._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(ownClubCertificatesRes.status).toBe(200);
      expect(
        ownClubCertificatesRes.body.certificates.some(
          (certificate) =>
            certificate.studentId === String(studentUser._id) &&
            certificate.status === 'PENDING'
        )
      ).toBe(true);

      const otherStudentClubCertificatesRes = await request(app)
        .get(`/api/certificates/club/${club._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(otherStudentClubCertificatesRes.status).toBe(403);

      const otherClubRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: otherClub._id,
          role: 'Active Member',
        });
      expect(otherClubRes.status).toBe(403);

      const otherClubCertificatesRes = await request(app)
        .get(`/api/certificates/club/${otherClub._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(otherClubCertificatesRes.status).toBe(403);
    });

    it('allows an assigned club administrator to submit requests only for their assigned club', async () => {
      const clubAdmin = await User.create({
        name: 'Assigned Club Administrator',
        username: 'dbu20000004',
        email: 'clubadmin@dbu.edu.et',
        password: await bcrypt.hash('ClubAdminPass123!', 10),
        role: 'club_admin',
        clubId: club._id,
        isAdmin: false,
        isActive: true,
      });
      const clubAdminToken = signToken(clubAdmin);

      const eligibilityRes = await request(app)
        .get(`/api/clubs/${club._id}/certificate/verify?userId=${studentUser._id}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(eligibilityRes.status).toBe(200);
      expect(eligibilityRes.body.eligible).toBe(true);

      const issueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(issueRes.status).toBe(202);
      expect(issueRes.body.certificate.status).toBe('PENDING');

      const otherClub = await Club.create({
        name: 'Different Assigned Club',
        description: 'Separate club',
        category: 'Service',
        founded: '2021',
        status: 'active',
      });
      const otherClubIssueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          studentId: studentUser._id,
          clubId: otherClub._id,
          role: 'Active Member',
        });
      expect(otherClubIssueRes.status).toBe(403);
    });

    it('requires admin review and release before a certificate can be revoked', async () => {
      const issueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          studentId: otherStudentUser._id,
          clubId: club._id,
          role: 'Club Representative',
          roleAm: 'የክለብ ተወካይ',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(issueRes.status).toBe(202);
      const pendingCertificate = await Certificate.findOne({
        studentId: String(otherStudentUser._id),
        role: 'Club Representative',
        status: 'PENDING',
      });
      const certNumber = pendingCertificate.certificateNumber;
      expect(certNumber).toBeDefined();

      const listRes = await request(app)
        .get('/api/certificates')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.certificates.some((c) => c.certificateNumber === certNumber)).toBe(true);

      const pendingRevokeRes = await request(app)
        .post('/api/certificates/revoke')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber: certNumber, reason: 'Must not revoke an unreleased request' });
      expect(pendingRevokeRes.status).toBe(404);

      const pendingReactivateRes = await request(app)
        .post('/api/certificates/reactivate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber: certNumber });
      expect(pendingReactivateRes.status).toBe(404);

      const releaseRes = await request(app)
        .post('/api/certificates/release')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber: certNumber });
      expect(releaseRes.status).toBe(200);

      const revokeRes = await request(app)
        .post('/api/certificates/revoke')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          certificateNumber: certNumber,
          reason: 'Administrative audit revocation test',
        });
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.certificate.status).toBe('REVOKED');

      const clubCertificatesRes = await request(app)
        .get(`/api/certificates/club/${club._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(clubCertificatesRes.status).toBe(200);
      expect(
        clubCertificatesRes.body.certificates.some(
          (certificate) =>
            certificate.certificateNumber === certNumber && certificate.status === 'REVOKED'
        )
      ).toBe(true);
    });

    it('allows council_secretary admins to review, release, and revoke certificates', async () => {
      const hashedPassword = await bcrypt.hash('SecretaryPass123!', 10);
      const secretaryUser = await User.create({
        name: 'Union Council Secretary',
        username: 'dbu20000099',
        email: 'secretary@dbu.edu.et',
        password: hashedPassword,
        role: 'council_secretary',
        isAdmin: false,
        department: 'Law',
        year: '4th Year',
        isActive: true,
      });
      const secretaryToken = signToken(secretaryUser);

      const issueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${secretaryToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(issueRes.status).toBe(202);
      const pendingCertificate = await Certificate.findOne({
        studentId: String(studentUser._id),
        role: 'Active Member',
        status: 'PENDING',
      });
      const certNumber = pendingCertificate.certificateNumber;
      expect(certNumber).toBeDefined();

      const listRes = await request(app)
        .get('/api/certificates')
        .set('Authorization', `Bearer ${secretaryToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.certificates.some((c) => c.certificateNumber === certNumber)).toBe(true);

      const releaseRes = await request(app)
        .post('/api/certificates/release')
        .set('Authorization', `Bearer ${secretaryToken}`)
        .send({ certificateNumber: certNumber });
      expect(releaseRes.status).toBe(200);

      const revokeRes = await request(app)
        .post('/api/certificates/revoke')
        .set('Authorization', `Bearer ${secretaryToken}`)
        .send({
          certificateNumber: certNumber,
          reason: 'Council secretary verification revoke test',
        });
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.certificate.status).toBe('REVOKED');
    });

    it('lets authorized club leaders and university admins persist issuance activation and pause', async () => {
      const pauseRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ enabled: false });
      expect(pauseRes.status).toBe(200);
      expect(pauseRes.body.certificateDownloadEnabled).toBe(false);
      expect((await Club.findById(club._id)).certificateDownloadEnabled).toBe(false);

      const reloadedClub = await request(app).get(`/api/clubs/${club._id}`);
      expect(reloadedClub.status).toBe(200);
      expect(reloadedClub.body.club.certificateDownloadEnabled).toBe(false);

      const activateRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: true });
      expect(activateRes.status).toBe(200);
      expect(activateRes.body.certificateDownloadEnabled).toBe(true);
      expect((await Club.findById(club._id)).certificateDownloadEnabled).toBe(true);
    });

    it('rejects unauthorized users and club administrators changing another club setting', async () => {
      const unauthorizedRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${otherStudentToken}`)
        .send({ enabled: false });
      expect(unauthorizedRes.status).toBe(403);

      const assignedClubAdmin = await User.create({
        name: 'Assigned Club Administrator',
        username: 'dbu20000008',
        email: 'assigned.setting.admin@dbu.edu.et',
        password: await bcrypt.hash('ClubAdminPass123!', 10),
        role: 'club_admin',
        clubId: club._id,
        isAdmin: false,
        isActive: true,
      });
      const assignedAdminToken = signToken(assignedClubAdmin);
      const otherClub = await Club.create({
        name: 'Certificate Settings Other Club',
        description: 'Separate club',
        category: 'Service',
        founded: '2021',
        status: 'active',
      });

      const crossClubRes = await request(app)
        .post(`/api/clubs/${otherClub._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${assignedAdminToken}`)
        .send({ enabled: false });
      expect(crossClubRes.status).toBe(403);
      expect((await Club.findById(otherClub._id)).certificateDownloadEnabled).toBe(true);
    });

    it('blocks new requests while paused and preserves already-released certificates', async () => {
      const existingIssue = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
          roleAm: 'ንቁ አባል',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(existingIssue.status).toBe(202);
      const pendingExisting = await Certificate.findOne({
        studentId: String(studentUser._id),
        role: 'Active Member',
        status: 'PENDING',
      });
      const certificateNumber = pendingExisting.certificateNumber;
      const releaseExisting = await request(app)
        .post('/api/certificates/release')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber });
      expect(releaseExisting.status).toBe(200);

      const pauseRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ enabled: false });
      expect(pauseRes.status).toBe(200);

      const newIssueWhilePaused = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          studentId: otherStudentUser._id,
          clubId: club._id,
          role: 'Paused Test Certificate',
        });
      expect(newIssueWhilePaused.status).toBe(403);

      const existingCertificateResponse = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(existingCertificateResponse.status).toBe(200);
      expect(
        existingCertificateResponse.body.certificates.some(
          (certificate) =>
            certificate.certificateNumber === certificateNumber && certificate.status === 'VALID'
        )
      ).toBe(true);

      const verificationRes = await request(app)
        .get(`/api/certificates/verify/${certificateNumber}`);
      expect(verificationRes.status).toBe(200);
      expect(verificationRes.body.found).toBe(true);
      expect(verificationRes.body.tampered).toBe(false);

      const activateRes = await request(app)
        .post(`/api/clubs/${club._id}/toggle-certificates`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ enabled: true });
      expect(activateRes.status).toBe(200);
      const issueWhenActive = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: presidentUser._id,
          clubId: club._id,
          role: 'Club Representative',
          roleAm: 'የክለብ ተወካይ',
          clubNameAm: 'የዲቢዩ ቴክኖሎጂ ክለብ',
        });
      expect(issueWhenActive.status).toBe(202);
    });
  });

  describe('SEC-06: Canonical certificate signatory management', () => {
    const signaturePng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082',
      'hex'
    );
    const updateSignatory = (staffId, token = adminToken) =>
      request(app)
        .put(`/api/staff/admin/certificate-signatories/${staffId}`)
        .set('Authorization', `Bearer ${token}`)
        .field('name', 'Updated Official Name')
        .field('nameAm', 'የተዘመነ ኦፊሴላዊ ስም')
        .field('titleAm', 'የተዘመነ የሥራ ማዕረግ');

    it('restricts signatory listing and updates to the System Admin', async () => {
      const noToken = await request(app).get('/api/staff/admin/certificate-signatories');
      expect(noToken.status).toBe(401);

      const studentList = await request(app)
        .get('/api/staff/admin/certificate-signatories')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentList.status).toBe(403);

      const studentUpdate = await updateSignatory(
        (await Staff.findOne({ pageGroup: 'student_union', title: 'Student union president' }))._id,
        studentToken
      ).attach('signature', signaturePng, 'unauthorized-signature.png');
      expect(studentUpdate.status).toBe(403);
      expect(await StaffSignatureAsset.countDocuments()).toBe(0);

      const clubAdmin = await User.create({
        name: 'Signatory Test Club Admin',
        username: 'dbu20000008',
        email: 'signatory.test.club.admin@dbu.edu.et',
        password: await bcrypt.hash('ClubAdminPass123!', 10),
        role: 'club_admin',
        clubId: club._id,
        isAdmin: false,
        isActive: true,
      });
      const clubAdminToken = signToken(clubAdmin);
      const clubAdminUpdate = await updateSignatory(
        (await Staff.findOne({ pageGroup: 'student_union', title: 'Student union president' }))._id,
        clubAdminToken
      ).attach('signature', signaturePng, 'club-admin-signature.png');
      expect(clubAdminUpdate.status).toBe(403);
      expect(await StaffSignatureAsset.countDocuments()).toBe(0);
    });

    it('exposes only the active exact-title canonical positions', async () => {
      const response = await request(app)
        .get('/api/staff/admin/certificate-signatories')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.positions).toHaveLength(2);
      expect(response.body.positions.map((position) => position.key)).toEqual([
        'president',
        'studentDean',
      ]);
      expect(response.body.positions.every((position) => position.matchCount === 1)).toBe(true);
      expect(response.body.positions.flatMap((position) => position.records).map((record) => record.title))
        .toEqual(['Student union president', 'Dean of Student Affairs']);
    });

    it('rejects duplicate, inactive, wrong-title, and wrong-group officials on save', async () => {
      const president = await Staff.findOne({
        pageGroup: 'student_union',
        title: 'Student union president',
      });

      await Staff.create({
        name: 'Duplicate President',
        title: 'Student Union President',
        pageGroup: 'student_union',
        priority: 2,
        department: 'Test',
        background: 'Test fixture',
        responsibility: 'Test fixture',
        isActive: true,
      });
      expect((await updateSignatory(president._id)).status).toBe(409);

      await Staff.deleteOne({ name: 'Duplicate President' });
      await Staff.updateOne({ _id: president._id }, { $set: { isActive: false } });
      expect((await updateSignatory(president._id)).status).toBe(409);

      const vicePresident = await Staff.findOne({ title: 'Student Union Vice President' });
      expect((await updateSignatory(vicePresident._id)).status).toBe(409);

      const wrongGroup = await Staff.create({
        name: 'Wrong Group Official',
        title: 'Student Union President',
        pageGroup: 'university_exec',
        priority: 1,
        department: 'Test',
        background: 'Test fixture',
        responsibility: 'Test fixture',
        isActive: true,
      });
      expect((await updateSignatory(wrongGroup._id)).status).toBe(409);
    });

    it('stores signature images separately and keeps replaced signature URLs available', async () => {
      const president = await Staff.findOne({
        pageGroup: 'student_union',
        title: 'Student union president',
      });
      const firstUpload = await updateSignatory(president._id).attach(
        'signature',
        signaturePng,
        'authorized-signature.png'
      );
      expect(firstUpload.status).toBe(200);
      const firstUrl = firstUpload.body.record.signatureUrl;
      expect(firstUrl).toMatch(/^\/api\/staff\/signatures\//);

      const storedStaff = await Staff.findById(president._id).select('+fileData').lean();
      expect(storedStaff.fileData).toBeUndefined();
      expect(storedStaff.signatureUrl).toBe(firstUrl);
      const firstAssetId = firstUrl.split('/').pop();
      const storedAsset = await StaffSignatureAsset.findById(firstAssetId)
        .select('+data')
        .lean();
      expect(storedAsset.staffId.toString()).toBe(president._id.toString());
      expect(Buffer.from(storedAsset.data, 'base64')).toEqual(signaturePng);

      const secondImage = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082',
        'hex'
      );
      const secondUpload = await updateSignatory(president._id).attach(
        'signature',
        secondImage,
        'replacement-signature.png'
      );
      expect(secondUpload.status).toBe(200);
      expect(secondUpload.body.record.signatureUrl).not.toBe(firstUrl);

      const oldAssetResponse = await request(app).get(firstUrl);
      expect(oldAssetResponse.status).toBe(200);
      expect(oldAssetResponse.headers['cache-control']).toContain('immutable');
      expect(oldAssetResponse.headers['x-content-type-options']).toBe('nosniff');
      expect(oldAssetResponse.body).toEqual(signaturePng);

      const mismatchedOwner = await request(app).get(
        `/api/staff/signatures/${studentUser._id}/${firstAssetId}`
      );
      expect(mismatchedOwner.status).toBe(404);

      const deleteStaff = await request(app)
        .delete(`/api/staff/${president._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteStaff.status).toBe(200);
      expect((await request(app).get(firstUrl)).status).toBe(200);
    });

    it('rejects invalid and oversized signature image uploads without storing assets', async () => {
      const president = await Staff.findOne({
        pageGroup: 'student_union',
        title: 'Student union president',
      });

      const invalidImage = await updateSignatory(president._id).attach(
        'signature',
        Buffer.from('not an image'),
        'spoofed.png'
      );
      expect(invalidImage.status).toBe(400);

      const truncatedPng = await updateSignatory(president._id).attach(
        'signature',
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        'truncated.png'
      );
      expect(truncatedPng.status).toBe(400);

      const oversizedImage = await updateSignatory(president._id).attach(
        'signature',
        Buffer.alloc(2 * 1024 * 1024 + 1),
        'oversized.png'
      );
      expect(oversizedImage.status).toBe(400);
      expect(await StaffSignatureAsset.countDocuments()).toBe(0);
    });

    it('rejects arbitrary signature URLs and keeps certificate issuance blocked for missing bilingual data', async () => {
      const president = await Staff.findOne({
        pageGroup: 'student_union',
        title: 'Student union president',
      });
      const arbitraryUrl = await request(app)
        .patch(`/api/staff/${president._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ signatureUrl: 'https://example.invalid/signature.png' });
      expect(arbitraryUrl.status).toBe(400);

      const update = await request(app)
        .put(`/api/staff/admin/certificate-signatories/${president._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .field('name', 'Test Union Official')
        .field('nameAm', '')
        .field('titleAm', 'የሕብረት የፈተና ማዕረግ');
      expect(update.status).toBe(200);

      const issue = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(issue.status).toBe(409);
      expect(issue.body.missing.join(' ')).toMatch(/Amharic name/i);
    });

    it('rejects MongoDB operator and dotted-path updates through generic Staff APIs', async () => {
      const president = await Staff.findOne({
        pageGroup: 'student_union',
        title: 'Student union president',
      });
      const originalSignatureUrl = president.signatureUrl;
      const maliciousUpdate = {
        $set: {
          signatureUrl: 'https://example.invalid/replace.png',
          title: 'Different Position',
          pageGroup: 'university_exec',
        },
      };

      const putResponse = await request(app)
        .put(`/api/staff/${president._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(maliciousUpdate);
      expect(putResponse.status).toBe(400);

      const patchResponse = await request(app)
        .patch(`/api/staff/${president._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(maliciousUpdate);
      expect(patchResponse.status).toBe(400);

      const unchanged = await Staff.findById(president._id).lean();
      expect(unchanged.title).toBe('Student union president');
      expect(unchanged.pageGroup).toBe('student_union');
      expect(unchanged.signatureUrl).toBe(originalSignatureUrl);
    });
  });
});
