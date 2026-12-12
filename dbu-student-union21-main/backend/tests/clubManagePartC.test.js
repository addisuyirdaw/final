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
let studentUser;
let clubAPresident;
let clubBPresident;
let clubAdmin;
let clubA;
let clubB;

let studentToken;
let clubAToken;
let clubBToken;
let adminToken;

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

  clubAdmin = await User.create({
    name: 'Clubs Admin',
    username: 'dbu10101040',
    email: 'clubsadmin@dbu.edu.et',
    password: pw,
    role: 'admin',
    isAdmin: true,
    department: 'Student Affairs',
    year: '4th Year',
    isActive: true,
  });

  clubAPresident = await User.create({
    name: 'Club A President',
    username: 'dbu61000001',
    email: 'presa61@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'Computer Science',
    year: '4th Year',
    isActive: true,
  });

  clubBPresident = await User.create({
    name: 'Club B President',
    username: 'dbu61000002',
    email: 'presb61@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'Law',
    year: '4th Year',
    isActive: true,
  });

  studentUser = await User.create({
    name: 'Selam Tadesse',
    username: 'dbu62000003',
    email: 'selam@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'Mechanical Engineering',
    year: '2nd Year',
    isActive: true,
  });

  clubA = await Club.create({
    name: 'DBU Innovation Club',
    category: 'Technology',
    campus: 'Main Campus',
    description: 'Student innovation lab',
    founded: '2024',
    status: 'active',
    requireApproval: true,
    leadership: { president: clubAPresident._id },
    members: [
      {
        user: clubAPresident._id,
        studentId: clubAPresident.username,
        fullName: clubAPresident.name,
        department: clubAPresident.department,
        year: clubAPresident.year,
        email: clubAPresident.email,
        status: 'approved',
        role: 'president',
      },
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: studentUser.department,
        year: studentUser.year,
        email: studentUser.email,
        status: 'approved',
        role: 'member',
      },
    ],
  });

  clubB = await Club.create({
    name: 'DBU Debate Guild',
    category: 'Academic',
    campus: 'Main Campus',
    description: 'Debate guild',
    founded: '2024',
    status: 'active',
    requireApproval: true,
    leadership: { president: clubBPresident._id },
    members: [
      {
        user: clubBPresident._id,
        studentId: clubBPresident.username,
        fullName: clubBPresident.name,
        department: clubBPresident.department,
        year: clubBPresident.year,
        email: clubBPresident.email,
        status: 'approved',
        role: 'president',
      },
    ],
  });

  studentToken = signToken(studentUser);
  clubAToken = signToken(clubAPresident);
  clubBToken = signToken(clubBPresident);
  adminToken = signToken(clubAdmin);
});

describe('Part C Full-Screen Club Management Backend Contracts', () => {
  it('saves, edits, and returns English and official Amharic club names independently', async () => {
    const englishName = clubA.name;
    const officialAmharicName = 'የዲቢዩ ፈጠራ ክለብ';

    const saveResponse = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ name: englishName, nameAm: officialAmharicName });

    expect(saveResponse.statusCode).toBe(200);
    expect(saveResponse.body.club.name).toBe(englishName);
    expect(saveResponse.body.club.nameAm).toBe(officialAmharicName);

    const updatedAmharicName = 'የዲቢዩ የፈጠራ ክለብ';
    const editResponse = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ nameAm: updatedAmharicName });

    expect(editResponse.statusCode).toBe(200);
    expect(editResponse.body.club.name).toBe(englishName);
    expect(editResponse.body.club.nameAm).toBe(updatedAmharicName);

    const retrieveResponse = await request(app).get(`/api/clubs/${clubA._id}`);
    expect(retrieveResponse.statusCode).toBe(200);
    expect(retrieveResponse.body.club.name).toBe(englishName);
    expect(retrieveResponse.body.club.nameAm).toBe(updatedAmharicName);
  });

  it('rejects a non-Amharic value in the official Amharic name field', async () => {
    const response = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ nameAm: 'Innovation Club' });

    expect(response.statusCode).toBe(400);
    expect((await Club.findById(clubA._id)).nameAm).toBe('');
  });

  it('enforces per-club authorization on PUT /api/clubs/:id while allowing club leaders and Clubs Admin to update settings & campus', async () => {
    // Ordinary student denied (403)
    const studentRes = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ campus: 'Mehal Meda' });
    expect(studentRes.statusCode).toBe(403);

    // Other club leader denied (403)
    const crossClubRes = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubBToken}`)
      .send({ campus: 'Mehal Meda', description: 'Hijacked' });
    expect(crossClubRes.statusCode).toBe(403);

    // Own club leader allowed (200)
    const ownLeaderRes = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({
        campus: 'Mehal Meda',
        meetingSchedule: 'Fridays 3:00 PM',
        description: 'Updated innovation hub description',
      });
    expect(ownLeaderRes.statusCode).toBe(200);
    expect(ownLeaderRes.body.club.campus).toBe('Mehal Meda');
    expect(ownLeaderRes.body.club.meetingSchedule).toBe('Fridays 3:00 PM');

    // Global Clubs Admin allowed (200)
    const adminRes = await request(app)
      .put(`/api/clubs/${clubB._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ campus: 'Asrat Woldeyes Tena Campus' });
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.club.campus).toBe('Asrat Woldeyes Tena Campus');
  });

  it('enforces per-club authorization on PATCH /api/clubs/:id/leadership-roles for vicePresident, secretary, and treasurer', async () => {
    // Cross-club leader blocked (403)
    const crossRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/leadership-roles`)
      .set('Authorization', `Bearer ${clubBToken}`)
      .send({ roleKey: 'secretary', userId: studentUser._id });
    expect(crossRes.statusCode).toBe(403);

    // Invalid roleKey blocked (400)
    const invalidRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/leadership-roles`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ roleKey: 'president', userId: studentUser._id });
    expect(invalidRes.statusCode).toBe(400);

    // Own leader assigns Tsehafi (Secretary) from approved member
    const assignRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/leadership-roles`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ roleKey: 'secretary', userId: studentUser._id });
    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.leadership.secretary._id.toString()).toBe(
      studentUser._id.toString()
    );

    // Own leader clears Secretary cleanly
    const clearRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/leadership-roles`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ roleKey: 'secretary', userId: null });
    expect(clearRes.statusCode).toBe(200);
    expect(clearRes.body.leadership.secretary).toBeNull();
  });

  it('safely assigns legacy students as representative even when User has legacy fields or club.members contains guest (user: null) entries', async () => {
    const legacyUserId = new mongoose.Types.ObjectId();
    // Insert a legacy User document directly via Mongo collection bypassing Mongoose validation
    await User.collection.insertOne({
      _id: legacyUserId,
      name: 'Muluken Legacy Representative Name Exceeding Normal Limits If Long',
      username: 'muluken_legacy',
      email: 'muluken+club@dbu.edu.et',
      role: 'student',
      isActive: true,
    });

    // Inject a guest application entry (user: null) into clubA.members before reassigning
    await Club.collection.updateOne(
      { _id: clubA._id },
      {
        $push: {
          members: {
            _id: new mongoose.Types.ObjectId(),
            user: null,
            fullName: 'Guest Applicant',
            department: 'CS',
            year: '1st Year',
            status: 'pending',
            role: 'member',
          },
        },
      }
    );

    const assignLegacyRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/assign-leader`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: legacyUserId.toString() });

    expect(assignLegacyRes.statusCode).toBe(200);
    expect(assignLegacyRes.body.success).toBe(true);
    expect(assignLegacyRes.body.club.leadership.president._id.toString()).toBe(
      legacyUserId.toString()
    );

    const promoted = await User.findById(legacyUserId).lean();
    expect(promoted.role).toBe('club_leader');
    expect(promoted.clubId.toString()).toBe(clubA._id.toString());

    const invalidIdRes = await request(app)
      .patch(`/api/clubs/${clubA._id}/assign-leader`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: 'not-a-valid-objectid' });
    expect(invalidIdRes.statusCode).toBe(400);
  });

  it('enforces per-club authorization on club event creation, edits, submission, and check-in controls', async () => {
    // Cross-club leader blocked from creating event on Club A
    const crossCreate = await request(app)
      .post(`/api/clubs/${clubA._id}/events`)
      .set('Authorization', `Bearer ${clubBToken}`)
      .send({ title: 'Unauthorized Event', date: '2026-12-20' });
    expect(crossCreate.statusCode).toBe(403);

    // Own leader creates event on Club A
    const ownCreate = await request(app)
      .post(`/api/clubs/${clubA._id}/events`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ title: 'Robotics Showcase', date: '2026-12-20', location: 'Main Hall' });
    expect(ownCreate.statusCode).toBe(201);
    const createdEventId = ownCreate.body.club.events[0]._id;

    // Cross-club leader blocked from editing or submitting Club A event
    const crossEdit = await request(app)
      .patch(`/api/clubs/${clubA._id}/events/${createdEventId}`)
      .set('Authorization', `Bearer ${clubBToken}`)
      .send({ title: 'Tampered' });
    expect(crossEdit.statusCode).toBe(403);

    const crossSubmit = await request(app)
      .patch(`/api/clubs/${clubA._id}/events/${createdEventId}/submit`)
      .set('Authorization', `Bearer ${clubBToken}`);
    expect(crossSubmit.statusCode).toBe(403);

    // Own leader submits and Clubs Admin approves, then cross-club leader cannot start check-in
    const ownSubmit = await request(app)
      .patch(`/api/clubs/${clubA._id}/events/${createdEventId}/submit`)
      .set('Authorization', `Bearer ${clubAToken}`);
    expect(ownSubmit.statusCode).toBe(200);

    const adminApprove = await request(app)
      .patch(`/api/clubs/${clubA._id}/events/${createdEventId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    expect(adminApprove.statusCode).toBe(200);

    const crossCheckin = await request(app)
      .post(`/api/clubs/${clubA._id}/events/${createdEventId}/checkin/start`)
      .set('Authorization', `Bearer ${clubBToken}`);
    expect(crossCheckin.statusCode).toBe(403);

    const ownCheckin = await request(app)
      .post(`/api/clubs/${clubA._id}/events/${createdEventId}/checkin/start`)
      .set('Authorization', `Bearer ${clubAToken}`);
    expect(ownCheckin.statusCode).toBe(200);
    expect(ownCheckin.body.code).toBeTruthy();
  });
});
