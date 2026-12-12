const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../utils/emailService', () => ({
  transporter: { verify: jest.fn() },
  sendEmail: jest.fn(),
  sendMemberApprovalEmail: jest.fn(),
}));

const app = require('../server');
const User = require('../models/User');
const Club = require('../models/Club');
const ClubProposal = require('../models/ClubProposal');
const Institution = require('../models/Institution');
const CLUB_CATEGORIES = require('../../project/shared/clubCategories.json');

let mongod;
let student;
let admin;
let club;
let rotaractClub;
let studentToken;
let adminToken;

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

const proposalPayload = (name, category = 'Academic') => ({
  proposer: {
    fullName: 'Forged Proposer',
    studentId: 'dbu99999999',
    department: 'Forged Department',
    year: '5th Year',
    phone: '0911000000',
    email: 'forged@example.com',
    user: admin?._id,
  },
  proposedClub: {
    name,
    category,
    campus: 'Main Campus',
    shortDescription: 'A student club proposal for integration testing.',
    rationale: 'Students have requested this activity.',
    objectives: 'Build a student community.',
    activities: 'Hold regular workshops.',
    benefits: 'Provide peer learning opportunities.',
    estimatedFoundingMembers: 8,
  },
  foundingTeam: {
    proposedLeader: 'Forged Proposer',
    foundingMembers: '',
    facultyAdvisor: '',
  },
});

const rotaractAnswers = (overrides = {}) => ({
  fullName: 'Forged Applicant',
  studentId: 'dbu99999999',
  department: 'Forged Department',
  year: '5th Year',
  gender: 'Female',
  age: '20',
  phone: '0911222333',
  email: 'student@dbu.edu.et',
  telegram: '@student',
  institution: 'Debre Berhan University',
  knowledge: 'Rotaract supports service projects.',
  motivation: 'I want to contribute to the community.',
  expectations: 'I hope to learn and serve.',
  volunteerExperience: 'No',
  volunteerDetails: '',
  interestedAreas: ['Community service'],
  contribution: 'I can help organize events.',
  willingToParticipate: 'Yes',
  timeCommitment: '1–2 hours per week',
  ...overrides,
});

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
  await mongoose.connection.db.dropDatabase();
  await require('../utils/seedDBUInstitution').seedDBUInstitution();
  const password = await bcrypt.hash('TestPass123!', 10);

  student = await User.create({
    name: 'Verified Student',
    username: 'dbu52000099',
    email: 'student@dbu.edu.et',
    password,
    role: 'student',
    isAdmin: false,
    department: 'Computer Science',
    year: '2nd Year',
    isActive: true,
  });
  admin = await User.create({
    name: 'University Admin',
    username: 'dbu10101030',
    email: 'admin@dbu.edu.et',
    password,
    role: 'admin',
    isAdmin: true,
    department: 'Administration',
    year: '4th Year',
    isActive: true,
  });

  studentToken = signToken(student);
  adminToken = signToken(admin);

  club = await Club.create({
    name: 'DBU Integrity Test Club',
    category: 'Academic',
    description: 'A club used to test membership registration.',
    founded: '2025',
    status: 'active',
    requireApproval: true,
  });
  rotaractClub = await Club.create({
    name: 'DBU Rotaract Club',
    category: 'Service',
    description: 'Student service and community activities.',
    founded: '2025',
    status: 'active',
    requireApproval: false,
  });
});

describe('Registration identity and classification integrity', () => {
  it('uses the selected active institution policy for registration and login', async () => {
    const institution = await Institution.create({
      code: 'AAU',
      slug: 'addis-ababa-university',
      officialName: 'Addis Ababa University',
      institutionType: 'university',
      studentIdPolicy: {
        format: 'regex',
        pattern: '^aau\\d{7}$',
        minLength: 10,
        maxLength: 10,
      },
      registrationFields: [
        { key: 'program', label: 'Program', type: 'select', required: true, options: ['Computing'] },
      ],
    });

    const missingProgram = await request(app)
      .post('/api/auth/register')
      .send({
        institutionCode: 'AAU',
        username: 'aau1234567',
        password: 'TestPass123!',
        name: 'New Student',
      });
    expect(missingProgram.status).toBe(400);

    const registered = await request(app)
      .post('/api/auth/register')
      .send({
        institutionCode: 'AAU',
        institutionId: student.institutionId,
        username: 'aau1234567',
        password: 'TestPass123!',
        name: 'New Student',
        registrationData: { program: 'Computing' },
      });
    expect(registered.status).toBe(201);
    expect(registered.body.user.institutionId).toBe(institution._id.toString());

    const wrongInstitution = await request(app)
      .post('/api/auth/login')
      .send({ institutionCode: 'DBU', username: 'aau1234567', password: 'TestPass123!' });
    expect(wrongInstitution.status).toBe(401);

    const successfulLogin = await request(app)
      .post('/api/auth/login')
      .send({ institutionCode: 'AAU', username: 'aau1234567', password: 'TestPass123!' });
    expect(successfulLogin.status).toBe(200);
    expect(successfulLogin.body.user.institutionCode).toBe('AAU');

    const foreignClub = await Club.create({
      name: 'AAU Private Club',
      category: 'Academic',
      description: 'Private club from another institution.',
      founded: '2025',
      status: 'active',
      institutionId: institution._id,
    });
    const crossTenantRead = await request(app)
      .get(`/api/clubs/${foreignClub._id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(crossTenantRead.status).toBe(404);

    const crossTenantWrite = await request(app)
      .put(`/api/users/${registered.body.user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cross-tenant edit' });
    expect(crossTenantWrite.status).toBe(404);
    expect((await User.findById(registered.body.user.id)).name).toBe('New Student');
  });

  it('requires an authenticated student and stores account identity for membership applications', async () => {
    const unauthenticated = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .send({ background: 'I want to participate.' });
    expect(unauthenticated.status).toBe(401);

    const nonStudent = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ background: 'I want to participate.' });
    expect(nonStudent.status).toBe(403);

    const submitted = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        fullName: 'Impersonated Name',
        studentId: 'dbu99999999',
        department: 'Impersonated Department',
        year: '5th Year',
        background: 'I want to participate.',
        applicationData: {
          user: admin._id,
          fullName: 'Nested Impersonated Name',
          studentId: 'dbu99999999',
          department: 'Nested Impersonated Department',
          year: '5th Year',
          portfolio: 'Preserved application answer',
        },
      });

    expect(submitted.status).toBe(200);
    const savedClub = await Club.findById(club._id);
    expect(savedClub.members).toHaveLength(1);
    expect(savedClub.members[0].user.toString()).toBe(student._id.toString());
    expect(savedClub.members[0].fullName).toBe(student.name);
    expect(savedClub.members[0].studentId).toBe(student.username);
    expect(savedClub.members[0].department).toBe(student.department);
    expect(savedClub.members[0].year).toBe(student.year);
    expect(savedClub.members[0].applicationData).toMatchObject({
      fullName: student.name,
      studentId: student.username,
      department: student.department,
      year: student.year,
      portfolio: 'Preserved application answer',
    });
    expect(savedClub.members[0].applicationData.user).toBeUndefined();

    const duplicate = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ background: 'A duplicate request.' });
    expect(duplicate.status).toBe(400);
    expect((await Club.findById(club._id)).members).toHaveLength(1);
  });

  it('does not reassign another student membership when submitted contact details collide', async () => {
    const anotherStudent = await User.create({
      name: 'Verified Student B',
      username: 'dbu52000100',
      email: 'studentb@dbu.edu.et',
      password: student.password,
      role: 'student',
      isAdmin: false,
      department: 'Biology',
      year: '3rd Year',
      isActive: true,
    });
    const anotherStudentToken = signToken(anotherStudent);

    club.members.push({
      user: student._id,
      studentId: student.username,
      fullName: student.name,
      department: student.department,
      year: student.year,
      contact: 'shared-contact@dbu.edu.et',
      phone: '0911223344',
      email: student.email,
      background: 'Original application',
      applicationData: { originalAnswer: 'Keep this value' },
      status: 'withdrawn',
    });
    await club.save();
    const originalMember = club.members[0];
    const originalMemberId = originalMember._id;

    const response = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${anotherStudentToken}`)
      .send({
        fullName: 'Forged Name',
        studentId: 'dbu99999999',
        department: 'Forged Department',
        year: '5th Year',
        contact: 'shared-contact@dbu.edu.et',
        phone: '0911223344',
        email: student.email,
        background: 'A different student application',
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/cannot be safely linked/i);
    expect(response.body.message).not.toContain(student.name);
    expect(response.body.message).not.toContain(student.username);

    const unchangedClub = await Club.findById(club._id);
    expect(unchangedClub.members).toHaveLength(1);
    const unchangedMember = unchangedClub.members.id(originalMemberId);
    expect(unchangedMember.user.toString()).toBe(student._id.toString());
    expect(unchangedMember.studentId).toBe(student.username);
    expect(unchangedMember.fullName).toBe(student.name);
    expect(unchangedMember.department).toBe(student.department);
    expect(unchangedMember.year).toBe(student.year);
    expect(unchangedMember.contact).toBe('shared-contact@dbu.edu.et');
    expect(unchangedMember.phone).toBe('0911223344');
    expect(unchangedMember.email).toBe(student.email);
    expect(unchangedMember.background).toBe('Original application');
    expect(unchangedMember.applicationData).toMatchObject({
      originalAnswer: 'Keep this value',
    });
    expect(unchangedMember.status).toBe('withdrawn');
  });

  it('returns a conflict without claiming unowned legacy records in any membership state', async () => {
    const statuses = ['pending', 'approved', 'rejected', 'withdrawn'];

    for (const [index, status] of statuses.entries()) {
      const legacyMember = {
        user: null,
        studentId: index === 0 ? student.username : `legacy-student-${index}`,
        fullName: `Legacy Student ${index}`,
        department: 'Legacy Department',
        year: '2nd Year',
        contact: `legacy-contact-${index}@dbu.edu.et`,
        phone: `091122330${index}`,
        email: `legacy-${index}@dbu.edu.et`,
        background: 'Historical application',
        applicationData: { originalAnswer: `legacy-${index}` },
        status,
      };
      club.members.push(legacyMember);
      await club.save();
      const legacyId = club.members[club.members.length - 1]._id;

      const response = await request(app)
        .post(`/api/clubs/${club._id}/join`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          contact: legacyMember.contact,
          phone: legacyMember.phone,
          background: 'New application',
        });

      expect(response.status).toBe(409);
      expect(response.body.message).toMatch(/cannot be safely linked/i);
      expect(response.body.message).not.toContain(legacyMember.fullName);

      const persistedClub = await Club.findById(club._id);
      expect(persistedClub.members).toHaveLength(index + 1);
      const persistedMember = persistedClub.members.id(legacyId);
      expect(persistedMember.user).toBeNull();
      expect(persistedMember.studentId).toBe(legacyMember.studentId);
      expect(persistedMember.fullName).toBe(legacyMember.fullName);
      expect(persistedMember.contact).toBe(legacyMember.contact);
      expect(persistedMember.phone).toBe(legacyMember.phone);
      expect(persistedMember.email).toBe(legacyMember.email);
      expect(persistedMember.status).toBe(status);
      expect(persistedMember.applicationData).toMatchObject(legacyMember.applicationData);
    }
  });

  it('allows the authenticated owner to reapply after rejection or withdrawal without relying on contacts', async () => {
    for (const [index, status] of ['rejected', 'withdrawn'].entries()) {
      const statusClub = await Club.create({
        name: `Reapplication Integrity Club ${index}`,
        category: 'Academic',
        description: 'A club used to test authenticated reapplication.',
        founded: '2025',
        status: 'active',
        requireApproval: true,
        members: [{
          user: student._id,
          studentId: student.username,
          fullName: student.name,
          department: student.department,
          year: student.year,
          contact: `old-contact-${index}@dbu.edu.et`,
          phone: `091122339${index}`,
          email: student.email,
          background: 'Previous application',
          status,
        }],
      });
      const existingMemberId = statusClub.members[0]._id;

      const response = await request(app)
        .post(`/api/clubs/${statusClub._id}/join`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          contact: `new-contact-${index}@dbu.edu.et`,
          phone: `091122338${index}`,
          background: 'Updated application',
        });

      expect(response.status).toBe(200);
      const updatedClub = await Club.findById(statusClub._id);
      expect(updatedClub.members).toHaveLength(1);
      const updatedMember = updatedClub.members.id(existingMemberId);
      expect(updatedMember.user.toString()).toBe(student._id.toString());
      expect(updatedMember.studentId).toBe(student.username);
      expect(updatedMember.fullName).toBe(student.name);
      expect(updatedMember.status).toBe('pending');
      expect(updatedMember.contact).toBe(`new-contact-${index}@dbu.edu.et`);
      expect(updatedMember.background).toBe('Updated application');
    }
  });

  it('preserves normal auto-approval and keeps Rotaract applications pending', async () => {
    club.requireApproval = false;
    await club.save();
    const normalJoin = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ background: 'I want to participate.' });
    expect(normalJoin.status).toBe(200);
    expect(normalJoin.body.autoApproved).toBe(true);

    const duplicateApprovedJoin = await request(app)
      .post(`/api/clubs/${club._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ background: 'A duplicate approved application.' });
    expect(duplicateApprovedJoin.status).toBe(400);
    expect((await Club.findById(club._id)).members).toHaveLength(1);

    const rotaractJoin = await request(app)
      .post(`/api/clubs/${rotaractClub._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        background: 'I want to participate.',
        applicationData: rotaractAnswers(),
      });
    expect(rotaractJoin.status).toBe(200);
    expect(rotaractJoin.body.autoApproved).toBe(false);
    expect((await Club.findById(rotaractClub._id)).members[0].status).toBe('pending');
  });

  it('requires complete Rotaract answers and rejects missing applicationData', async () => {
    const missingAnswers = await request(app)
      .post(`/api/clubs/${rotaractClub._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ background: 'I want to participate.' });
    expect(missingAnswers.status).toBe(400);
    expect(missingAnswers.body.message).toMatch(/Rotaract application answers are required/i);

    const missingInterest = await request(app)
      .post(`/api/clubs/${rotaractClub._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        background: 'I want to participate.',
        applicationData: rotaractAnswers({ interestedAreas: [] }),
      });
    expect(missingInterest.status).toBe(400);
    expect(missingInterest.body.message).toMatch(/Area of Interest/i);

    const invalidAge = await request(app)
      .post(`/api/clubs/${rotaractClub._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        background: 'I want to participate.',
        applicationData: rotaractAnswers({ age: '14' }),
      });
    expect(invalidAge.status).toBe(400);
    expect(invalidAge.body.message).toMatch(/valid Age/i);

    const missingVolunteerDetails = await request(app)
      .post(`/api/clubs/${rotaractClub._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        background: 'I want to participate.',
        applicationData: rotaractAnswers({
          volunteerExperience: 'Yes',
          volunteerDetails: '',
        }),
      });
    expect(missingVolunteerDetails.status).toBe(400);
    expect(missingVolunteerDetails.body.message).toMatch(/Volunteer Experience/i);
  });

  it('requires a student account for proposals and derives proposer identity from that account', async () => {
    const payload = proposalPayload('Identity-Protected Club');
    const unauthenticated = await request(app)
      .post('/api/club-proposals')
      .send(payload);
    expect(unauthenticated.status).toBe(401);

    const nonStudent = await request(app)
      .post('/api/club-proposals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(nonStudent.status).toBe(403);

    const submitted = await request(app)
      .post('/api/club-proposals')
      .set('Authorization', `Bearer ${studentToken}`)
      .send(payload);
    expect(submitted.status).toBe(201);

    const saved = await ClubProposal.findOne({
      referenceId: submitted.body.referenceId,
    });
    expect(saved.proposer).toMatchObject({
      fullName: student.name,
      studentId: student.username,
      department: student.department,
      year: student.year,
      user: student._id,
    });
    expect(saved.proposer.phone).toBe('0911000000');
    expect(saved.proposer.email).toBe(student.email);

    const publicStatus = await request(app)
      .get(`/api/club-proposals/status/${submitted.body.referenceId}`);
    expect(publicStatus.status).toBe(200);
    expect(publicStatus.body.proposal.status).toBe('Pending Review');
  });

  it('accepts all canonical categories and rejects unsupported new proposal categories', async () => {
    for (const [index, category] of CLUB_CATEGORIES.entries()) {
      const submitted = await request(app)
        .post('/api/club-proposals')
        .set('Authorization', `Bearer ${studentToken}`)
        .send(proposalPayload(`Canonical Category Club ${index}`, category));
      expect(submitted.status).toBe(201);
      expect(submitted.body.proposal.category).toBe(category);
    }

    const unsupported = await request(app)
      .post('/api/club-proposals')
      .set('Authorization', `Bearer ${studentToken}`)
      .send(proposalPayload('Unsupported Category Club', 'Leadership'));
    expect(unsupported.status).toBe(400);
    expect(await ClubProposal.findOne({ 'proposedClub.name': 'Unsupported Category Club' })).toBeNull();
  });

  it('preserves a historical proposal category and requires an explicit correction when creating its club', async () => {
    const historical = await ClubProposal.create({
      referenceId: 'PROP-LEGACY1',
      proposer: {
        fullName: student.name,
        studentId: student.username,
        department: student.department,
        year: student.year,
        phone: '0911000000',
        email: student.email,
        user: student._id,
      },
      proposedClub: {
        name: 'Historical Leadership Club',
        category: 'Leadership',
        campus: 'Main Campus',
        shortDescription: 'Legacy category proposal.',
        rationale: 'Legacy rationale.',
        objectives: 'Legacy objectives.',
        activities: 'Legacy activities.',
        benefits: 'Legacy benefits.',
        estimatedFoundingMembers: 5,
      },
      foundingTeam: { proposedLeader: student.name },
      status: 'Pending Review',
    });

    const invalidNewProposal = await request(app)
      .post('/api/club-proposals')
      .set('Authorization', `Bearer ${studentToken}`)
      .send(proposalPayload('Another Unsupported Club', 'Entrepreneurship'));
    expect(invalidNewProposal.status).toBe(400);

    let unchanged = await ClubProposal.findById(historical._id);
    expect(unchanged.proposedClub.category).toBe('Leadership');
    expect(unchanged.status).toBe('Pending Review');

    const approved = await request(app)
      .patch(`/api/club-proposals/${historical._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Approved' });
    expect(approved.status).toBe(200);

    const withoutCorrection = await request(app)
      .post(`/api/club-proposals/${historical._id}/create-club`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(withoutCorrection.status).toBe(400);

    const created = await request(app)
      .post(`/api/club-proposals/${historical._id}/create-club`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'Academic' });
    expect(created.status).toBe(201);
    expect(created.body.club.category).toBe('Academic');

    unchanged = await ClubProposal.findById(historical._id);
    expect(unchanged.proposedClub.category).toBe('Leadership');
    expect(unchanged.status).toBe('Approved');
    expect(unchanged.isClubCreated).toBe(true);
  });
});
