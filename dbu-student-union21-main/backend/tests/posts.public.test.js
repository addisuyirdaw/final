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
const Post = require('../models/Post');

let mongod;
let admin;
let campusAdmin;
let student;
let adminToken;
let campusAdminToken;
let directive;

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
  await mongoose.connection.db.dropDatabase();
  await require('../utils/seedDBUInstitution').seedDBUInstitution();
  const password = await bcrypt.hash('TestPass123!', 10);

  admin = await User.create({
    name: 'Clubs Admin',
    username: 'dbu10101030',
    email: 'clubs.admin.private@dbu.edu.et',
    password,
    role: 'system_admin',
    isAdmin: true,
    isActive: true,
  });
  student = await User.create({
    name: 'Student Alpha',
    username: 'dbu30000001',
    email: 'student.private@dbu.edu.et',
    password,
    role: 'student',
    isActive: true,
  });
  campusAdmin = await User.create({
    name: 'Campus Admin',
    username: 'dbu10101031',
    email: 'campus.admin.private@dbu.edu.et',
    password,
    role: 'campus_admin',
    isAdmin: true,
    managedCampus: 'Main Campus',
    isActive: true,
  });
  adminToken = signToken(admin);
  campusAdminToken = signToken(campusAdmin);

  directive = await Post.create({
    title: 'Registration dates',
    content: 'Registration opens on the published date.',
    type: 'Directive',
    author: admin._id,
    status: 'published',
    comments: [{ user: student._id, content: 'Thank you for the update.' }],
    likes: [{ user: student._id }],
    attendees: [student._id],
  });
});

describe('Public directive publisher privacy', () => {
  it('omits publisher account and user identifiers from public directive lists', async () => {
    const response = await request(app).get('/api/posts?type=Directive');

    expect(response.status).toBe(200);
    const publicDirective = response.body.posts[0];
    expect(publicDirective.author).toBeNull();
    expect(publicDirective.comments[0]).not.toHaveProperty('user');
    expect(publicDirective.likes[0]).not.toHaveProperty('user');
    expect(publicDirective.attendees).toEqual([]);
    expect(JSON.stringify(response.body)).not.toContain('clubs.admin.private@dbu.edu.et');
    expect(JSON.stringify(response.body)).not.toContain('system_admin');
    expect(publicDirective.comments).toHaveLength(1);
    expect(publicDirective.likes).toHaveLength(1);
  });

  it('omits publisher account and user identifiers from public directive details', async () => {
    const response = await request(app).get(`/api/posts/${directive._id}`);

    expect(response.status).toBe(200);
    expect(response.body.post.author).toBeNull();
    expect(response.body.post.comments[0]).not.toHaveProperty('user');
    expect(response.body.post.likes[0]).not.toHaveProperty('user');
    expect(response.body.post.attendees).toEqual([]);
    expect(JSON.stringify(response.body)).not.toContain('student.private@dbu.edu.et');
    expect(JSON.stringify(response.body)).not.toContain('system_admin');
  });

  it('retains internal author attribution for authorized administrators', async () => {
    const response = await request(app)
      .get(`/api/posts/${directive._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.post.author).toMatchObject({
      _id: String(admin._id),
      name: 'Clubs Admin',
      email: 'clubs.admin.private@dbu.edu.et',
      role: 'system_admin',
    });
  });

  it('does not expose internal attribution to Campus Admins based on an isAdmin flag alone', async () => {
    const response = await request(app)
      .get(`/api/posts/${directive._id}`)
      .set('Authorization', `Bearer ${campusAdminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.post.author).toBeNull();
    expect(JSON.stringify(response.body)).not.toContain('clubs.admin.private@dbu.edu.et');
    expect(JSON.stringify(response.body)).not.toContain('system_admin');

    const draft = await Post.create({
      title: 'Unpublished internal draft',
      content: 'Not available to campus administrators.',
      type: 'Directive',
      author: admin._id,
      status: 'draft',
    });
    const hiddenDraft = await request(app)
      .get(`/api/posts/${draft._id}`)
      .set('Authorization', `Bearer ${campusAdminToken}`);
    expect(hiddenDraft.status).toBe(404);
  });

  it('keeps directive creation and editing available to administrators', async () => {
    const createResponse = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'New official notice',
        content: 'Read the updated information.',
        type: 'Directive',
      });

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.post.author.email).toBe('clubs.admin.private@dbu.edu.et');

    const updateResponse = await request(app)
      .put(`/api/posts/${createResponse.body.post._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Updated official notice' });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.post.title).toBe('Updated official notice');
    expect(updateResponse.body.post.author.role).toBe('system_admin');
  });
});
