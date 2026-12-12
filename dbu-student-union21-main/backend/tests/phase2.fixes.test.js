/** @format */
const path = require('path');
const fs = require('fs');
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
const Complaint = require('../models/Complaint');
const Election = require('../models/Election');
const Transaction = require('../models/Transaction');
const MicroGrant = require('../models/MicroGrant');
const ActivityReport = require('../models/ActivityReport');
const ClubAnnouncement = require('../models/ClubAnnouncement');
const Certificate = require('../models/Certificate');
const University = require('../models/University');

let mongod;
let studentA;
let studentB;
let regularAdmin;
let systemAdmin;
let club;

let tokenA;
let tokenB;
let regularAdminToken;
let systemAdminToken;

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

  systemAdmin = await User.create({
    name: 'Sys Admin',
    username: 'dbu10101030',
    email: 'sys@dbu.edu.et',
    password: pw,
    role: 'system_admin',
    isAdmin: true,
    department: 'Admin',
    year: '4th Year',
    isActive: true,
  });

  regularAdmin = await User.create({
    name: 'Regular Admin',
    username: 'dbu10101040',
    email: 'clubsadmin@dbu.edu.et',
    password: pw,
    role: 'admin',
    isAdmin: true,
    department: 'Student Affairs',
    year: '4th Year',
    isActive: true,
  });

  studentA = await User.create({
    name: 'Student Alpha',
    username: 'dbu30000001',
    email: 'alpha.private@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'CS',
    year: '3rd Year',
    isActive: true,
  });

  studentB = await User.create({
    name: 'Student Beta',
    username: 'dbu30000002',
    email: 'beta.private@dbu.edu.et',
    password: pw,
    role: 'student',
    isAdmin: false,
    department: 'IS',
    year: '2nd Year',
    isActive: true,
  });

  club = await Club.create({
    name: 'Audit Test Club',
    description: 'Testing club workflows',
    category: 'Technology',
    founded: '2022',
    status: 'active',
    members: [
      {
        user: studentA._id,
        studentId: studentA.username,
        fullName: studentA.name,
        department: studentA.department,
        year: studentA.year,
        role: 'member',
        status: 'approved',
        attendanceCount: 5,
      },
    ],
  });

  systemAdminToken = signToken(systemAdmin);
  regularAdminToken = signToken(regularAdmin);
  tokenA = signToken(studentA);
  tokenB = signToken(studentB);
});

describe('Phase 2 Hardening & Bug Fix Regression Suite', () => {
  it('SEC-07: blocks unauthenticated & unauthorized report downloads and dangerous uploads', async () => {
    await ActivityReport.create({
      club: club._id,
      title: 'Internal Draft',
      description: 'Draft description',
      date: new Date(),
      status: 'DRAFT',
      submittedBy: studentA._id,
      fileUrl: '/uploads/reports/secret-draft.pdf',
      fileData: Buffer.from('%PDF-1.4\n%test').toString('base64'),
    });

    const anonRes = await request(app).get('/api/reports/download/secret-draft.pdf');
    expect(anonRes.status).toBe(401);

    const otherRes = await request(app)
      .get('/api/reports/download/secret-draft.pdf')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(otherRes.status).toBe(403);

    const anonUpload = await request(app)
      .post(`/api/reports/club/${club._id}`)
      .field('title', 'Unauth Upload')
      .attach('file', Buffer.from('%PDF-1.4\n%test'), { filename: 'unauth.pdf', contentType: 'application/pdf' });
    expect(anonUpload.status).toBe(401);

    const nonMemberUpload = await request(app)
      .post(`/api/reports/club/${club._id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .field('title', 'Non-member Upload')
      .attach('file', Buffer.from('%PDF-1.4\n%test'), { filename: 'nonmember.pdf', contentType: 'application/pdf' });
    expect(nonMemberUpload.status).toBe(403);

    const uploadHtml = await request(app)
      .post(`/api/reports/club/${club._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'XSS Attempt')
      .attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'bad.html', contentType: 'text/html' });
    expect(uploadHtml.status).toBe(400);

    const oversizedBuffer = Buffer.alloc(15 * 1024 * 1024 + 1024, 0x41);
    const uploadOversized = await request(app)
      .post(`/api/reports/club/${club._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Oversized PDF')
      .attach('file', oversizedBuffer, { filename: 'too-large.pdf', contentType: 'application/pdf' });
    expect(uploadOversized.status).toBe(400);

    const allowedUpload = await request(app)
      .post(`/api/reports/club/${club._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Valid Member Activity Report')
      .field('description', 'Valid PDF submission')
      .attach('file', Buffer.from('%PDF-1.4\n%valid'), { filename: 'valid-report.pdf', contentType: 'application/pdf' });
    expect(allowedUpload.status).toBe(201);
    expect(allowedUpload.body.report?.fileUrl).toMatch(/^\/uploads\/reports\/.+\.pdf$/);

    // Clean up test-uploaded PDF artifacts from uploads/reports
    const uploadedName = allowedUpload.body.report?.fileUrl?.split('/').pop();
    if (uploadedName) {
      const diskFile = path.join(__dirname, '../uploads/reports', uploadedName);
      if (fs.existsSync(diskFile)) fs.unlinkSync(diskFile);
    }
  });

  it('SEC-08: scopes complaints to owner/admin and strips PII on public grants & transcripts', async () => {
    const complaint = await Complaint.create({
      title: 'Private Dorm Issue',
      description: 'Confidential complaint details',
      category: 'housing',
      branch: 'housing',
      submittedBy: studentA._id,
    });

    const anonComplaints = await request(app).get('/api/complaints');
    expect(anonComplaints.status).toBe(401);

    const studentBList = await request(app)
      .get('/api/complaints')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(studentBList.status).toBe(200);
    expect(studentBList.body.complaints).toHaveLength(0);

    const studentBDetail = await request(app)
      .get(`/api/complaints/${complaint._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(studentBDetail.status).toBe(403);

    const adminList = await request(app)
      .get('/api/complaints')
      .set('Authorization', `Bearer ${regularAdminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.complaints).toHaveLength(1);

    const dbuUniv = await University.create({
      name: 'Debre Berhan University',
      code: 'DBU',
      location: 'Debre Berhan',
    });

    const clubRepresentative = await User.create({
      name: 'Assigned Club Representative',
      username: 'dbu30000090',
      email: 'clubrep@example.com',
      password: 'TestPass123!',
      role: 'club_rep',
      clubId: club._id,
      isActive: true,
    });
    club.members.push({
      user: clubRepresentative._id,
      studentId: clubRepresentative.username,
      fullName: clubRepresentative.name,
      department: 'Computer Science',
      year: '3rd Year',
      role: 'officer',
      status: 'approved',
    });
    await club.save();

    const validApplication = await request(app)
      .post('/api/grants/apply')
      .set('Authorization', `Bearer ${signToken(clubRepresentative)}`)
      .send({
        title: 'Assigned club application',
        amountRequested: 1500,
        purpose: 'A locally scoped application for review',
        clubId: club._id,
      });
    expect(validApplication.status).toBe(201);
    expect(validApplication.body.grant.universityId._id).toBe(String(dbuUniv._id));
    expect(validApplication.body.grant.clubId._id).toBe(String(club._id));
    expect(validApplication.body.grant.statusHistory[0].toStatus).toBe('PENDING');

    const assignedClubAdmin = await User.create({
      name: 'Assigned Club Administrator',
      username: 'dbu30000091',
      email: 'clubadmin@example.com',
      password: 'TestPass123!',
      role: 'club_admin',
      clubId: club._id,
      isActive: true,
    });
    const assignedClubGrant = await MicroGrant.create({
      title: 'Assigned club review',
      purpose: 'Review must remain within the assigned club',
      category: 'TECHNOLOGY_INNOVATION',
      universityId: dbuUniv._id,
      clubId: club._id,
      amountRequested: 1500,
      applicantId: studentA._id,
      status: 'PENDING',
    });
    const clubAdminToken = signToken(assignedClubAdmin);
    const clubAdminReview = await request(app)
      .patch(`/api/grants/${assignedClubGrant._id}/status`)
      .set('Authorization', `Bearer ${clubAdminToken}`)
      .send({ status: 'UNDER_REVIEW', reviewNotes: 'Assigned club review' });
    expect(clubAdminReview.status).toBe(200);

    const otherClub = await Club.create({
      name: 'Other Audit Club',
      description: 'Separate club for access-boundary tests',
      category: 'Technology',
      founded: '2022',
      status: 'active',
    });
    const otherClubGrant = await MicroGrant.create({
      title: 'Other club application',
      purpose: 'Must not be visible to a different club administrator',
      category: 'TECHNOLOGY_INNOVATION',
      universityId: dbuUniv._id,
      clubId: otherClub._id,
      amountRequested: 1500,
      applicantId: studentA._id,
      status: 'PENDING',
    });
    const crossClubReview = await request(app)
      .patch(`/api/grants/${otherClubGrant._id}/status`)
      .set('Authorization', `Bearer ${clubAdminToken}`)
      .send({ status: 'UNDER_REVIEW' });
    expect(crossClubReview.status).toBe(403);
    const crossClubDetail = await request(app)
      .get(`/api/grants/${otherClubGrant._id}`)
      .set('Authorization', `Bearer ${clubAdminToken}`);
    expect(crossClubDetail.status).toBe(403);

    const pendingGrant = await MicroGrant.create({
      title: 'Unpublished Innovation',
      purpose: 'Draft grant application details',
      category: 'TECHNOLOGY_INNOVATION',
      universityId: dbuUniv._id,
      amountRequested: 15000,
      applicantId: studentA._id,
      status: 'PENDING',
    });

    const regularStudentApplication = await request(app)
      .post('/api/grants/apply')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Unassigned grant request',
        amountRequested: 1000,
        purpose: 'A regular member cannot submit a grant application',
        clubId: club._id,
      });
    expect(regularStudentApplication.status).toBe(403);

    const disbursementCountBefore = await Transaction.countDocuments({
      category: 'GRANT_DISBURSEMENT',
    });
    const unapprovedDisbursement = await request(app)
      .patch(`/api/grants/${pendingGrant._id}/status`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ status: 'DISBURSED' });
    expect(unapprovedDisbursement.status).toBe(503);
    expect(await Transaction.countDocuments({ category: 'GRANT_DISBURSEMENT' }))
      .toBe(disbursementCountBefore);
    expect((await MicroGrant.findById(pendingGrant._id)).status).toBe('PENDING');

    const beginReview = await request(app)
      .patch(`/api/grants/${pendingGrant._id}/status`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ status: 'UNDER_REVIEW', reviewNotes: 'Local review test' });
    expect(beginReview.status).toBe(200);
    expect(beginReview.body.grant.statusHistory.map((entry) => entry.toStatus)).toEqual([
      'UNDER_REVIEW',
    ]);

    const unconfiguredApproval = await request(app)
      .patch(`/api/grants/${pendingGrant._id}/status`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ status: 'APPROVED', amountApproved: 15000 });
    expect(unconfiguredApproval.status).toBe(503);
    expect((await MicroGrant.findById(pendingGrant._id)).status).toBe('UNDER_REVIEW');

    const rejectGrant = await request(app)
      .patch(`/api/grants/${pendingGrant._id}/status`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ status: 'REJECTED', reviewNotes: 'Local rejection test' });
    expect(rejectGrant.status).toBe(200);
    expect(rejectGrant.body.grant.statusHistory.map((entry) => entry.toStatus)).toEqual([
      'UNDER_REVIEW',
      'REJECTED',
    ]);

    const publicPendingGrant = await request(app).get(`/api/grants/${pendingGrant._id}`);
    expect(publicPendingGrant.status).toBe(403);

    const approvedGrant = await MicroGrant.create({
      title: 'Approved Braille Project',
      purpose: 'Approved student microgrant project',
      category: 'COMMUNITY_OUTREACH',
      universityId: dbuUniv._id,
      amountRequested: 20000,
      amountApproved: 20000,
      applicantId: studentA._id,
      status: 'APPROVED',
    });

    const publicApprovedGrant = await request(app).get(`/api/grants/${approvedGrant._id}`);
    expect(publicApprovedGrant.status).toBe(200);
    expect(publicApprovedGrant.body.grant.applicantId.email).toBeUndefined();
    const publicGrantList = await request(app).get('/api/grants');
    expect(publicGrantList.body.stats.totalApplications).toBe(publicGrantList.body.grants.length);
    expect(publicGrantList.body.stats.statusCounts.PENDING).toBe(0);

    const overCapRes = await request(app)
      .patch(`/api/grants/${approvedGrant._id}/status`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ status: 'APPROVED', amountApproved: 120009990 });
    expect(overCapRes.status).toBe(400);

    const publicTranscript = await request(app).get(`/api/transcripts/${studentA._id}/transcript`);
    expect(publicTranscript.status).toBe(200);
    expect(publicTranscript.body.transcript.student.email).toBeUndefined();

    const addRecordRes = await request(app)
      .post('/api/transcripts/record')
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({
        studentId: studentA._id,
        title: 'Hackathon Winner',
        organization: 'DBU Tech',
        hours: 12,
      });
    expect(addRecordRes.status).toBe(201);

    const ownTranscript = await request(app)
      .get(`/api/transcripts/${studentA._id}/transcript`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ownTranscript.status).toBe(200);
    expect(ownTranscript.body.transcript.student.email).toBe('alpha.private@dbu.edu.et');
    expect(ownTranscript.body.transcript.sections.supplementaryActivities.some((a) => a.title === 'Hackathon Winner')).toBe(true);
  });

  it('SEC-09: enforces ballot secrecy, blocks admins from voting, and prevents concurrent double voting', async () => {
    const election = await Election.create({
      title: 'Union Test Election',
      description: 'Secret ballot verification election',
      startDate: new Date(Date.now() - 60000),
      endDate: new Date(Date.now() + 600000),
      status: 'active',
      createdBy: systemAdmin._id,
      candidates: [
        { name: 'Candidate One', username: 'dbu11111111', studentId: 'dbu11111111', department: 'CS', year: '4th Year' },
        { name: 'Candidate Two', username: 'dbu22222222', studentId: 'dbu22222222', department: 'SE', year: '4th Year' },
      ],
    });
    const candidateId = election.candidates[0]._id;

    const adminVoteRes = await request(app)
      .post(`/api/elections/${election._id}/vote`)
      .set('Authorization', `Bearer ${regularAdminToken}`)
      .send({ candidateId });
    expect(adminVoteRes.status).toBe(403);

    const [v1, v2] = await Promise.all([
      request(app)
        .post(`/api/elections/${election._id}/vote`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ candidateId }),
      request(app)
        .post(`/api/elections/${election._id}/vote`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ candidateId }),
    ]);
    const statuses = [v1.status, v2.status].sort();
    expect(statuses).toEqual([200, 400]);

    const electionGet = await request(app).get(`/api/elections/${election._id}`);
    expect(electionGet.status).toBe(200);
    expect(electionGet.body.election.voters).toBeUndefined();
    expect(electionGet.body.election.candidates[0].voters).toBeUndefined();

    const dbElection = await Election.findById(election._id);
    expect(dbElection.totalVotes).toBe(1);
    expect(String(dbElection.voters[0].candidate)).not.toBe(String(candidateId));
  });

  it('Budget & Crash fixes: sums CONFIRMED transactions only, fixes GET /:id 404s, ping, announcements, and backup RBAC', async () => {
    await Transaction.create([
      {
        title: 'Confirmed Allocation',
        category: 'ALLOCATION',
        amount: 100000,
        referenceNumber: 'REF-CONF-1',
        recordedBy: systemAdmin._id,
        status: 'CONFIRMED',
      },
      {
        title: 'Pending Request',
        category: 'EXPENSE',
        amount: 50000,
        referenceNumber: 'REF-PEND-1',
        recordedBy: regularAdmin._id,
        status: 'PENDING',
      },
    ]);

    const ledgerRes = await request(app).get('/api/budget/ledger');
    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.summary.currentBalance).toBe(100000);
    expect(ledgerRes.body.summary.totalExpenses).toBe(0);

    for (const path of ['/api/posts/not-an-id', '/api/elections/not-an-id', '/api/complaints/not-an-id', '/api/contact/not-an-id']) {
      const headers = (path.includes('complaints') || path.includes('contact'))
        ? { Authorization: `Bearer ${regularAdminToken}` }
        : {};
      const res = await request(app).get(path).set(headers);
      expect(res.status).toBe(404);
    }

    const pingRes = await request(app).get('/api/certificates/verify/ping');
    expect(pingRes.status).toBe(200);

    await ClubAnnouncement.create({
      clubId: club._id,
      title: 'Public Club Notice',
      content: 'Welcome to the club',
      author: systemAdmin._id,
      audienceType: 'ALL_MEMBERS',
    });
    const annRes = await request(app).get(`/api/clubs/${club._id}/announcements`);
    expect(annRes.status).toBe(200);

    const regBackupRes = await request(app)
      .get('/api/admin/backup/status')
      .set('Authorization', `Bearer ${regularAdminToken}`);
    expect(regBackupRes.status).toBe(403);

    const sysBackupRes = await request(app)
      .get('/api/admin/backup/status')
      .set('Authorization', `Bearer ${systemAdminToken}`);
    expect(sysBackupRes.status).toBe(200);

    // Ensure certificate check on VerifyPage & transcript uses canonical Certificate schema
    const cert = await Certificate.create({
      certificateNumber: 'DBU-SS-2026-999001',
      verificationCode: 'ABCD-1234-WXYZ',
      studentId: String(studentA._id),
      studentName: studentA.name,
      studentUsername: studentA.username,
      clubId: String(club._id),
      clubName: club.name,
      role: 'Active Member',
      verificationHash: Certificate.computeHash('DBU-SS-2026-999001', String(studentA._id), String(club._id), 'Active Member', new Date()),
    });
    const tr = await request(app).get(`/api/transcripts/${studentA._id}/transcript`);
    expect(tr.status).toBe(200);
    expect(tr.body.transcript.sections.certificates.some((c) => c.certificateNumber === cert.certificateNumber)).toBe(true);
  });

  it('Phase 0 Task 2 & Task 3: blocks static /uploads/reports bypass and isolates non-admin club presidents from global/other-club privileges', async () => {
    const pw = await bcrypt.hash('TestPass123!', 10);
    const clubAPresident = await User.create({
      name: 'Club A President',
      username: 'dbu40000001',
      email: 'cluba@dbu.edu.et',
      password: pw,
      role: 'president',
      isAdmin: false,
      department: 'SE',
      year: '3rd Year',
      isActive: true,
    });
    const clubB = await Club.create({
      name: 'Other Isolated Club B',
      description: 'Club B',
      category: 'Service',
      founded: '2023',
      status: 'active',
      leadership: { president: clubAPresident._id },
    });
    const unionPresident = await User.create({
      name: 'Union President',
      username: 'dbu10101020',
      email: 'unionpres@dbu.edu.et',
      password: pw,
      role: 'president',
      isAdmin: true,
      department: 'Law',
      year: '4th Year',
      isActive: true,
    });

    await ActivityReport.create({
      club: club._id,
      title: 'Club A Confidential Draft',
      description: 'Draft report for club A',
      date: new Date(),
      status: 'DRAFT',
      submittedBy: studentA._id,
      fileUrl: '/uploads/reports/club-a-draft.pdf',
      fileData: Buffer.from('%PDF-1.4\n%draft').toString('base64'),
    });

    const clubAPresToken = signToken(clubAPresident);
    const unionPresToken = signToken(unionPresident);

    // 1. Direct static /uploads/reports/* must be blocked even for unauthenticated/authenticated callers
    const staticBypassRes = await request(app).get('/uploads/reports/club-a-draft.pdf');
    expect(staticBypassRes.status).toBe(403);

    // 2. Club B's president (role: 'president', isAdmin: false) cannot download Club A's draft report
    const crossClubReportRes = await request(app)
      .get('/api/reports/download/club-a-draft.pdf')
      .set('Authorization', `Bearer ${clubAPresToken}`);
    expect(crossClubReportRes.status).toBe(403);

    // 3. Authorized university official & Union President retain report download access
    const officialReportRes = await request(app)
      .get('/api/reports/download/club-a-draft.pdf')
      .set('Authorization', `Bearer ${unionPresToken}`);
    expect(officialReportRes.status).toBe(200);

    // 4. Club president keeps full permissions on their OWN club (clubB)
    const ownClubRes = await request(app)
      .put(`/api/clubs/${clubB._id}`)
      .set('Authorization', `Bearer ${clubAPresToken}`)
      .send({ description: 'Updated own club description' });
    expect(ownClubRes.status).toBe(200);

    // 5. Club president (isAdmin: false) is blocked from managing OTHER clubs (club)
    const otherClubRes = await request(app)
      .put(`/api/clubs/${club._id}`)
      .set('Authorization', `Bearer ${clubAPresToken}`)
      .send({ description: 'Unauthorized cross-club edit' });
    expect(otherClubRes.status).toBe(403);

    // 6. Club president (isAdmin: false) is blocked from global admin, elections, transcripts & grant approvals
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${clubAPresToken}`)).status).toBe(403);
    expect((await request(app).post('/api/elections').set('Authorization', `Bearer ${clubAPresToken}`).send({ title: 'T', description: 'D', startDate: new Date(Date.now() + 86400000).toISOString(), endDate: new Date(Date.now() + 172800000).toISOString() })).status).toBe(403);
    expect((await request(app).post('/api/transcripts/record').set('Authorization', `Bearer ${clubAPresToken}`).send({ studentId: studentA._id, title: 'X', organization: 'Y' })).status).toBe(403);

    // 7. Union President (dbu10101020 with isAdmin: true) retains legitimate Union Election & Transcript permissions
    const unionElectionRes = await request(app)
      .post('/api/elections')
      .set('Authorization', `Bearer ${unionPresToken}`)
      .send({
        title: 'Authorized Union Election',
        description: 'Annual Student Union Election',
        startDate: new Date(Date.now() + 86400000).toISOString(),
        endDate: new Date(Date.now() + 172800000).toISOString(),
      });
    expect(unionElectionRes.status).toBe(201);
  });
});
