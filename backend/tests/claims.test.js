import 'dotenv/config';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { CAMPUSES, FACULTIES } from '../src/config/seedData.js';
import { seedCampuses, seedFaculties } from '../src/config/seed.js';
import Faculty from '../src/models/Faculty.js';
import Item from '../src/models/Item.js';
import User from '../src/models/User.js';

function getTestMongoUri() {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error('MONGO_URI must be set in backend/.env to run tests.');
  }
  return uri.replace(/\/utg_lost_and_found(\?|$)/, '/utg_lost_and_found_test_claims$1');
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

describe('Milestone 4: Search, Filtering, Pagination, and Ownership Claims', () => {
  let server;
  let baseUrl;
  let farabaCampus;
  let ictFaculty;
  let lawFaculty;
  let finderUser;
  let student1Token;
  let student2Token;
  let finderToken;
  let ictOfficerToken;
  let lawOfficerToken;
  let adminToken;
  let ictFoundItem;
  let secondIctFoundItem;
  let lostItem;
  let returnedItem;
  let closedItem;

  before(async () => {
    process.env.UTG_EMAIL_DOMAIN = 'utg.edu.gm';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-claims-suite';

    await mongoose.connect(getTestMongoUri());
    await mongoose.connection.dropDatabase();

    const campusMap = await seedCampuses(CAMPUSES);
    await seedFaculties(FACULTIES, campusMap);
    farabaCampus = campusMap.get('FARABA');

    const faculties = await Faculty.find({ campuses: farabaCampus._id });
    ictFaculty = faculties.find((f) => f.code === 'ICT');
    lawFaculty = faculties.find((f) => f.code === 'LAW');

    const [finder, , , , ,] = await User.create([
      {
        name: 'Finder Student',
        email: 'finder4@utg.edu.gm',
        studentOrStaffId: 'UTG4001',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Claimant One',
        email: 'claimant1@utg.edu.gm',
        studentOrStaffId: 'UTG4002',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Claimant Two',
        email: 'claimant2@utg.edu.gm',
        studentOrStaffId: 'UTG4003',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'ICT Officer',
        email: 'ict.officer4@utg.edu.gm',
        studentOrStaffId: 'STF4001',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Law Officer',
        email: 'law.officer4@utg.edu.gm',
        studentOrStaffId: 'STF4002',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Admin User',
        email: 'admin4@utg.edu.gm',
        studentOrStaffId: 'ADM4001',
        password: 'Password123!',
        role: 'admin',
        isVerified: true,
        isActive: true,
      },
    ]);
    finderUser = finder;

    [ictFoundItem, secondIctFoundItem, lostItem, returnedItem, closedItem] = await Item.create([
      {
        title: 'Silver MacBook Charger',
        description: 'USB-C Apple charger found near ICT lab sockets.',
        category: 'Electronics',
        reportType: 'found',
        status: 'received',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Computer Lab 1',
        dateOccurred: new Date('2026-12-10T10:00:00.000Z'),
        reportedBy: finderUser._id,
        finderHandover: { receivedAt: new Date('2026-12-10T12:00:00.000Z') },
      },
      {
        title: 'Blue Casio Calculator',
        description: 'Found on desk in ICT room 2.',
        category: 'Electronics',
        reportType: 'found',
        status: 'reported_found',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Room 2',
        dateOccurred: new Date('2026-12-12T10:00:00.000Z'),
        reportedBy: finderUser._id,
      },
      {
        title: 'Constitutional Law Textbook',
        description: 'Hardcover textbook with handwritten notes inside.',
        category: 'Books & Stationery',
        reportType: 'lost',
        status: 'lost',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        locationDetails: 'Law Moot Court Hall',
        dateOccurred: new Date('2026-12-14T10:00:00.000Z'),
        reportedBy: finderUser._id,
      },
      {
        title: 'Returned Student Wallet',
        description: 'Brown leather wallet already returned to owner.',
        category: 'Bags & Wallets',
        reportType: 'found',
        status: 'returned',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Entrance',
        dateOccurred: new Date('2026-12-05T10:00:00.000Z'),
        reportedBy: finderUser._id,
      },
      {
        title: 'Closed Archive Keys',
        description: 'Old key bunch closed after retention period.',
        category: 'Keys',
        reportType: 'found',
        status: 'closed',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        locationDetails: 'Law Library',
        dateOccurred: new Date('2026-12-01T10:00:00.000Z'),
        reportedBy: finderUser._id,
      },
    ]);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    [finderToken, student1Token, student2Token, ictOfficerToken, lawOfficerToken, adminToken] =
      await Promise.all([
        loginAs(baseUrl, 'finder4@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'claimant1@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'claimant2@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'ict.officer4@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'law.officer4@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'admin4@utg.edu.gm', 'Password123!'),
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

  it('supports keyword search, multi-criteria filtering, and pagination while respecting role scopes', async () => {
    // Search by keyword
    const searchRes = await fetch(`${baseUrl}/api/items?q=MacBook`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.total, 1);
    assert.equal(searchBody.items[0].title, 'Silver MacBook Charger');

    // Filter by reportType, category, campus, faculty, status, and date range
    const filterUrl = new URL(`${baseUrl}/api/items`);
    filterUrl.searchParams.set('reportType', 'found');
    filterUrl.searchParams.set('category', 'Electronics');
    filterUrl.searchParams.set('campus', farabaCampus._id.toString());
    filterUrl.searchParams.set('faculty', ictFaculty._id.toString());
    filterUrl.searchParams.set('from', '2026-12-11');
    filterUrl.searchParams.set('to', '2026-12-13');

    const filterRes = await fetch(filterUrl, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(filterRes.status, 200);
    const filterBody = await filterRes.json();
    assert.equal(filterBody.total, 1);
    assert.equal(filterBody.items[0].title, 'Blue Casio Calculator');

    // Pagination checks (admin sees all 5 items across pages)
    const page1Res = await fetch(`${baseUrl}/api/items?page=1&limit=2`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(page1Res.status, 200);
    const page1 = await page1Res.json();
    assert.equal(page1.total, 5);
    assert.equal(page1.count, 2);
    assert.equal(page1.totalPages, 3);

    const page3Res = await fetch(`${baseUrl}/api/items?page=3&limit=2`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(page3Res.status, 200);
    const page3 = await page3Res.json();
    assert.equal(page3.count, 1);

    // Law officer search remains scoped to Law faculty
    const lawSearchRes = await fetch(`${baseUrl}/api/items?q=MacBook`, {
      headers: { Authorization: `Bearer ${lawOfficerToken}` },
    });
    assert.equal(lawSearchRes.status, 200);
    const lawSearchBody = await lawSearchRes.json();
    assert.equal(lawSearchBody.total, 0);

    // Invalid filter/pagination parameters fail cleanly
    const badStatus = await fetch(`${baseUrl}/api/items?status=invalid_status`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(badStatus.status, 400);

    const badPage = await fetch(`${baseUrl}/api/items?page=0`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(badPage.status, 400);
  });

  it('validates ownership claim rules and prevents duplicate, invalid, or closed-item claims', async () => {
    // Reject short proof description
    const shortProof = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({ itemId: ictFoundItem._id, proofDescription: 'Mine' }),
    });
    assert.equal(shortProof.status, 400);

    // Reject officer submitting a claim
    const officerClaim = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'Officer attempting to submit a student claim.',
      }),
    });
    assert.equal(officerClaim.status, 403);

    // Reject claims on lost, returned, and closed items
    for (const badItem of [lostItem, returnedItem, closedItem]) {
      const res = await fetch(`${baseUrl}/api/claims`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student1Token}`,
        },
        body: JSON.stringify({
          itemId: badItem._id,
          proofDescription: 'I can identify this item by its unique serial sticker.',
        }),
      });
      assert.equal(res.status, 400);
    }

    // Reject finder claiming their own found item
    const selfClaim = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'My charger has a small dent near the plug.',
      }),
    });
    assert.equal(selfClaim.status, 400);

    // Student 1 submits valid claim -> item transitions to claim_pending
    const claim1Res = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'Apple 67W charger with my initials MB scratched near the USB-C port.',
      }),
    });
    assert.equal(claim1Res.status, 201);
    const claim1Body = await claim1Res.json();
    assert.equal(claim1Body.claim.status, 'pending');
    assert.equal(claim1Body.claim.item.status, 'claim_pending');

    // Duplicate pending claim by same student for same item is rejected (409)
    const dupClaim = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'Submitting a duplicate pending claim for the same charger.',
      }),
    });
    assert.equal(dupClaim.status, 409);

    // Student 1 can view their own claims
    const myClaimsRes = await fetch(`${baseUrl}/api/claims/my`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(myClaimsRes.status, 200);
    const myClaimsBody = await myClaimsRes.json();
    assert.equal(myClaimsBody.count, 1);
  });

  it('allows authorized faculty officers to review claims and updates item and competing claim statuses', async () => {
    // Student 2 submits a claim on secondIctFoundItem (which will be rejected)
    const rejectTargetRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        itemId: secondIctFoundItem._id,
        proofDescription: 'Casio calculator with a crack on the bottom-left corner.',
      }),
    });
    assert.equal(rejectTargetRes.status, 201);
    const { claim: rejectTargetClaim } = await rejectTargetRes.json();

    // Student cannot list or review claims
    const studentListClaims = await fetch(`${baseUrl}/api/claims`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(studentListClaims.status, 403);

    // Law officer cannot view or review ICT item's claims
    const lawItemClaims = await fetch(`${baseUrl}/api/items/${secondIctFoundItem._id}/claims`, {
      headers: { Authorization: `Bearer ${lawOfficerToken}` },
    });
    assert.equal(lawItemClaims.status, 403);

    const lawReview = await fetch(`${baseUrl}/api/claims/${rejectTargetClaim._id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lawOfficerToken}`,
      },
      body: JSON.stringify({ decision: 'rejected', reviewNotes: 'Wrong faculty' }),
    });
    assert.equal(lawReview.status, 403);

    // ICT officer rejects claim -> claim becomes rejected and item reverts from claim_pending to reported_found
    const ictRejectRes = await fetch(`${baseUrl}/api/claims/${rejectTargetClaim._id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({
        decision: 'rejected',
        reviewNotes: 'Described crack did not match the found calculator.',
      }),
    });
    assert.equal(ictRejectRes.status, 200);
    const rejectedBody = await ictRejectRes.json();
    assert.equal(rejectedBody.claim.status, 'rejected');
    assert.equal(rejectedBody.claim.item.status, 'reported_found');

    // Now Student 2 also submits a competing pending claim on ictFoundItem (where Student 1 already has a pending claim)
    const competingRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'Charger has a small black tape mark near the adapter brick.',
      }),
    });
    assert.equal(competingRes.status, 201);
    const { claim: competingClaim } = await competingRes.json();

    // ICT officer lists claims for ictFoundItem (sees 2 pending claims)
    const ictClaimsRes = await fetch(`${baseUrl}/api/items/${ictFoundItem._id}/claims`, {
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(ictClaimsRes.status, 200);
    const ictClaimsBody = await ictClaimsRes.json();
    assert.equal(ictClaimsBody.count, 2);

    const student1Claim = ictClaimsBody.claims.find(
      (c) => c.claimant.email === 'claimant1@utg.edu.gm'
    );

    // ICT officer approves Student 1's claim -> item becomes ready_for_collection & Student 2's competing claim is auto-rejected
    const approveRes = await fetch(`${baseUrl}/api/claims/${student1Claim._id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({
        decision: 'approved',
        reviewNotes: 'Initials MB verified on adapter.',
      }),
    });
    assert.equal(approveRes.status, 200);
    const approvedBody = await approveRes.json();
    assert.equal(approvedBody.claim.status, 'approved');
    assert.equal(approvedBody.claim.item.status, 'ready_for_collection');

    const refreshedItem = await Item.findById(ictFoundItem._id);
    assert.equal(refreshedItem.ownerHandover.approvedClaim.toString(), student1Claim._id);

    // Verify competing claim was automatically rejected
    const allClaimsRes = await fetch(`${baseUrl}/api/claims?itemId=${ictFoundItem._id}`, {
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(allClaimsRes.status, 200);
    const allClaimsBody = await allClaimsRes.json();
    const updatedCompeting = allClaimsBody.claims.find((c) => c._id === competingClaim._id);
    assert.equal(updatedCompeting.status, 'rejected');

    // Re-reviewing an already reviewed claim returns 400
    const reReview = await fetch(`${baseUrl}/api/claims/${student1Claim._id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ictOfficerToken}`,
      },
      body: JSON.stringify({ decision: 'rejected' }),
    });
    assert.equal(reReview.status, 400);

    // Submitting a new claim on an item already ready_for_collection returns 400
    const postApprovalClaim = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        itemId: ictFoundItem._id,
        proofDescription: 'Trying to submit another claim after approval.',
      }),
    });
    assert.equal(postApprovalClaim.status, 400);
  });
});
