/** @format */
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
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
const Post = require('../models/Post');
const Carousel = require('../models/Carousel');

// Valid 1x1 transparent PNG buffer for upload tests
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });

describe('Club Publishing, Moderation, and Carousel System', () => {
  let mongod;
  let clubLeader, clubMember, otherLeader, universityAdmin, clubAdmin, systemAdmin, unionPresident;
  let clubA, clubB;
  let token, otherToken, memberToken, adminToken, clubAdminToken, systemAdminToken, presidentToken;
  let testPost;
  const createdUploadPaths = [];

  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(process.env.MONGODB_URI).toBeUndefined();
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    await Promise.all([
      User.deleteMany({}),
      Club.deleteMany({}),
      Post.deleteMany({}),
      Carousel.deleteMany({}),
    ]);

    clubLeader = await User.create({
      name: 'Club Leader',
      username: 'dbu10001001',
      email: 'leader@test.com',
      password: 'Password@123',
      role: 'student',
      isActive: true,
    });

    clubMember = await User.create({
      name: 'Club Member',
      username: 'dbu10001002',
      email: 'member@test.com',
      password: 'Password@123',
      role: 'student',
      isActive: true,
    });

    otherLeader = await User.create({
      name: 'Other Leader',
      username: 'dbu10001003',
      email: 'other@test.com',
      password: 'Password@123',
      role: 'student',
      isActive: true,
    });

    universityAdmin = await User.create({
      name: 'University Admin',
      username: 'dbu10001004',
      email: 'admin@test.com',
      password: 'Password@123',
      role: 'admin',
      isAdmin: true,
      isActive: true,
    });

    clubA = await Club.create({
      name: 'Test Club A',
      category: 'Academic',
      description: 'Test club A description',
      founded: 2021,
      status: 'active',
      campus: 'Main Campus',
      leadership: {
        president: clubLeader._id,
      },
      members: [
        {
          user: clubLeader._id,
          fullName: clubLeader.name,
          studentId: clubLeader.username,
          department: 'Software Engineering',
          year: 3,
          status: 'approved',
        },
        {
          user: clubMember._id,
          fullName: clubMember.name,
          studentId: clubMember.username,
          department: 'Software Engineering',
          year: 2,
          status: 'approved',
        },
      ],
    });

    clubB = await Club.create({
      name: 'Test Club B',
      category: 'Academic',
      description: 'Test club B description',
      founded: 2021,
      status: 'active',
      campus: 'Main Campus',
      leadership: {
        president: otherLeader._id,
      },
      members: [
        {
          user: otherLeader._id,
          fullName: otherLeader.name,
          studentId: otherLeader.username,
          department: 'Computer Science',
          year: 3,
          status: 'approved',
        },
      ],
    });

    clubAdmin = await User.create({
      name: 'Assigned Club Admin',
      username: 'dbu10001005',
      email: 'clubadmin@test.com',
      password: 'Password@123',
      role: 'club_admin',
      clubId: clubA._id,
      isActive: true,
    });

    systemAdmin = await User.create({
      name: 'System Admin',
      username: 'dbu10001006',
      email: 'systemadmin@test.com',
      password: 'Password@123',
      role: 'system_admin',
      isAdmin: true,
      isActive: true,
    });

    unionPresident = await User.create({
      name: 'Union President',
      username: 'dbu10101020',
      email: 'unionpresident@test.com',
      password: 'Password@123',
      role: 'president',
      isActive: true,
    });

    token = signToken(clubLeader);
    otherToken = signToken(otherLeader);
    memberToken = signToken(clubMember);
    adminToken = signToken(universityAdmin);
    clubAdminToken = signToken(clubAdmin);
    systemAdminToken = signToken(systemAdmin);
    presidentToken = signToken(unionPresident);
  });

  afterAll(async () => {
    for (const relPath of createdUploadPaths) {
      try {
        const full = path.join(__dirname, '..', relPath);
        if (fs.existsSync(full)) fs.unlinkSync(full);
      } catch {}
    }
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    if (mongod) await mongod.stop();
  });

  describe('1. Club admin creates post (draft and immediate publish + image upload)', () => {
    it('should create a draft post as club leader', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Post',
          description: 'Short summary',
          content: 'This is a test post body',
          type: 'Announcement',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.post.status).toBe('draft');
      expect(res.body.post.description).toBe('Short summary');
      expect(String(res.body.post.author._id || res.body.post.author)).toBe(
        String(clubLeader._id)
      );
      expect(String(res.body.post.club_id)).toBe(String(clubA._id));

      testPost = res.body.post;
    });

    it('should upload an image with a club post and serve it via /uploads/posts', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .field('title', 'Event With Photo')
        .field('description', 'Photo event summary')
        .field('content', 'Join us in Main Hall.')
        .field('type', 'Event')
        .field('location', 'Main Hall')
        .field('status', 'published')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'event-banner.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(201);
      expect(res.body.post.status).toBe('published');
      expect(res.body.post.image).toMatch(/^\/uploads\/posts\/post-/);
      createdUploadPaths.push(res.body.post.image);

      const imgRes = await request(app).get(res.body.post.image);
      expect(imgRes.status).toBe(200);
    });
  });

  describe('2. Club admin validation and privilege boundaries', () => {
    it('should reject post without title', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({ content: 'Missing title content' });

      expect(res.status).toBe(400);
    });

    it('should reject post without content', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Missing content title' });

      expect(res.status).toBe(400);
    });

    it('should block club leader from creating official Directives or self-featuring', async () => {
      const directiveRes = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Fake Directive',
          content: 'Attempted directive',
          type: 'Directive',
        });
      expect(directiveRes.status).toBe(403);

      const selfFeatureRes = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Self Featured Attempt',
          content: 'Trying to self feature',
          type: 'News',
          isFeaturedOnHome: true,
        });
      expect(selfFeatureRes.status).toBe(403);
    });

    it('allows an assigned Club Admin to submit a promotional post for review without publishing it as featured', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .field('title', 'Club Promotion')
        .field('content', 'Join our upcoming club activity.')
        .field('type', 'Announcement')
        .field('status', 'published')
        .field('requestHomepageFeature', 'true')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'club-promotion.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(201);
      expect(res.body.post.moderationStatus).toBe('pending');
      expect(res.body.post.isFeaturedOnHome).toBe(false);
      createdUploadPaths.push(res.body.post.image);

      const postsRes = await request(app)
        .get(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(postsRes.status).toBe(200);
      expect(postsRes.body.posts.some((post) => String(post._id) === String(res.body.post._id))).toBe(true);
    });

    it('does not allow a Club Admin to self-approve a homepage promotion', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Self-approved Promotion',
          content: 'This must wait for review.',
          type: 'Announcement',
          isFeaturedOnHome: true,
        });

      expect(res.status).toBe(403);
    });
  });

  describe('3. Non-leader & cross-club authorization', () => {
    it('should reject post creation from non-leader member', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ title: 'Unauthorized', content: 'Nope' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should reject cross-club post creation', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubB._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Cross Club', content: 'Nope' });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('privilege');
    });

    it('should allow university admin to create post on any club', async () => {
      const res = await request(app)
        .post(`/api/clubs/${clubB._id}/posts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Admin Post', content: 'Created by university admin' });

      expect(res.status).toBe(201);
      expect(String(res.body.post.author._id || res.body.post.author)).toBe(
        String(universityAdmin._id)
      );
    });
  });

  describe('4. Visibility, editing published posts, publishing, unpublishing, deleting', () => {
    it('member and public see only published posts while leader sees drafts too', async () => {
      const memberRes = await request(app)
        .get(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${memberToken}`);
      expect(memberRes.status).toBe(200);
      expect(memberRes.body.posts.some((p) => p.status === 'draft')).toBe(false);

      const publicRes = await request(app).get(`/api/clubs/${clubA._id}/posts`);
      expect(publicRes.status).toBe(200);
      expect(publicRes.body.posts.some((p) => p.status === 'draft')).toBe(false);

      const leaderRes = await request(app)
        .get(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`);
      expect(leaderRes.status).toBe(200);
      expect(leaderRes.body.posts.some((p) => p.status === 'draft')).toBe(true);
    });

    it('club leader can publish, edit while published, unpublish, and delete own post', async () => {
      const pubRes = await request(app)
        .put(`/api/clubs/${clubA._id}/posts/${testPost._id}/publish`)
        .set('Authorization', `Bearer ${token}`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.post.status).toBe('published');

      const dupPub = await request(app)
        .put(`/api/clubs/${clubA._id}/posts/${testPost._id}/publish`)
        .set('Authorization', `Bearer ${token}`);
      expect(dupPub.status).toBe(409);

      const editRes = await request(app)
        .put(`/api/clubs/${clubA._id}/posts/${testPost._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Published Title',
          description: 'Updated description',
          content: 'Updated published content',
          type: 'News',
        });
      expect(editRes.status).toBe(200);
      expect(editRes.body.post.title).toBe('Updated Published Title');
      expect(editRes.body.post.status).toBe('published');

      const unpubRes = await request(app)
        .put(`/api/clubs/${clubA._id}/posts/${testPost._id}/unpublish`)
        .set('Authorization', `Bearer ${token}`);
      expect(unpubRes.status).toBe(200);
      expect(unpubRes.body.post.status).toBe('draft');
      expect(unpubRes.body.post.publishedAt).toBeNull();

      const delRes = await request(app)
        .delete(`/api/clubs/${clubA._id}/posts/${testPost._id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.status).toBe(204);

      const getDeleted = await request(app)
        .get(`/api/clubs/${clubA._id}/posts/${testPost._id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(getDeleted.status).toBe(404);
    });
  });

  describe('5. Homepage isolation & university admin moderation workflow', () => {
    let clubStory;

    it('unfeatured published club post is isolated from public /api/posts until approved', async () => {
      const createRes = await request(app)
        .post(`/api/clubs/${clubA._id}/posts`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Club Hackathon Showcase',
          content: 'Published showcase waiting for feature review',
          type: 'News',
          status: 'published',
        });
      expect(createRes.status).toBe(201);
      clubStory = createRes.body.post;

      const publicFeedBefore = await request(app).get('/api/posts?limit=50');
      expect(publicFeedBefore.status).toBe(200);
      expect(
        publicFeedBefore.body.posts.some((p) => String(p._id) === String(clubStory._id))
      ).toBe(false);

      const reqFeature = await request(app)
        .put(`/api/clubs/${clubA._id}/posts/${clubStory._id}/request-feature`)
        .set('Authorization', `Bearer ${token}`);
      expect(reqFeature.status).toBe(200);
      expect(reqFeature.body.post.moderationStatus).toBe('pending');
    });

    it('university admin can review queue, approve featuring, and unfeature/unpublish', async () => {
      const queueRes = await request(app)
        .get('/api/posts/moderation/queue?status=pending')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(queueRes.status).toBe(200);
      expect(
        queueRes.body.posts.some((p) => String(p._id) === String(clubStory._id))
      ).toBe(true);

      const approveRes = await request(app)
        .patch(`/api/posts/${clubStory._id}/moderate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'approve_feature' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.post.isFeaturedOnHome).toBe(true);
      expect(approveRes.body.post.moderationStatus).toBe('approved');

      const publicFeedAfter = await request(app).get('/api/posts?limit=50');
      expect(publicFeedAfter.status).toBe(200);
      expect(
        publicFeedAfter.body.posts.some((p) => String(p._id) === String(clubStory._id))
      ).toBe(true);

      const unpublishRes = await request(app)
        .patch(`/api/posts/${clubStory._id}/moderate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'unpublish', note: 'Needs correction' });
      expect(unpublishRes.status).toBe(200);
      expect(unpublishRes.body.post.status).toBe('draft');
      expect(unpublishRes.body.post.isFeaturedOnHome).toBe(false);

      const publicFeedRemoved = await request(app).get('/api/posts?limit=50');
      expect(
        publicFeedRemoved.body.posts.some((p) => String(p._id) === String(clubStory._id))
      ).toBe(false);
    });
  });

  describe('6. Carousel administration, ordering, draft vs active visibility', () => {
    let slide1, slide2, draftSlide;

    it('blocks non-admin from uploading or modifying carousel slides', async () => {
      const res = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${token}`)
        .field('title', 'Unauthorized Slide')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'unauth.png',
          contentType: 'image/png',
        });
      expect(res.status).toBe(403);
    });

    it('allows the System Admin and Union President, but not Club Admins, to manage official slides', async () => {
      const clubUpload = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .field('title', 'Club Slide')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'club-slide.png',
          contentType: 'image/png',
        });
      expect(clubUpload.status).toBe(403);

      const systemUpload = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${systemAdminToken}`)
        .field('title', 'System Admin Slide')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'system-slide.png',
          contentType: 'image/png',
        });
      expect(systemUpload.status).toBe(201);
      createdUploadPaths.push(systemUpload.body.slide.imageUrl);

      const presidentUpload = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${presidentToken}`)
        .field('title', 'President Slide')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'president-slide.png',
          contentType: 'image/png',
        });
      expect(presidentUpload.status).toBe(201);
      createdUploadPaths.push(presidentUpload.body.slide.imageUrl);
      expect(presidentUpload.body.slide.isActive).toBe(true);

      const presidentManagerList = await request(app)
        .get('/api/carousel/all')
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(presidentManagerList.status).toBe(200);

      const presidentEdit = await request(app)
        .patch(`/api/carousel/${presidentUpload.body.slide._id}`)
        .set('Authorization', `Bearer ${presidentToken}`)
        .send({ title: 'Updated President Slide' });
      expect(presidentEdit.status).toBe(200);
      expect(presidentEdit.body.slide.title).toBe('Updated President Slide');

      const clubManagerList = await request(app)
        .get('/api/carousel/all')
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(clubManagerList.status).toBe(403);

      const presidentDelete = await request(app)
        .delete(`/api/carousel/${presidentUpload.body.slide._id}`)
        .set('Authorization', `Bearer ${presidentToken}`);
      expect(presidentDelete.status).toBe(200);

      const systemDelete = await request(app)
        .delete(`/api/carousel/${systemUpload.body.slide._id}`)
        .set('Authorization', `Bearer ${systemAdminToken}`);
      expect(systemDelete.status).toBe(200);
    });

    it('admin creates active + draft slides, edits metadata, reorders, and homepage /get returns only active slides in order', async () => {
      const s1Res = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('title', 'First Campus Banner')
        .field('description', 'Welcome students to DBU')
        .field('ctaText', 'Explore Clubs')
        .field('ctaUrl', '/clubs')
        .field('isActive', 'true')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'slide1.png',
          contentType: 'image/png',
        });
      expect(s1Res.status).toBe(201);
      slide1 = s1Res.body.slide;
      createdUploadPaths.push(slide1.imageUrl);

      const s2Res = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('title', 'Second Campus Banner')
        .field('description', 'Upcoming semester activities')
        .field('isActive', 'true')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'slide2.png',
          contentType: 'image/png',
        });
      expect(s2Res.status).toBe(201);
      slide2 = s2Res.body.slide;
      createdUploadPaths.push(slide2.imageUrl);

      const draftRes = await request(app)
        .post('/api/carousel/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('title', 'Hidden Draft Banner')
        .field('isActive', 'false')
        .attach('image', TINY_PNG_BUFFER, {
          filename: 'draft.png',
          contentType: 'image/png',
        });
      expect(draftRes.status).toBe(201);
      draftSlide = draftRes.body.slide;
      createdUploadPaths.push(draftSlide.imageUrl);

      // Edit slide1 title and CTA
      const editRes = await request(app)
        .patch(`/api/carousel/${slide1._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Updated First Banner',
          ctaText: 'Join Now',
          ctaUrl: '/register',
        });
      expect(editRes.status).toBe(200);
      expect(editRes.body.slide.title).toBe('Updated First Banner');
      expect(editRes.body.slide.ctaText).toBe('Join Now');

      // Reorder slide2 first, slide1 second
      const reorderRes = await request(app)
        .patch('/api/carousel/reorder')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ slideIds: [slide2._id, slide1._id, draftSlide._id] });
      expect(reorderRes.status).toBe(200);

      // Public /api/carousel/get returns ONLY active slides in order
      const publicGet = await request(app).get('/api/carousel/get');
      expect(publicGet.status).toBe(200);
      expect(publicGet.body.slides.length).toBe(2);
      expect(publicGet.body.slides[0].title).toBe('Second Campus Banner');
      expect(publicGet.body.slides[1].title).toBe('Updated First Banner');
      expect(publicGet.body.slides[1].ctaText).toBe('Join Now');
      expect(publicGet.body.slides[1].ctaUrl).toBe('/register');

      // Delete slide2
      const delRes = await request(app)
        .delete(`/api/carousel/${slide2._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const afterDeleteGet = await request(app).get('/api/carousel/get');
      expect(afterDeleteGet.body.slides.length).toBe(1);
    });
  });

  describe('7. Pagination', () => {
    beforeAll(async () => {
      for (let i = 0; i < 25; i++) {
        await Post.create({
          title: `Paginated Post ${i}`,
          content: `Content ${i}`,
          type: 'News',
          club_id: clubA._id,
          author: clubLeader._id,
          status: 'published',
          publishedAt: new Date(),
          targetAudience: 'specific',
        });
      }
    });

    it('should paginate club posts', async () => {
      const res = await request(app)
        .get(`/api/clubs/${clubA._id}/posts?page=1&limit=5`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.posts.length).toBeLessThanOrEqual(5);
      expect(res.body.total).toBeGreaterThanOrEqual(25);
      expect(res.body.pages).toBeGreaterThan(1);
    });
  });
});
