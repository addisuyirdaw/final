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
const ClubAnnouncement = require('../models/ClubAnnouncement');

let mongod;
let studentUser;
let clubAPresident;
let clubBPresident;
let clubA;
let clubB;
let clubC;

let studentToken;
let clubAToken;
let clubBToken;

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

  clubAPresident = await User.create({
    name: 'Club A President',
    username: 'dbu51000001',
    email: 'presA@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'Software Engineering',
    year: '4th Year',
    isActive: true,
  });

  clubBPresident = await User.create({
    name: 'Club B President',
    username: 'dbu51000002',
    email: 'presB@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'Law',
    year: '4th Year',
    isActive: true,
  });

  studentUser = await User.create({
    name: 'Abebe Bekele',
    username: 'dbu52000099',
    email: 'abebe@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'Computer Science',
    year: '1st Year',
    isActive: true,
  });

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  clubA = await Club.create({
    name: 'DBU Robotics Club',
    category: 'Technology',
    campus: 'Main Campus',
    description: 'Robotics engineering club',
    founded: '2024',
    status: 'active',
    requireApproval: true,
    leadership: { president: clubAPresident._id },
    members: [
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: studentUser.department,
        year: studentUser.year,
        email: studentUser.email,
        status: 'approved',
        role: 'member',
        approvedAt: new Date(),
      },
      {
        user: clubBPresident._id,
        studentId: clubBPresident.username,
        fullName: clubBPresident.name,
        department: clubBPresident.department,
        year: clubBPresident.year,
        email: clubBPresident.email,
        status: 'approved',
        role: 'member',
        approvedAt: new Date(),
      },
    ],
    events: [
      {
        title: 'Arduino Sprint',
        description: 'Hands-on microcontroller workshop',
        date: futureDate,
        location: 'Lab 2',
        status: 'approved',
      },
    ],
  });

  clubB = await Club.create({
    name: 'DBU Law Forum',
    category: 'Academic',
    campus: 'Main Campus',
    description: 'Moot court & legal dialogue',
    founded: '2024',
    status: 'active',
    requireApproval: true,
    leadership: { president: clubBPresident._id },
    members: [
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: studentUser.department,
        year: studentUser.year,
        email: studentUser.email,
        status: 'pending',
        role: 'member',
      },
    ],
    events: [
      {
        title: 'Moot Prep Session',
        description: 'Private prep for members',
        date: futureDate,
        location: 'Hall A',
        status: 'approved',
      },
    ],
  });

  clubC = await Club.create({
    name: 'DBU Debate Society',
    category: 'Academic',
    campus: 'Mehal Meda',
    description: 'Parliamentary debate training',
    founded: '2025',
    status: 'active',
    requireApproval: true,
    leadership: { president: clubAPresident._id },
    members: [],
  });

  await ClubAnnouncement.create([
    {
      clubId: clubA._id,
      title: 'Welcome New Robotics Members',
      content: 'Lab orientation this Friday at 4 PM.',
      author: clubAPresident._id,
      audienceType: 'ALL_MEMBERS',
    },
    {
      clubId: clubA._id,
      title: 'Officer Budget Sync',
      content: 'Internal leadership budget notes',
      author: clubAPresident._id,
      audienceType: 'LEADERSHIP',
    },
    {
      clubId: clubB._id,
      title: 'Law Forum Schedule Update',
      content: 'Only approved members should read this in My Clubs.',
      author: clubBPresident._id,
      audienceType: 'ALL_MEMBERS',
    },
  ]);

  studentToken = signToken(studentUser);
  clubAToken = signToken(clubAPresident);
  clubBToken = signToken(clubBPresident);
});

describe('Student Experience Part B Backend Contracts', () => {
  it('requires authentication for GET /api/clubs/my-memberships', async () => {
    const res = await request(app).get('/api/clubs/my-memberships');
    expect(res.statusCode).toBe(401);
  });

  it('returns scoped memberships, summary, ALL_MEMBERS announcements, upcoming events for approved clubs, and zero PII/escalation', async () => {
    const res = await request(app)
      .get('/api/clubs/my-memberships')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary).toEqual({
      total: 2,
      approved: 1,
      pending: 1,
      rejected: 0,
      withdrawn: 0,
    });

    const roboticsEntry = res.body.memberships.find(
      (item) => item.club.name === 'DBU Robotics Club'
    );
    expect(roboticsEntry).toBeDefined();
    expect(roboticsEntry.membership.status).toBe('approved');
    expect(roboticsEntry.isOfficer).toBe(false);
    expect(roboticsEntry.canManage).toBe(false);
    expect(roboticsEntry.club.members).toBeUndefined();
    expect(roboticsEntry.club.memberCount).toBe(2);
    expect(roboticsEntry.club.recentAnnouncements).toHaveLength(1);
    expect(roboticsEntry.club.recentAnnouncements[0].title).toBe(
      'Welcome New Robotics Members'
    );
    expect(roboticsEntry.club.upcomingEvents).toHaveLength(1);
    expect(roboticsEntry.club.upcomingEvents[0].title).toBe('Arduino Sprint');

    const lawEntry = res.body.memberships.find(
      (item) => item.club.name === 'DBU Law Forum'
    );
    expect(lawEntry).toBeDefined();
    expect(lawEntry.membership.status).toBe('pending');
    expect(lawEntry.club.recentAnnouncements).toEqual([]);
    expect(lawEntry.club.upcomingEvents).toEqual([]);
  });

  it('keeps club leader permissions scoped even when a leader is an approved member of another club', async () => {
    const res = await request(app)
      .get('/api/clubs/my-memberships')
      .set('Authorization', `Bearer ${clubBToken}`);

    expect(res.statusCode).toBe(200);
    const inClubA = res.body.memberships.find(
      (item) => item.club.name === 'DBU Robotics Club'
    );
    expect(inClubA).toBeDefined();
    expect(inClubA.membership.status).toBe('approved');
    expect(inClubA.isOfficer).toBe(false);
    expect(inClubA.canManage).toBe(false);
  });

  it('allows withdrawing a pending application, prevents withdrawing approved memberships, and allows clean re-application', async () => {
    // Cannot withdraw approved membership
    const failRes = await request(app)
      .post(`/api/clubs/${clubA._id}/withdraw`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(failRes.statusCode).toBe(400);

    // Withdraw pending Club B application
    const withdrawRes = await request(app)
      .post(`/api/clubs/${clubB._id}/withdraw`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(withdrawRes.statusCode).toBe(200);
    expect(withdrawRes.body.status).toBe('withdrawn');

    // Second withdraw returns 400
    const repeatRes = await request(app)
      .post(`/api/clubs/${clubB._id}/withdraw`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(repeatRes.statusCode).toBe(400);

    // Re-apply cleanly updates existing subdoc instead of duplicating
    const reapplyRes = await request(app)
      .post(`/api/clubs/${clubB._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        department: 'Computer Science',
        year: '1st Year',
        contact: '0911223344',
        background: 'Interested in constitutional law',
      });
    expect(reapplyRes.statusCode).toBe(200);

    const updatedClubB = await Club.findById(clubB._id);
    const studentEntries = updatedClubB.members.filter(
      (m) => m.user && m.user.toString() === studentUser._id.toString()
    );
    expect(studentEntries).toHaveLength(1);
    expect(studentEntries[0].status).toBe('pending');
    expect(studentEntries[0].withdrawnAt).toBeUndefined();
  });

  it('persists optional rejectionReason and allows clean re-application after rejection', async () => {
    const joinRes = await request(app)
      .post(`/api/clubs/${clubC._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        department: 'Computer Science',
        year: '1st Year',
        contact: '0911000000',
        background: 'Short intro',
      });
    expect(joinRes.statusCode).toBe(200);

    const createdClubC = await Club.findById(clubC._id);
    const memberId = createdClubC.members[0]._id;

    const rejectRes = await request(app)
      .patch(`/api/clubs/${clubC._id}/members/${memberId}/reject`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ reason: 'Please add debate experience details before re-applying.' });
    expect(rejectRes.statusCode).toBe(200);

    const myRes = await request(app)
      .get('/api/clubs/my-memberships')
      .set('Authorization', `Bearer ${studentToken}`);
    const entry = myRes.body.memberships.find(
      (i) => i.club.name === 'DBU Debate Society'
    );
    expect(entry.membership.status).toBe('rejected');
    expect(entry.membership.rejectionReason).toBe(
      'Please add debate experience details before re-applying.'
    );

    const reapplyRes = await request(app)
      .post(`/api/clubs/${clubC._id}/join`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        department: 'Computer Science',
        year: '1st Year',
        contact: '0911000000',
        background: 'High school debate finalist',
      });
    expect(reapplyRes.statusCode).toBe(200);

    const afterReapplyClubC = await Club.findById(clubC._id);
    expect(afterReapplyClubC.members).toHaveLength(1);
    expect(afterReapplyClubC.members[0].status).toBe('pending');
    expect(afterReapplyClubC.members[0].rejectionReason).toBeUndefined();
  });
});
