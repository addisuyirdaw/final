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
const ClubProposal = require('../models/ClubProposal');
const ActivityReport = require('../models/ActivityReport');

let mongod;
let superAdmin;
let mehalAdmin;
let mainLeader;
let studentUser;
let legacyStudent;

let mehalClub;
let mainClub;
let asratClub;

let mehalProposal;
let mainProposal;

let mehalReport;
let mainReport;

let superAdminToken;
let mehalAdminToken;

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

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

  const pw = await bcrypt.hash('TestPass123!', 10);

  superAdmin = await User.create({
    name: 'System Admin',
    username: 'dbu10101030',
    email: 'sysadmin@dbu.edu.et',
    password: pw,
    role: 'system_admin',
    isAdmin: true,
    department: 'Administration',
    year: '4th Year',
    studentId: 'dbu10101030',
  });

  mehalAdmin = await User.create({
    name: 'Mehal Meda Admin',
    username: 'dbu20202010',
    email: 'mehaladmin@dbu.edu.et',
    password: pw,
    role: 'campus_admin',
    managedCampus: 'Mehal Meda Campus',
    isAdmin: false,
    department: 'Management',
    year: '4th Year',
    studentId: 'dbu20202010',
  });

  mainLeader = await User.create({
    name: 'Main Leader',
    username: 'dbu30303010',
    email: 'mainleader@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'Computer Science',
    year: '3rd Year',
    studentId: 'dbu30303010',
  });

  studentUser = await User.create({
    name: 'Mehal Student',
    username: 'dbu40404010',
    email: 'mehalstudent@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'Agriculture',
    year: '2nd Year',
    studentId: 'dbu40404010',
  });

  // Insert a raw legacy user document missing optional/newer fields (e.g. department)
  const rawInsert = await mongoose.connection.db.collection('users').insertOne({
    name: 'Legacy Student',
    username: 'dbulegacy01',
    email: 'legacy01@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    isActive: true,
    isRestricted: false,
    studentId: 'dbulegacy01',
  });
  legacyStudent = await User.findById(rawInsert.insertedId);

  mehalClub = await Club.create({
    name: 'Mehal Meda Agro Club',
    description: 'Agricultural innovation club at Mehal Meda',
    category: 'Academic',
    campus: 'Mehal Meda',
    founded: '2025',
    status: 'active',
    members: [
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: 'Agriculture',
        year: '2nd Year',
        email: studentUser.email,
        role: 'member',
        status: 'approved',
      },
    ],
  });

  mainClub = await Club.create({
    name: 'Main Campus Tech Club',
    description: 'Software engineering and robotics club',
    category: 'Technology',
    campus: 'Main Campus',
    founded: '2024',
    status: 'active',
    leadership: { president: mainLeader._id },
  });

  asratClub = await Club.create({
    name: 'Health Science Volunteers',
    description: 'Community health outreach',
    category: 'Service',
    campus: 'Asrat Woldeyes Health Science Campus',
    founded: '2025',
    status: 'active',
  });

  mehalProposal = await ClubProposal.create({
    referenceId: 'PROP-MM0001',
    proposer: {
      fullName: 'Mehal Student',
      studentId: 'dbu40404010',
      department: 'Agriculture',
      year: '2nd Year',
      phone: '0911000001',
      email: 'mehalstudent@dbu.edu.et',
      user: studentUser._id,
    },
    proposedClub: {
      name: 'Mehal Meda Green Earth Club',
      category: 'Service',
      campus: 'Mehal Meda Campus',
      shortDescription: 'Environmental conservation at Mehal Meda Campus',
      rationale: 'Promote sustainability on campus',
      objectives: 'Plant trees and organize cleanups',
      activities: 'Monthly planting drives',
      benefits: 'Cleaner campus ecosystem',
      estimatedFoundingMembers: 15,
    },
    foundingTeam: {
      proposedLeader: 'Mehal Student',
    },
    status: 'Pending Review',
  });

  mainProposal = await ClubProposal.create({
    referenceId: 'PROP-MC0001',
    proposer: {
      fullName: 'Main Leader',
      studentId: 'dbu30303010',
      department: 'Computer Science',
      year: '3rd Year',
      phone: '0911000002',
      email: 'mainleader@dbu.edu.et',
      user: mainLeader._id,
    },
    proposedClub: {
      name: 'Main Campus Debate Union',
      category: 'Academic',
      campus: 'Main Campus',
      shortDescription: 'Parliamentary debate society',
      rationale: 'Improve public speaking skills',
      objectives: 'Weekly debate tournaments',
      activities: 'Inter-department debates',
      benefits: 'Stronger critical thinking',
      estimatedFoundingMembers: 20,
    },
    foundingTeam: {
      proposedLeader: 'Main Leader',
    },
    status: 'Pending Review',
  });

  mehalReport = await ActivityReport.create({
    club: mehalClub._id,
    title: 'Mehal Meda Soil Seminar',
    description: 'Summary of agricultural soil workshop',
    date: new Date('2026-11-10'),
    submittedBy: studentUser._id,
    status: 'PENDING_REVIEW',
  });

  mainReport = await ActivityReport.create({
    club: mainClub._id,
    title: 'Main Campus Hackathon',
    description: 'Annual coding event outcomes',
    date: new Date('2026-11-12'),
    submittedBy: mainLeader._id,
    status: 'PENDING_REVIEW',
  });

  superAdminToken = signToken(superAdmin);
  mehalAdminToken = signToken(mehalAdmin);
});

describe('Campus-Scoped Admin (campus_admin) RBAC & Multi-Campus Isolation', () => {
  test('campus_admin for Mehal Meda Campus can create, update, and assign leader for Mehal Meda clubs', async () => {
    const createRes = await request(app)
      .post('/api/clubs')
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({
        name: 'Mehal Meda Innovation Society',
        description: 'Student entrepreneurship and innovation in Mehal Meda',
        category: 'Academic',
        campus: 'Mehal Meda Campus',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.club.campus).toBe('Mehal Meda Campus');

    const updateRes = await request(app)
      .put(`/api/clubs/${mehalClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({
        description: 'Updated Mehal Meda agricultural club description',
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.club.description).toBe('Updated Mehal Meda agricultural club description');

    const assignRes = await request(app)
      .patch(`/api/clubs/${mehalClub._id}/assign-leader`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ userId: studentUser._id.toString() });

    expect(assignRes.status).toBe(200);
    expect(String(assignRes.body.club.leadership.president._id)).toBe(String(studentUser._id));
  });

  test('campus_admin for Mehal Meda Campus gets scoped proposals and reports and can approve them', async () => {
    const listProposalsRes = await request(app)
      .get('/api/club-proposals')
      .set('Authorization', `Bearer ${mehalAdminToken}`);

    expect(listProposalsRes.status).toBe(200);
    expect(listProposalsRes.body.proposals).toHaveLength(1);
    expect(listProposalsRes.body.proposals[0].referenceId).toBe('PROP-MM0001');

    const approveProposalRes = await request(app)
      .patch(`/api/club-proposals/${mehalProposal._id}/status`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ status: 'Approved', note: 'Approved for Mehal Meda Campus' });

    expect(approveProposalRes.status).toBe(200);
    expect(approveProposalRes.body.proposal.status).toBe('Approved');

    const establishRes = await request(app)
      .post(`/api/club-proposals/${mehalProposal._id}/create-club`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({});

    expect(establishRes.status).toBe(201);
    expect(establishRes.body.club.campus).toBe('Mehal Meda Campus');

    const pendingReportsRes = await request(app)
      .get('/api/reports/pending')
      .set('Authorization', `Bearer ${mehalAdminToken}`);

    expect(pendingReportsRes.status).toBe(200);
    expect(pendingReportsRes.body.reports).toHaveLength(1);
    expect(pendingReportsRes.body.reports[0].title).toBe('Mehal Meda Soil Seminar');

    const approveReportRes = await request(app)
      .put(`/api/reports/${mehalReport._id}/approve`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ feedback: 'Well documented seminar' });

    expect(approveReportRes.status).toBe(200);
    expect(approveReportRes.body.report.status).toBe('PUBLISHED');
  });

  test('campus_admin for Mehal Meda Campus receives 403 when trying to manage Main Campus or Health Science Campus resources', async () => {
    const createMainClubRes = await request(app)
      .post('/api/clubs')
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({
        name: 'Unauthorized Main Club',
        description: 'Should be blocked across campuses',
        category: 'Academic',
        campus: 'Main Campus',
      });
    expect(createMainClubRes.status).toBe(403);

    const updateMainClubRes = await request(app)
      .put(`/api/clubs/${mainClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ description: 'Tampered description' });
    expect(updateMainClubRes.status).toBe(403);

    const assignMainLeaderRes = await request(app)
      .patch(`/api/clubs/${mainClub._id}/assign-leader`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ userId: studentUser._id.toString() });
    expect(assignMainLeaderRes.status).toBe(403);

    const deleteAsratClubRes = await request(app)
      .delete(`/api/clubs/${asratClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(deleteAsratClubRes.status).toBe(403);

    const reviewMainProposalRes = await request(app)
      .patch(`/api/club-proposals/${mainProposal._id}/status`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ status: 'Approved' });
    expect(reviewMainProposalRes.status).toBe(403);

    const approveMainReportRes = await request(app)
      .put(`/api/reports/${mainReport._id}/approve`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ feedback: 'Unauthorized' });
    expect(approveMainReportRes.status).toBe(403);

    const assignCampusAdminSelfRes = await request(app)
      .patch(`/api/users/${studentUser._id}/campus-admin`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ assign: true, managedCampus: 'Main Campus' });
    expect(assignCampusAdminSelfRes.status).toBe(403);
  });

  test('Super Admin retains full access across all 3 campuses and can assign/revoke campus_admin on legacy user records', async () => {
    const [updateMain, updateAsrat, updateMehal] = await Promise.all([
      request(app)
        .put(`/api/clubs/${mainClub._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ description: 'Super Admin updated Main' }),
      request(app)
        .put(`/api/clubs/${asratClub._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ description: 'Super Admin updated Asrat' }),
      request(app)
        .put(`/api/clubs/${mehalClub._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ description: 'Super Admin updated Mehal' }),
    ]);

    expect(updateMain.status).toBe(200);
    expect(updateAsrat.status).toBe(200);
    expect(updateMehal.status).toBe(200);

    const allProposalsRes = await request(app)
      .get('/api/club-proposals')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(allProposalsRes.status).toBe(200);
    expect(allProposalsRes.body.proposals).toHaveLength(2);

    const allReportsRes = await request(app)
      .get('/api/reports/pending')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(allReportsRes.status).toBe(200);
    expect(allReportsRes.body.reports).toHaveLength(2);

    // Assign campus_admin to legacy user missing department field without 500 ValidationError
    const assignRes = await request(app)
      .patch(`/api/users/${legacyStudent._id}/campus-admin`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        assign: true,
        managedCampus: 'Asrat Woldeyes Health Science Campus',
      });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.user.role).toBe('campus_admin');
    expect(assignRes.body.user.managedCampus).toBe('Asrat Woldeyes Health Science Campus');
    expect(assignRes.body.user.isAdmin).toBe(false);

    // Revoke campus_admin
    const revokeRes = await request(app)
      .patch(`/api/users/${legacyStudent._id}/campus-admin`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ assign: false });

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.user.role).toBe('student');
    expect(revokeRes.body.user.managedCampus).toBeNull();
  });
});
