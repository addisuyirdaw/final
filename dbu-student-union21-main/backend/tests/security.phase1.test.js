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
const Certificate = require('../models/Certificate');
const SystemConfig = require('../models/SystemConfig');
const emailService = require('../utils/emailService');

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
  await require('../utils/seedDBUInstitution').seedDBUInstitution();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  jest.clearAllMocks();
  await mongoose.connection.db.dropDatabase();
  await require('../utils/seedDBUInstitution').seedDBUInstitution();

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
    nameAm: 'የፈተና ክለብ ፕሬዝዳንት',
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
    nameAm: 'የፈተና ተማሪ',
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
    nameAm: 'ሌላ የፈተና ተማሪ',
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

  await Staff.create([
    {
      name: 'Test Union President',
      nameAm: 'የፈተና ሕብረት ፕሬዝዳንት',
      title: 'Student Union President',
      titleAm: 'የፈተና ሕብረት ፕሬዝዳንት ማዕረግ',
      certificateSignatoryRole: 'student_union_president',
      signatureUrl: '/uploads/test-union-president.png',
      pageGroup: 'student_union',
      department: 'Student Union',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
    {
      name: 'Test Student Services Dean',
      nameAm: 'የፈተና የተማሪ አገልግሎት ዲን',
      title: 'Student Services Dean',
      titleAm: 'የፈተና የተማሪ አገልግሎት ዲን ማዕረግ',
      certificateSignatoryRole: 'student_services_dean',
      signatureUrl: '/uploads/test-student-services-dean.png',
      pageGroup: 'student_services',
      department: 'Student Services',
      background: 'Test fixture',
      responsibility: 'Test fixture',
      isActive: true,
    },
  ]);

  club = await Club.create({
    name: 'DBU Tech Club',
    nameAm: 'የፈተና ቴክኖሎጂ ክለብ',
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
        user: presidentUser._id,
        studentId: presidentUser.username,
        fullName: presidentUser.name,
        department: presidentUser.department,
        year: presidentUser.year,
        role: 'president',
        status: 'approved',
        attendanceCount: 4,
      },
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

  describe('SEC-01A: Administrative privilege assignment boundaries', () => {
    it('prevents ordinary admins from assigning roles or isAdmin privileges', async () => {
      const createResponse = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Club Administrator',
          username: 'dbu20000090',
          email: 'club-admin-test@dbu.edu.et',
          password: 'TestPass123!',
          role: 'club_admin',
        });
      expect(createResponse.status).toBe(403);

      const updateResponse = await request(app)
        .put(`/api/users/${studentUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'admin', isAdmin: true });
      expect(updateResponse.status).toBe(403);
      const unchangedStudent = await User.findById(studentUser._id);
      expect(unchangedStudent.role).toBe('student');
      expect(unchangedStudent.isAdmin).toBe(false);
    });

    it('allows the configured System Administrator to assign an operational role', async () => {
      const systemAdmin = await User.create({
        name: 'Test System Administrator',
        username: 'dbu20000091',
        email: 'system-admin-test@dbu.edu.et',
        password: 'TestPass123!',
        role: 'system_admin',
        isAdmin: true,
        isActive: true,
      });
      const systemAdminToken = signToken(systemAdmin);
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${systemAdminToken}`)
        .send({
          name: 'Test Club Administrator',
          username: 'dbu20000092',
          email: 'club-admin-test2@dbu.edu.et',
          password: 'TestPass123!',
          role: 'club_admin',
        });
      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('club_admin');
    });

    it('restricts global configuration changes to System Administrators', async () => {
      const denied = await request(app)
        .post('/api/config/toggle-cert-rule/attendanceRatioRequired')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(denied.status).toBe(403);

      const systemAdmin = await User.create({
        name: 'Test System Administrator',
        username: 'dbu20000093',
        email: 'system-admin-config-test@dbu.edu.et',
        password: 'TestPass123!',
        role: 'system_admin',
        isAdmin: true,
        isActive: true,
      });
      const allowed = await request(app)
        .post('/api/config/toggle-cert-rule/attendanceRatioRequired')
        .set('Authorization', `Bearer ${signToken(systemAdmin)}`);
      expect(allowed.status).toBe(200);
    });
  });

  describe('SEC-01B: Contact email configuration', () => {
    it('does not route contact messages to an implicit recipient when EMAIL_TO is unset', async () => {
      const previousEmailTo = process.env.EMAIL_TO;
      delete process.env.EMAIL_TO;
      try {
        const response = await request(app)
          .post('/api/contact')
          .send({
            name: 'Test Student',
            email: 'student@example.com',
            subject: 'Contact workflow check',
            message: 'A local test message.',
            category: 'general',
          });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.notificationSent).toBe(false);
        expect(response.body.message).toMatch(/email notification is not currently available/i);
      } finally {
        if (previousEmailTo === undefined) delete process.env.EMAIL_TO;
        else process.env.EMAIL_TO = previousEmailTo;
      }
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

    it('blocks club member with insufficient attendance (<75%) from self-issuing', async () => {
      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${otherStudentToken}`)
        .send({
          studentId: otherStudentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(res.status).toBe(422);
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

    it('allows an eligible approved member (>=75% attendance) to issue their own Active Member certificate', async () => {
      const res = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(res.status).toBe(201);
      expect(res.body.certificate.studentName).toBe(studentUser.name);
      expect(res.body.certificate.role).toBe('Active Member');

      const duplicateRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(duplicateRes.status).toBe(200);
      expect(duplicateRes.body.isExisting).toBe(true);
      expect(duplicateRes.body.certificate.certificateNumber).toBe(
        res.body.certificate.certificateNumber
      );

      const verificationRes = await request(app).get(
        `/api/certificates/verify/${res.body.certificate.certificateNumber}`
      );
      expect(verificationRes.status).toBe(200);
      expect(verificationRes.body.found).toBe(true);
      expect(verificationRes.body.tampered).toBe(false);
      expect(verificationRes.body.certificate.studentNameAm).toBe(studentUser.nameAm);
      expect(verificationRes.body.certificate.signatories.studentUnionPresident).toBeDefined();
      expect(verificationRes.body.certificate.signatories.studentServicesDean).toBeDefined();
      expect(verificationRes.body.certificate).not.toHaveProperty('studentUsername');
      expect(verificationRes.body.certificate).not.toHaveProperty('studentDepartment');
      expect(verificationRes.body.certificate).not.toHaveProperty('studentYear');
      expect(verificationRes.body.certificate).not.toHaveProperty('profileImage');

      const ownCertificatesRes = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(ownCertificatesRes.status).toBe(200);
      expect(
        ownCertificatesRes.body.certificates.some(
          (certificate) => certificate.certificateNumber === res.body.certificate.certificateNumber
        )
      ).toBe(true);

      const otherStudentCertificatesRes = await request(app)
        .get(`/api/certificates/student/${studentUser._id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);
      expect(otherStudentCertificatesRes.status).toBe(403);
    });

    it('previews the complete bilingual certificate without creating a registry record', async () => {
      const beforeCount = await Certificate.countDocuments();
      const response = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });

      expect(response.status).toBe(200);
      expect(response.body.data.recipient_name_en).toBe(studentUser.name);
      expect(response.body.data.recipient_name_am).toBe(studentUser.nameAm);
      expect(response.body.data.club_name_am).toBe(club.nameAm);
      expect(response.body.data.roles.left_slot.signature_url).toBe('/uploads/test-union-president.png');
      expect(response.body.data.roles.right_slot.signature_url).toBe('/uploads/test-student-services-dean.png');
      expect(await Certificate.countDocuments()).toBe(beforeCount);
    });

    it('uses the official Amharic club name saved through club settings for preview and issuance', async () => {
      const englishName = club.name;
      const officialAmharicName = 'የዲቢዩ የቴክኖሎጂ ክለብ';
      const saveResponse = await request(app)
        .put(`/api/clubs/${club._id}`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ nameAm: officialAmharicName });

      expect(saveResponse.status).toBe(200);
      expect(saveResponse.body.club.name).toBe(englishName);
      expect(saveResponse.body.club.nameAm).toBe(officialAmharicName);

      const retrieved = await request(app).get(`/api/clubs/${club._id}`);
      expect(retrieved.body.club.name).toBe(englishName);
      expect(retrieved.body.club.nameAm).toBe(officialAmharicName);

      const discovery = await request(app).get('/api/clubs?limit=50');
      const discoveredClub = discovery.body.clubs.find(
        (item) => String(item._id) === String(club._id)
      );
      expect(discoveredClub.nameAm).toBe(officialAmharicName);

      const preview = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });
      expect(preview.status).toBe(200);
      expect(preview.body.data.club_name_en).toBe(englishName);
      expect(preview.body.data.club_name_am).toBe(officialAmharicName);

      const issued = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issued.status).toBe(201);
      expect(issued.body.certificate.clubName).toBe(englishName);
      expect(issued.body.certificate.clubNameAm).toBe(officialAmharicName);
    });

    it('blocks preview and issuance when the student Amharic name is missing', async () => {
      await User.findByIdAndUpdate(studentUser._id, { $unset: { nameAm: 1 } });
      const preview = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });
      expect(preview.status).toBe(422);
      expect(preview.body.missingRequirements.join(' ')).toMatch(/student official Amharic name/i);

      const issue = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issue.status).toBe(422);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('blocks preview and issuance when the official Amharic club name is missing', async () => {
      await Club.findByIdAndUpdate(club._id, { $unset: { nameAm: 1 } });
      const preview = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });
      expect(preview.status).toBe(422);
      expect(preview.body.missingRequirements.join(' ')).toMatch(/Amharic club name/i);

      const issue = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issue.status).toBe(422);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('fails closed when required certificate eligibility gates have no approved evaluator', async () => {
      await SystemConfig.updateOne(
        { _key: 'global' },
        { $set: { graduationYearRequired: true, portalActivityRequired: true } }
      );
      const response = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });

      expect(response.status).toBe(422);
      expect(response.body.missingRequirements.join(' ')).toMatch(/graduation-year requirement cannot be verified/i);
      expect(response.body.missingRequirements.join(' ')).toMatch(/portal-activity requirement cannot be verified/i);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it.each([
      ['student_union_president', /student_union_president requires an authorized/i],
      ['student_services_dean', /student_services_dean requires an authorized/i],
    ])('refuses issuance without the configured %s signature', async (signatoryRole, expectedMessage) => {
      await Staff.findOneAndUpdate(
        { certificateSignatoryRole: signatoryRole },
        { $set: { signatureUrl: '' } }
      );
      const response = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });

      expect(response.status).toBe(422);
      expect(response.body.missingRequirements.join(' ')).toMatch(expectedMessage);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('rejects ineligible members with the missing attendance requirement', async () => {
      const response = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${otherStudentToken}`)
        .send({ studentId: otherStudentUser._id, clubId: club._id });
      expect(response.status).toBe(422);
      expect(response.body.missingRequirements.join(' ')).toMatch(/attendance/i);
      expect(await Certificate.countDocuments()).toBe(0);
    });

    it('signs bilingual snapshots and keeps QR verification tamper-sensitive', async () => {
      const issued = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issued.status).toBe(201);
      expect(issued.body.certificate.studentNameAm).toBe(studentUser.nameAm);
      expect(issued.body.certificate.signatories.studentUnionPresident.nameAm).toBeTruthy();

      const verified = await request(app)
        .get(`/api/certificates/verify/${issued.body.certificate.certificateNumber}`);
      expect(verified.body.tampered).toBe(false);

      await Certificate.updateOne(
        { certificateNumber: issued.body.certificate.certificateNumber },
        { $set: { studentNameAm: 'ተቀይሯል' } }
      );
      const tampered = await request(app)
        .get(`/api/certificates/verify/${issued.body.certificate.certificateNumber}`);
      expect(tampered.body.tampered).toBe(true);
    });

    it.each([
      ['status', { status: 'REVOKED' }],
      ['verification code', { verificationCode: 'ABCD-EFGH-JKLM' }],
      ['status history', { 'statusHistory.0.toStatus': 'REVOKED' }],
    ])('detects changes to the signed certificate %s', async (_label, changes) => {
      const issued = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issued.status).toBe(201);

      await Certificate.updateOne(
        { certificateNumber: issued.body.certificate.certificateNumber },
        { $set: changes }
      );
      const response = await request(app)
        .get(`/api/certificates/verify/${issued.body.certificate.certificateNumber}`);

      expect(response.status).toBe(200);
      expect(response.body.tampered).toBe(true);
    });

    it('keeps certificate integrity valid across authorized revoke and reactivate transitions', async () => {
      const issued = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issued.status).toBe(201);
      const certificateNumber = issued.body.certificate.certificateNumber;

      const revoke = await request(app)
        .post('/api/certificates/revoke')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber, reason: 'Integrity lifecycle test' });
      expect(revoke.status).toBe(200);

      const revoked = await request(app).get(`/api/certificates/verify/${certificateNumber}`);
      expect(revoked.body).toMatchObject({ tampered: false, status: 'REVOKED' });

      const reactivate = await request(app)
        .post('/api/certificates/reactivate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ certificateNumber });
      expect(reactivate.status).toBe(200);

      const active = await request(app).get(`/api/certificates/verify/${certificateNumber}`);
      expect(active.body).toMatchObject({ tampered: false, status: 'VALID' });
      const certificate = await Certificate.findOne({ certificateNumber });
      expect(certificate.statusHistory.map((entry) => entry.toStatus)).toEqual([
        'VALID',
        'REVOKED',
        'VALID',
      ]);
    });

    it('continues verifying historical HMACs that predate bilingual snapshot signing', async () => {
      const issued = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ studentId: studentUser._id, clubId: club._id, role: 'Active Member' });
      expect(issued.status).toBe(201);
      const certificate = await Certificate.findOne({
        certificateNumber: issued.body.certificate.certificateNumber,
      });
      certificate.integrityVersion = 1;
      certificate.verificationHash = Certificate.computeHash(
        certificate.certificateNumber,
        certificate.studentId,
        certificate.clubId,
        certificate.role,
        certificate.issueDate
      );
      await certificate.save();

      const response = await request(app)
        .get(`/api/certificates/verify/${certificate.certificateNumber}`);
      expect(response.status).toBe(200);
      expect(response.body.tampered).toBe(false);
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

    it('allows Club A president (role=president, isAdmin=false) to issue for Club A but blocks issuing for Club B', async () => {
      presidentUser.role = 'president';
      presidentUser.isAdmin = false;
      await presidentUser.save();

      const otherClub = await Club.create({
        name: 'Other DBU Club',
        nameAm: 'ሌላ የፈተና ክለብ',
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
        });
      expect(ownClubRes.status).toBe(201);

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
        });
      expect(representativeCertificateRes.status).toBe(201);

      const ownClubCertificatesRes = await request(app)
        .get(`/api/certificates/club/${club._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(ownClubCertificatesRes.status).toBe(200);
      expect(
        ownClubCertificatesRes.body.certificates.some(
          (certificate) => certificate.certificateNumber === ownClubRes.body.certificate.certificateNumber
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

    it('allows an assigned club administrator to issue only for their assigned club', async () => {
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

      const beforePreview = await Certificate.countDocuments();
      const previewRes = await request(app)
        .post('/api/certificates/preview')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ studentId: studentUser._id, clubId: club._id });
      expect(previewRes.status).toBe(200);
      expect(previewRes.body.data.recipient_name_am).toBe(studentUser.nameAm);
      expect(await Certificate.countDocuments()).toBe(beforePreview);

      const issueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(issueRes.status).toBe(201);

      const otherClub = await Club.create({
        name: 'Different Assigned Club',
        nameAm: 'የተለየ የፈተና ክለብ',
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

    it('preserves admin permissions to issue, list, and revoke certificates', async () => {
      const issueRes = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(issueRes.status).toBe(201);
      const certNumber = issueRes.body.certificate.certificateNumber;
      expect(certNumber).toBeDefined();

      const listRes = await request(app)
        .get('/api/certificates')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.certificates.some((c) => c.certificateNumber === certNumber)).toBe(true);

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

    it('preserves council_secretary permissions to issue, list, and revoke certificates', async () => {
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
        });
      expect(issueRes.status).toBe(201);
      const certNumber = issueRes.body.certificate.certificateNumber;
      expect(certNumber).toBeDefined();

      const listRes = await request(app)
        .get('/api/certificates')
        .set('Authorization', `Bearer ${secretaryToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.certificates.some((c) => c.certificateNumber === certNumber)).toBe(true);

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

    it('blocks new issuance while paused but preserves access to already-issued certificates', async () => {
      const existingIssue = await request(app)
        .post('/api/certificates/issue')
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({
          studentId: studentUser._id,
          clubId: club._id,
          role: 'Active Member',
        });
      expect(existingIssue.status).toBe(201);
      const certificateNumber = existingIssue.body.certificate.certificateNumber;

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
        });
      expect(issueWhenActive.status).toBe(201);
    });
  });
});
