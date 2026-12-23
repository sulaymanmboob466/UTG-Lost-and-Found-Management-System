import 'dotenv/config';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import app from '../src/app.js';
import { CAMPUSES, FACULTIES } from '../src/config/seedData.js';
import { seedCampuses, seedFaculties } from '../src/config/seed.js';
import { setMailTransporter } from '../src/services/emailService.js';
import User from '../src/models/User.js';

function getTestMongoUri() {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error('MONGO_URI must be set in backend/.env to run tests.');
  }
  return uri.replace(/\/utg_lost_and_found(\?|$)/, '/utg_lost_and_found_test$1');
}

describe('Milestone 2: Authentication, Email Verification, and Role Authorization', () => {
  let server;
  let baseUrl;
  let farabaCampus;
  let ictFaculty;
  let lawFaculty;
  let eduFaculty;
  const sentEmails = [];

  before(async () => {
    process.env.UTG_EMAIL_DOMAIN = 'utg.edu.gm';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-isolated-suite-only';
    process.env.CLIENT_ORIGIN = 'http://localhost:5173';

    const captureTransport = nodemailer.createTransport({ jsonTransport: true });
    setMailTransporter({
      async sendMail(mailOptions) {
        const info = await captureTransport.sendMail(mailOptions);
        sentEmails.push(JSON.parse(info.message));
        return info;
      },
    });

    await mongoose.connect(getTestMongoUri());
    await mongoose.connection.dropDatabase();

    const campusMap = await seedCampuses(CAMPUSES);
    await seedFaculties(FACULTIES, campusMap);

    farabaCampus = campusMap.get('FARABA');

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    const facRes = await fetch(`${baseUrl}/api/faculties`);
    const facData = await facRes.json();
    ictFaculty = facData.faculties.find((f) => f.code === 'ICT');
    lawFaculty = facData.faculties.find((f) => f.code === 'LAW');
    eduFaculty = facData.faculties.find((f) => f.code === 'EDUCATION');
  });

  after(async () => {
    setMailTransporter(null);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('rejects non-UTG emails and officer/admin self-registration', async () => {
    const gmailRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'External User',
        email: 'external@gmail.com',
        studentOrStaffId: 'UTG2026999',
        password: 'Password123',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
      }),
    });
    assert.equal(gmailRes.status, 400);

    const officerAttempt = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Fake Officer',
        email: 'fakeofficer@utg.edu.gm',
        studentOrStaffId: 'UTG2026998',
        password: 'Password123',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
      }),
    });
    assert.equal(officerAttempt.status, 403);
  });

  it('registers a student, hashes password, blocks unverified login, verifies email, logs in, and revokes token on logout', async () => {
    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mariama Bah',
        email: 'mariama.bah@utg.edu.gm',
        studentOrStaffId: 'UTG2026010',
        password: 'StudentPass123!',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
      }),
    });
    assert.equal(registerRes.status, 201);
    const registerBody = await registerRes.json();
    assert.equal(registerBody.user.role, 'student');
    assert.equal(registerBody.user.isVerified, false);
    assert.equal(registerBody.token, undefined);

    const storedUser = await User.findOne({ email: 'mariama.bah@utg.edu.gm' }).select('+password');
    assert.ok(storedUser.password.startsWith('$2'));
    assert.notEqual(storedUser.password, 'StudentPass123!');

    // Login must be blocked before email verification
    const blockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'mariama.bah@utg.edu.gm',
        password: 'StudentPass123!',
      }),
    });
    assert.equal(blockedLogin.status, 403);

    // Invalid verification token must fail
    const badVerify = await fetch(`${baseUrl}/api/auth/verify-email?token=invalid-token`);
    assert.equal(badVerify.status, 400);

    // Extract real verification link from captured email and confirm it targets the frontend route
    const emailPayload = sentEmails.find((e) => e.to[0].address === 'mariama.bah@utg.edu.gm');
    assert.ok(emailPayload, 'Verification email should be sent');
    const urlMatch = emailPayload.text.match(
      /https?:\/\/[^\s]+\/verify-email\?token=([a-f0-9]+)/i
    );
    assert.ok(urlMatch, 'Verification link should contain token');
    assert.ok(
      urlMatch[0].startsWith('http://localhost:5173/verify-email?token='),
      'Verification link should target frontend /verify-email page'
    );
    assert.ok(!urlMatch[0].includes('/api/auth/verify-email'));

    // Frontend VerifyEmailPage calls POST /api/auth/verify-email with extracted token
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: urlMatch[1] }),
    });
    assert.equal(verifyRes.status, 200);

    // Reusing token via POST or GET must fail (single-use)
    const reusePostRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: urlMatch[1] }),
    });
    assert.equal(reusePostRes.status, 400);

    const reuseGetRes = await fetch(`${baseUrl}/api/auth/verify-email?token=${urlMatch[1]}`);
    assert.equal(reuseGetRes.status, 400);

    // Wrong password fails
    const badPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'mariama.bah@utg.edu.gm',
        password: 'WrongPassword',
      }),
    });
    assert.equal(badPassRes.status, 401);

    // Valid login succeeds
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'mariama.bah@utg.edu.gm',
        password: 'StudentPass123!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);
    assert.equal(loginBody.user.password, undefined);

    // Protected route works with token
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.email, 'mariama.bah@utg.edu.gm');

    // Student cannot access admin officer routes
    const adminForbidden = await fetch(`${baseUrl}/api/admin/officers`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(adminForbidden.status, 403);

    // Logout revokes token
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(afterLogoutMe.status, 401);
  });

  it('allows only admins to create and manage faculty officers, and enforces officer access', async () => {
    await User.create({
      name: 'Test Admin',
      email: 'sysadmin@utg.edu.gm',
      studentOrStaffId: 'ADM001',
      password: 'AdminPassword123!',
      role: 'admin',
      isVerified: true,
      isActive: true,
    });

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sysadmin@utg.edu.gm',
        password: 'AdminPassword123!',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const { token: adminToken } = await adminLoginRes.json();

    // Admin creates faculty officer
    const createOfficerRes = await fetch(`${baseUrl}/api/admin/officers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Lamin Touray',
        email: 'lamin.touray@utg.edu.gm',
        studentOrStaffId: 'STF101',
        password: 'OfficerPass123!',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
      }),
    });
    assert.equal(createOfficerRes.status, 201);
    const { officer } = await createOfficerRes.json();
    assert.equal(officer.role, 'faculty_officer');
    assert.equal(officer.faculty.code, 'LAW');

    // Officer logs in and accesses /api/auth/me, but is blocked from /api/admin/officers
    const officerLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'lamin.touray@utg.edu.gm',
        password: 'OfficerPass123!',
      }),
    });
    assert.equal(officerLogin.status, 200);
    const { token: officerToken } = await officerLogin.json();

    const officerMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    assert.equal(officerMe.status, 200);

    const officerAdminDenied = await fetch(`${baseUrl}/api/admin/officers`, {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    assert.equal(officerAdminDenied.status, 403);

    // Admin reassigns officer to Education and deactivates account
    const patchOfficer = await fetch(`${baseUrl}/api/admin/officers/${officer._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        faculty: eduFaculty._id,
        isActive: false,
      }),
    });
    assert.equal(patchOfficer.status, 200);
    const patchedBody = await patchOfficer.json();
    assert.equal(patchedBody.officer.faculty.code, 'EDUCATION');
    assert.equal(patchedBody.officer.isActive, false);

    // Deactivated officer is blocked from protected routes and login
    const deactivatedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    assert.equal(deactivatedMe.status, 403);

    const deactivatedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'lamin.touray@utg.edu.gm',
        password: 'OfficerPass123!',
      }),
    });
    assert.equal(deactivatedLogin.status, 403);
  });

  it('rejects expired verification tokens and supports GET verification + resend-verification frontend links', async () => {
    const expiredRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ousman Cham',
        email: 'ousman.cham@utg.edu.gm',
        studentOrStaffId: 'UTG2026077',
        password: 'StudentPass123!',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
      }),
    });
    assert.equal(expiredRegRes.status, 201);

    const firstEmail = sentEmails.find((e) => e.to[0].address === 'ousman.cham@utg.edu.gm');
    const firstMatch = firstEmail.text.match(/https?:\/\/[^\s]+\/verify-email\?token=([a-f0-9]+)/i);
    assert.ok(firstMatch);

    // Expire token manually and confirm verification fails
    await User.updateOne(
      { email: 'ousman.cham@utg.edu.gm' },
      { $set: { verificationExpiresAt: new Date(Date.now() - 60_000) } }
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: firstMatch[1] }),
    });
    assert.equal(expiredRes.status, 400);

    // Resend verification issues a fresh frontend link and GET /api/auth/verify-email verifies it
    const beforeCount = sentEmails.length;
    const resendRes = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ousman.cham@utg.edu.gm' }),
    });
    assert.equal(resendRes.status, 200);
    assert.ok(sentEmails.length > beforeCount);

    const resentEmail = sentEmails[sentEmails.length - 1];
    const resentMatch = resentEmail.text.match(
      /https?:\/\/[^\s]+\/verify-email\?token=([a-f0-9]+)/i
    );
    assert.ok(resentMatch);
    assert.ok(resentMatch[0].startsWith('http://localhost:5173/verify-email?token='));

    const getVerifyRes = await fetch(`${baseUrl}/api/auth/verify-email?token=${resentMatch[1]}`);
    assert.equal(getVerifyRes.status, 200);
  });
});
