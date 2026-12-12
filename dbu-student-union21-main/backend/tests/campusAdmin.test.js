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
let asratAdmin;
let mainCampusAdmin;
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
let asratAdminToken;
let mainCampusAdminToken;

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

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

  asratAdmin = await User.create({
    name: 'Asrat Health Science Admin',
    username: 'dbu20202011',
    email: 'asratadmin@dbu.edu.et',
    password: pw,
    role: 'campus_admin',
    managedCampus: 'Asrat Woldeyes Health Science Campus',
    isAdmin: false,
    department: 'Administration',
    year: '4th Year',
    studentId: 'dbu20202011',
  });

  mainCampusAdmin = await User.create({
    name: 'Main Campus Admin',
    username: 'dbu20202012',
    email: 'mainadmin@dbu.edu.et',
    password: pw,
    role: 'campus_admin',
    managedCampus: 'Main Campus',
    isAdmin: false,
    department: 'Administration',
    year: '4th Year',
    studentId: 'dbu20202012',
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
  asratAdminToken = signToken(asratAdmin);
  mainCampusAdminToken = signToken(mainCampusAdmin);
});

describe('Campus-Scoped Admin (campus_admin) RBAC & Multi-Campus Isolation', () => {
  test('campus_admin certificate management is limited to the managed campus', async () => {
    const sameCampusCertificatesRes = await request(app)
      .get(`/api/certificates/club/${mehalClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(sameCampusCertificatesRes.status).toBe(200);

    const otherCampusCertificatesRes = await request(app)
      .get(`/api/certificates/club/${mainClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(otherCampusCertificatesRes.status).toBe(403);
  });

  test('Mehal and Asrat campus permissions cannot manage clubs at another campus', async () => {
    const mehalToMainRes = await request(app)
      .put(`/api/clubs/${mainClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ description: 'Should not update Main Campus' });
    expect(mehalToMainRes.status).toBe(403);

    const asratToMehalRes = await request(app)
      .put(`/api/clubs/${mehalClub._id}`)
      .set('Authorization', `Bearer ${asratAdminToken}`)
      .send({ description: 'Should not update Mehal Meda' });
    expect(asratToMehalRes.status).toBe(403);
  });

  test('Campus Admin cannot read, review, or convert another campus proposal', async () => {
    const detailRes = await request(app)
      .get(`/api/club-proposals/${mainProposal._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(detailRes.status).toBe(403);

    const statusRes = await request(app)
      .patch(`/api/club-proposals/${mainProposal._id}/status`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ status: 'Approved' });
    expect(statusRes.status).toBe(403);

    const convertRes = await request(app)
      .post(`/api/club-proposals/${mainProposal._id}/create-club`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({});
    expect(convertRes.status).toBe(403);

    const unchangedProposal = await ClubProposal.findById(mainProposal._id);
    expect(unchangedProposal.status).toBe('Pending Review');
  });

  test('Campus Admin role stays campus-scoped even when legacy isAdmin is true', async () => {
    await User.findByIdAndUpdate(mehalAdmin._id, { $set: { isAdmin: true } });

    const listRes = await request(app)
      .get('/api/club-proposals')
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.proposals.map((proposal) => proposal.referenceId)).toEqual(['PROP-MM0001']);
    expect(listRes.body.counts.all).toBe(1);

    const detailRes = await request(app)
      .get(`/api/club-proposals/${mainProposal._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(detailRes.status).toBe(403);

    const statusRes = await request(app)
      .patch(`/api/club-proposals/${mainProposal._id}/status`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ status: 'Approved' });
    expect(statusRes.status).toBe(403);

    const userListRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(userListRes.status).toBe(403);

    const assignmentRes = await request(app)
      .patch(`/api/users/${studentUser._id}/campus-admin`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ assign: true, managedCampus: 'Main Campus' });
    expect(assignmentRes.status).toBe(403);
  });

  test('Campus Admin with an invalid assignment is denied instead of treated as global', async () => {
    await User.findByIdAndUpdate(mehalAdmin._id, {
      $set: { managedCampus: 'Unrecognized Historical Campus' },
    });

    const proposalsRes = await request(app)
      .get('/api/club-proposals')
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(proposalsRes.status).toBe(403);

    const statsRes = await request(app)
      .get('/api/clubs/stats/overview')
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(statsRes.status).toBe(403);
  });

  test('only Super Admin can delete Campus Admin accounts', async () => {
    const coordinator = await User.create({
      name: 'Club Coordinator',
      username: 'dbu20202013',
      email: 'coordinator@dbu.edu.et',
      password: 'TestPass123!',
      role: 'clubs_coordinator',
      isAdmin: false,
    });
    const coordinatorToken = signToken(coordinator);

    const campusAdminDeleteRes = await request(app)
      .delete(`/api/users/${asratAdmin._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(campusAdminDeleteRes.status).toBe(403);

    await User.findByIdAndUpdate(mehalAdmin._id, { $set: { isAdmin: true } });
    const flaggedCampusAdminDeleteRes = await request(app)
      .delete(`/api/users/${asratAdmin._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(flaggedCampusAdminDeleteRes.status).toBe(403);

    const coordinatorDeleteRes = await request(app)
      .delete(`/api/users/${asratAdmin._id}`)
      .set('Authorization', `Bearer ${coordinatorToken}`);
    expect(coordinatorDeleteRes.status).toBe(403);
    expect(await User.findById(asratAdmin._id)).not.toBeNull();

    const superAdminDeleteRes = await request(app)
      .delete(`/api/users/${asratAdmin._id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superAdminDeleteRes.status).toBe(200);
    expect(await User.findById(asratAdmin._id)).toBeNull();
  });

  test('existing token uses the current database campus and role assignment', async () => {
    await User.findByIdAndUpdate(mehalAdmin._id, {
      $set: { managedCampus: 'Main Campus' },
    });

    const oldCampusRes = await request(app)
      .put(`/api/clubs/${mehalClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ description: 'Old campus assignment must no longer work' });
    expect(oldCampusRes.status).toBe(403);

    const currentCampusRes = await request(app)
      .put(`/api/clubs/${mainClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ description: 'Current database campus assignment applies' });
    expect(currentCampusRes.status).toBe(200);

    await User.findByIdAndUpdate(mehalAdmin._id, {
      $set: { role: 'student', managedCampus: null },
    });
    const revokedRoleRes = await request(app)
      .get('/api/clubs/stats/overview')
      .set('Authorization', `Bearer ${mehalAdminToken}`);
    expect(revokedRoleRes.status).toBe(403);
  });

  test('campus aliases and all canonical assignments resolve to the intended scope', async () => {
    await mongoose.connection.db.collection('clubs').insertOne({
      name: 'Legacy Main Alias Club',
      description: 'Legacy record using Main alias',
      category: 'Academic',
      campus: 'Main',
      founded: '2020',
      status: 'active',
      members: [],
      events: [],
    });

    const cases = [
      { userId: mainCampusAdmin._id, campus: 'Main Campus', expectedClubs: 2 },
      { userId: studentUser._id, campus: 'Mehal Meda Campus', expectedClubs: 1 },
      {
        userId: legacyStudent._id,
        campus: 'Asrat Woldeyes Health Science Campus',
        expectedClubs: 1,
      },
    ];

    for (const testCase of cases) {
      const assignmentRes = await request(app)
        .patch(`/api/users/${testCase.userId}/campus-admin`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ assign: true, managedCampus: testCase.campus });
      expect(assignmentRes.status).toBe(200);
      expect(assignmentRes.body.user.managedCampus).toBe(testCase.campus);

      const currentUser = await User.findById(testCase.userId);
      const statsRes = await request(app)
        .get('/api/clubs/stats/overview')
        .set('Authorization', `Bearer ${signToken(currentUser)}`);
      expect(statsRes.status).toBe(200);
      expect(statsRes.body.stats.totalClubs).toBe(testCase.expectedClubs);
    }
  });

  test('separate club-leadership permission remains distinct from Campus Admin scope', async () => {
    mainClub.leadership.president = mehalAdmin._id;
    await mainClub.save();

    const leaderActionRes = await request(app)
      .put(`/api/clubs/${mainClub._id}`)
      .set('Authorization', `Bearer ${mehalAdminToken}`)
      .send({ description: 'Allowed through assigned club leadership' });
    expect(leaderActionRes.status).toBe(200);
    expect(leaderActionRes.body.club.description).toBe('Allowed through assigned club leadership');
  });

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
