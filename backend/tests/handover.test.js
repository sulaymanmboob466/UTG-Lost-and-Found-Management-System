import 'dotenv/config';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { CAMPUSES, FACULTIES } from '../src/config/seedData.js';
import { seedCampuses, seedFaculties } from '../src/config/seed.js';
import Faculty from '../src/models/Faculty.js';
import User from '../src/models/User.js';

function getTestMongoUri() {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error('MONGO_URI must be set in backend/.env to run tests.');
  }
  return uri.replace(/\/utg_lost_and_found(\?|$)/, '/utg_lost_and_found_test_handover$1');
}

async function loginAs(baseUrl, email, password) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  return body.token;
}

describe('Milestone 5: Faculty Officer Handover Workflow and Admin Oversight', () => {
  let server;
  let baseUrl;
  let farabaCampus;
  let ictFaculty;
  let lawFaculty;
  let finderToken;
  let claimantToken;
  let ictOfficerToken;
  let lawOfficerToken;
  let adminToken;
  let claimantUser;

  before(async () => {
    process.env.UTG_EMAIL_DOMAIN = 'utg.edu.gm';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-handover-suite';

    await mongoose.connect(getTestMongoUri());
    await mongoose.connection.dropDatabase();

    const campusMap = await seedCampuses(CAMPUSES);
    await seedFaculties(FACULTIES, campusMap);
    farabaCampus = campusMap.get('FARABA');

    const faculties = await Faculty.find({ campuses: farabaCampus._id });
    ictFaculty = faculties.find((f) => f.code === 'ICT');
    lawFaculty = faculties.find((f) => f.code === 'LAW');

    const users = await User.create([
      {
        name: 'Finder Five',
        email: 'finder5@utg.edu.gm',
        studentOrStaffId: 'UTG5001',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Claimant Five',
        email: 'claimant5@utg.edu.gm',
        studentOrStaffId: 'UTG5002',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'ICT Officer Five',
        email: 'ict.officer5@utg.edu.gm',
        studentOrStaffId: 'STF5001',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Law Officer Five',
        email: 'law.officer5@utg.edu.gm',
        studentOrStaffId: 'STF5002',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Admin Five',
        email: 'admin5@utg.edu.gm',
        studentOrStaffId: 'ADM5001',
        password: 'Password123!',
        role: 'admin',
        isVerified: true,
        isActive: true,
      },
    ]);
    claimantUser = users[1];

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    [finderToken, claimantToken, ictOfficerToken, lawOfficerToken, adminToken] =
      await Promise.all([
        loginAs(baseUrl, 'finder5@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'claimant5@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'ict.officer5@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'law.officer5@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'admin5@utg.edu.gm', 'Password123!'),
      ]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('completes separated finder-to-office intake and officer-to-owner collection with identity verification', async () => {
    // 1. Finder reports a found item
    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({
        title: 'Black Dell Laptop Bag',
        description: 'Laptop backpack containing notebooks found outside ICT Lab.',
        category: 'Bags & Wallets',
        reportType: 'found',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Building Bench',
        dateOccurred: '2026-12-20T09:00:00.000Z',
      }),
    });
    assert.equal(createRes.status, 201);
    const { item: created } = await createRes.json();
    assert.equal(created.status, 'reported_found');

    // 2. Finder marks item awaiting handover to ICT office
    const awaitRes = await fetch(`${baseUrl}/api/items/${created._id}/await-handover`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({ expectedOffice: 'ICT Dean Front Desk' }),
    });
    assert.equal(awaitRes.status, 200);
    const awaited = await awaitRes.json();
    assert.equal(awaited.item.status, 'awaiting_handover');
    assert.equal(awaited.item.finderHandover.expectedOffice, 'ICT Dean Front Desk');

    // Student cannot confirm physical receipt (403) and Law officer cannot receive ICT item (403)
    const studentReceive = await fetch(`${baseUrl}/api/items/${created._id}/receive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${finderToken}` },
    });
    assert.equal(studentReceive.status, 403);

    const lawReceive = await fetch(`${baseUrl}/api/items/${created._id}/receive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${lawOfficerToken}` },
    });
    assert.equal(lawReceive.status, 403);

    // 3. Stage 1 Handover: ICT officer confirms physical receipt from finder
    const receiveRes = await fetch(`${baseUrl}/api/items/${created._id}/receive`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({ intakeNotes: 'Received intact with zipper working.' }),
    });
    assert.equal(receiveRes.status, 200);
    const received = await receiveRes.json();
    assert.equal(received.item.status, 'received');
    assert.ok(received.item.finderHandover.receivedAt);
    assert.equal(received.item.finderHandover.receivedByOfficer.studentOrStaffId, 'STF5001');
    assert.equal(received.item.finderHandover.intakeNotes, 'Received intact with zipper working.');
    assert.equal(received.item.ownerHandover?.returnedAt, undefined);

    // Invalid transition: cannot receive twice or release before approved claim
    const duplicateReceive = await fetch(`${baseUrl}/api/items/${created._id}/receive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(duplicateReceive.status, 400);

    const prematureRelease = await fetch(`${baseUrl}/api/items/${created._id}/release`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({ verifiedIdNumber: 'UTG5002' }),
    });
    assert.equal(prematureRelease.status, 400);

    // 4. Claimant submits claim and ICT officer approves it
    const claimRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantToken}`,
      },
      body: JSON.stringify({
        itemId: created._id,
        proofDescription: 'Contains my green Algorithms notebook with my name inside.',
      }),
    });
    assert.equal(claimRes.status, 201);
    const { claim } = await claimRes.json();

    const approveRes = await fetch(`${baseUrl}/api/claims/${claim._id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Notebook name matched.' }),
    });
    assert.equal(approveRes.status, 200);

    // 5. Stage 2 Handover: Officer must verify claimant ID before release
    const wrongIdRelease = await fetch(`${baseUrl}/api/items/${created._id}/release`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({ verifiedIdNumber: 'WRONG999' }),
    });
    assert.equal(wrongIdRelease.status, 400);

    const lawRelease = await fetch(`${baseUrl}/api/items/${created._id}/release`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lawOfficerToken}`,
      },
      body: JSON.stringify({ verifiedIdNumber: 'UTG5002' }),
    });
    assert.equal(lawRelease.status, 403);

    const releaseRes = await fetch(`${baseUrl}/api/items/${created._id}/release`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({
        verifiedIdNumber: 'utg5002',
        handoverNotes: 'Checked UTG student ID card at collection desk.',
      }),
    });
    assert.equal(releaseRes.status, 200);
    const released = await releaseRes.json();
    assert.equal(released.item.status, 'returned');
    // Stage 1 and Stage 2 records remain cleanly separated
    assert.ok(released.item.finderHandover.receivedAt);
    assert.equal(released.item.finderHandover.intakeNotes, 'Received intact with zipper working.');
    assert.equal(released.item.ownerHandover.verifiedIdNumber, 'UTG5002');
    assert.equal(released.item.ownerHandover.collectedBy._id, claimantUser._id.toString());
    assert.equal(released.item.ownerHandover.handedOverByOfficer.studentOrStaffId, 'STF5001');
    assert.ok(released.item.ownerHandover.returnedAt);

    // 6. Close returned item
    const closeRes = await fetch(`${baseUrl}/api/items/${created._id}/close`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(closeRes.status, 200);
    const closed = await closeRes.json();
    assert.equal(closed.item.status, 'closed');

    // Cannot transition out of closed
    const afterClose = await fetch(`${baseUrl}/api/items/${created._id}/receive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(afterClose.status, 400);
  });

  it('supports admin handover oversight and scoped officer/admin dashboard summaries', async () => {
    // Create items across ICT and Law to verify summary counts & admin oversight
    const ictPendingRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({
        title: 'Found USB-C Hub',
        description: 'Grey USB-C adapter found in ICT room 4.',
        category: 'Electronics',
        reportType: 'found',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Room 4',
        dateOccurred: '2026-12-21T10:00:00.000Z',
      }),
    });
    const { item: ictPendingItem } = await ictPendingRes.json();

    const lawFoundRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({
        title: 'Found Law Casebook',
        description: 'Contract law book found in Law corridor.',
        category: 'Books & Stationery',
        reportType: 'found',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        locationDetails: 'Law Corridor',
        dateOccurred: '2026-12-21T11:00:00.000Z',
      }),
    });
    const { item: lawFoundItem } = await lawFoundRes.json();

    const lostRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantToken}`,
      },
      body: JSON.stringify({
        title: 'Lost Watch',
        description: 'Silver wristwatch lost near ICT stairs.',
        category: 'Clothing & Accessories',
        reportType: 'lost',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Stairs',
        dateOccurred: '2026-12-21T12:00:00.000Z',
      }),
    });
    const { item: lostItem } = await lostRes.json();

    // Admin can oversee and receive Law item directly
    const adminReceive = await fetch(`${baseUrl}/api/items/${lawFoundItem._id}/receive`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ intakeNotes: 'Logged by admin during officer absence.' }),
    });
    assert.equal(adminReceive.status, 200);

    // Submit a pending claim on ictPendingItem
    const pendingClaimRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantToken}`,
      },
      body: JSON.stringify({
        itemId: ictPendingItem._id,
        proofDescription: 'Anker 7-in-1 hub with faint scratch on top.',
      }),
    });
    assert.equal(pendingClaimRes.status, 201);

    // Student cannot access officer or admin summaries
    assert.equal(
      (
        await fetch(`${baseUrl}/api/officer/summary`, {
          headers: { Authorization: `Bearer ${claimantToken}` },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/summary`, {
          headers: { Authorization: `Bearer ${ictOfficerToken}` },
        })
      ).status,
      403
    );

    // ICT officer summary reflects only ICT items & claims
    const ictSummaryRes = await fetch(`${baseUrl}/api/officer/summary`, {
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(ictSummaryRes.status, 200);
    const ictSummaryBody = await ictSummaryRes.json();
    assert.equal(ictSummaryBody.summary.pendingHandovers, 0);
    assert.equal(ictSummaryBody.summary.pendingClaims, 1);
    assert.equal(ictSummaryBody.summary.openLostItems, 1);
    assert.equal(ictSummaryBody.summary.closedItems, 1);
    assert.equal(ictSummaryBody.summary.totalItems, 3);

    // Law officer summary reflects only Law items (1 received)
    const lawSummaryRes = await fetch(`${baseUrl}/api/officer/summary`, {
      headers: { Authorization: `Bearer ${lawOfficerToken}` },
    });
    assert.equal(lawSummaryRes.status, 200);
    const lawSummaryBody = await lawSummaryRes.json();
    assert.equal(lawSummaryBody.summary.receivedItems, 1);
    assert.equal(lawSummaryBody.summary.totalItems, 1);

    // Admin summary reflects all items, claims, campuses, faculties, and users
    const adminSummaryRes = await fetch(`${baseUrl}/api/admin/summary`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminSummaryRes.status, 200);
    const adminSummaryBody = await adminSummaryRes.json();
    assert.equal(adminSummaryBody.summary.totalItems, 4);
    assert.equal(adminSummaryBody.summary.receivedItems, 1);
    assert.equal(adminSummaryBody.summary.pendingClaims, 1);
    assert.equal(adminSummaryBody.summary.totalCampuses, 1);
    assert.equal(adminSummaryBody.summary.totalFaculties, 5);
    assert.equal(adminSummaryBody.summary.totalStudents, 2);
    assert.equal(adminSummaryBody.summary.totalOfficers, 2);

    // Student can close their own lost item
    const closeOwnLost = await fetch(`${baseUrl}/api/items/${lostItem._id}/close`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${claimantToken}` },
    });
    assert.equal(closeOwnLost.status, 200);
  });
});
