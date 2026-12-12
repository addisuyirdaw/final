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
    name: 'Clubs Coordinator',
    username: 'dbu10101040',
    email: 'coord@dbu.edu.et',
    password: pw,
    role: 'admin',
    isAdmin: true,
    department: 'Student Affairs',
    year: '4th Year',
    isActive: true,
  });

  clubAPresident = await User.create({
    name: 'Club A Leader',
    username: 'dbu41000001',
    email: 'leada@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'CS',
    year: '3rd Year',
    isActive: true,
  });

  clubBPresident = await User.create({
    name: 'Club B Leader',
    username: 'dbu41000002',
    email: 'leadb@dbu.edu.et',
    password: pw,
    role: 'president',
    isAdmin: false,
    department: 'Law',
    year: '3rd Year',
    isActive: true,
  });

  studentUser = await User.create({
    name: 'Member Student',
    username: 'dbu41000003',
    email: 'member1@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'SE',
    year: '2nd Year',
    isActive: true,
  });

  clubA = await Club.create({
    name: 'Campus Alpha Club',
    description: 'Alpha club',
    category: 'Technology',
    founded: '2023',
    status: 'active',
    leadership: { president: clubAPresident._id },
    members: [
      {
        user: clubAPresident._id,
        studentId: clubAPresident.username,
        fullName: clubAPresident.name,
        department: 'CS',
        year: '3rd Year',
        role: 'president',
        status: 'approved',
      },
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: 'SE',
        year: '2nd Year',
        email: 'member1@dbu.edu.et',
        role: 'member',
        status: 'approved',
      },
    ],
  });

  clubB = await Club.create({
    name: 'Mehal Meda Innovators',
    description: 'Mehal Meda chapter',
    category: 'Service',
    campus: 'Mehal Meda',
    founded: '2024',
    status: 'active',
    leadership: { president: clubBPresident._id },
    members: [
      {
        user: studentUser._id,
        studentId: studentUser.username,
        fullName: studentUser.name,
        department: 'SE',
        year: '2nd Year',
        role: 'member',
        status: 'approved',
      },
    ],
  });

  await User.findByIdAndUpdate(studentUser._id, {
    joinedClubs: [clubA._id, clubB._id],
  });

  adminToken = signToken(clubAdmin);
  clubAToken = signToken(clubAPresident);
  clubBToken = signToken(clubBPresident);
  studentToken = signToken(studentUser);
});

describe('Step 1 Critical Club Fixes & Part A API Guarantees', () => {
  it('1. DELETE /:id/members/:memberId removes membership from that club WITHOUT deleting User account or other clubs', async () => {
    const memberEntry = clubA.members.find(
      (m) => m.user.toString() === studentUser._id.toString()
    );

    const res = await request(app)
      .delete(`/api/clubs/${clubA._id}/members/${memberEntry._id}`)
      .set('Authorization', `Bearer ${clubAToken}`);

    expect(res.status).toBe(200);

    // Portal User account MUST still exist and retain Club B
    const refreshedUser = await User.findById(studentUser._id);
    expect(refreshedUser).not.toBeNull();
    expect(refreshedUser.isActive).toBe(true);
    expect(refreshedUser.joinedClubs.map((id) => id.toString())).toEqual([clubB._id.toString()]);

    // Club A no longer has studentUser; Club B still has studentUser
    const updatedClubA = await Club.findById(clubA._id);
    const updatedClubB = await Club.findById(clubB._id);
    expect(updatedClubA.members.some((m) => m.user.toString() === studentUser._id.toString())).toBe(false);
    expect(updatedClubB.members.some((m) => m.user.toString() === studentUser._id.toString())).toBe(true);
  });

  it('2. Announcements isolation blocks cross-club president access while allowing own club announcements', async () => {
    const leadershipAnn = await ClubAnnouncement.create({
      clubId: clubA._id,
      author: clubAPresident._id,
      title: 'Internal Officers Only',
      content: 'Private notes',
      audienceType: 'LEADERSHIP',
    });

    // Club B president (generic role: 'president') MUST be blocked from posting into Club A
    const crossPost = await request(app)
      .post(`/api/clubs/${clubA._id}/announcements`)
      .set('Authorization', `Bearer ${clubBToken}`)
      .send({ title: 'Spoofed', content: 'Unauthorized cross-club post' });
    expect(crossPost.status).toBe(403);

    // Club B president MUST be blocked from editing/deleting Club A announcements
    const crossDelete = await request(app)
      .delete(`/api/clubs/${clubA._id}/announcements/${leadershipAnn._id}`)
      .set('Authorization', `Bearer ${clubBToken}`);
    expect(crossDelete.status).toBe(403);

    // Club B president MUST NOT see Club A LEADERSHIP-only announcements
    const crossGet = await request(app)
      .get(`/api/clubs/${clubA._id}/announcements`)
      .set('Authorization', `Bearer ${clubBToken}`);
    expect(crossGet.status).toBe(200);
    expect(crossGet.body.announcements).toHaveLength(0);

    // Club A president retains full permissions on own club
    const ownPost = await request(app)
      .post(`/api/clubs/${clubA._id}/announcements`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ title: 'Club A Update', content: 'Legitimate update', audienceType: 'ALL_MEMBERS' });
    expect(ownPost.status).toBe(201);
  });

  it('3. Club.campus safely defaults to Main Campus and supports campus filtering', async () => {
    expect(clubA.campus).toBe('Main Campus');

    const mainList = await request(app).get('/api/clubs?campus=Main%20Campus');
    expect(mainList.status).toBe(200);
    expect(mainList.body.clubs.map((c) => c.name)).toContain('Campus Alpha Club');
    expect(mainList.body.clubs.map((c) => c.name)).not.toContain('Mehal Meda Innovators');

    const mehalList = await request(app).get('/api/clubs?campus=Mehal%20Meda');
    expect(mehalList.status).toBe(200);
    expect(mehalList.body.clubs.map((c) => c.name)).toEqual(['Mehal Meda Innovators']);
  });

  it('4. GET /api/clubs/:id redacts private member PII for public/ordinary students while keeping leader roster', async () => {
    const publicDetail = await request(app).get(`/api/clubs/${clubA._id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.club.campus).toBe('Main Campus');
    expect(publicDetail.body.club.memberCount).toBe(2);
    expect(publicDetail.body.club.members).toEqual([]);

    const studentDetail = await request(app)
      .get(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentDetail.status).toBe(200);
    expect(studentDetail.body.club.userMembershipStatus).toBe('approved');
    expect(studentDetail.body.club.members).toEqual([]);

    const leaderDetail = await request(app)
      .get(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`);
    expect(leaderDetail.status).toBe(200);
    expect(leaderDetail.body.club.members.length).toBe(2);
  });

  it('lets authorized club leaders manage club website images without exposing the private roster', async () => {
    const websiteImages = {
      image: '/uploads/clubs/alpha-logo.png',
      coverImage: '/uploads/clubs/alpha-cover.jpg',
      gallery: [
        '/uploads/clubs/alpha-event.jpg',
        '/uploads/clubs/alpha-project.jpg',
        '',
      ],
    };

    const update = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send(websiteImages);

    expect(update.status).toBe(200);
    expect(update.body.club.image).toBe(websiteImages.image);
    expect(update.body.club.coverImage).toBe(websiteImages.coverImage);
    expect(update.body.club.gallery).toEqual(websiteImages.gallery.slice(0, 2));

    const publicDetail = await request(app).get(`/api/clubs/${clubA._id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.club.image).toBe(websiteImages.image);
    expect(publicDetail.body.club.coverImage).toBe(websiteImages.coverImage);
    expect(publicDetail.body.club.gallery).toEqual(websiteImages.gallery.slice(0, 2));
    expect(publicDetail.body.club.members).toEqual([]);

    const invalidGallery = await request(app)
      .put(`/api/clubs/${clubA._id}`)
      .set('Authorization', `Bearer ${clubAToken}`)
      .send({ gallery: ['valid-image.png', null] });
    expect(invalidGallery.status).toBe(400);
  });
});
