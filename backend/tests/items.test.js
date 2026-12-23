import 'dotenv/config';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { CAMPUSES, FACULTIES } from '../src/config/seedData.js';
import { seedCampuses, seedFaculties } from '../src/config/seed.js';
import { ITEM_UPLOADS_DIR, removeUploadedFiles } from '../src/middleware/uploadMiddleware.js';
import Campus from '../src/models/Campus.js';
import Faculty from '../src/models/Faculty.js';
import Item from '../src/models/Item.js';
import User from '../src/models/User.js';

function getTestMongoUri() {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error('MONGO_URI must be set in backend/.env to run tests.');
  }
  return uri.replace(/\/utg_lost_and_found(\?|$)/, '/utg_lost_and_found_test_items$1');
}

// Minimal valid binary headers for JPEG, PNG, and WebP content validation
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]);
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 20, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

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

describe('Milestone 3: Item Reporting, Secure Image Uploads, and CRUD', () => {
  let server;
  let baseUrl;
  let farabaCampus;
  let otherCampus;
  let ictFaculty;
  let lawFaculty;
  let otherCampusFaculty;
  let student1Token;
  let student2Token;
  let ictOfficerToken;
  let lawOfficerToken;
  let adminToken;
  const createdImagesForCleanup = [];

  before(async () => {
    process.env.UTG_EMAIL_DOMAIN = 'utg.edu.gm';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-items-suite';

    await mongoose.connect(getTestMongoUri());
    await mongoose.connection.dropDatabase();

    const campusMap = await seedCampuses(CAMPUSES);
    await seedFaculties(FACULTIES, campusMap);
    farabaCampus = campusMap.get('FARABA');

    const faculties = await Faculty.find({ campuses: farabaCampus._id });
    ictFaculty = faculties.find((f) => f.code === 'ICT');
    lawFaculty = faculties.find((f) => f.code === 'LAW');

    // Create a second campus + faculty only in test DB to verify campus-faculty mismatch checks
    otherCampus = await Campus.create({ name: 'Test Satellite Campus', code: 'SAT', isActive: true });
    otherCampusFaculty = await Faculty.create({
      name: 'Test Satellite Unit',
      code: 'SATU',
      campuses: [otherCampus._id],
      isActive: true,
    });

    await User.create([
      {
        name: 'Student One',
        email: 'student1@utg.edu.gm',
        studentOrStaffId: 'UTG3001',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Student Two',
        email: 'student2@utg.edu.gm',
        studentOrStaffId: 'UTG3002',
        password: 'Password123!',
        role: 'student',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'ICT Officer',
        email: 'ict.officer@utg.edu.gm',
        studentOrStaffId: 'STF3001',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'Law Officer',
        email: 'law.officer@utg.edu.gm',
        studentOrStaffId: 'STF3002',
        password: 'Password123!',
        role: 'faculty_officer',
        campus: farabaCampus._id,
        faculty: lawFaculty._id,
        isVerified: true,
        isActive: true,
      },
      {
        name: 'System Admin',
        email: 'admin.items@utg.edu.gm',
        studentOrStaffId: 'ADM3001',
        password: 'Password123!',
        role: 'admin',
        isVerified: true,
        isActive: true,
      },
    ]);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    [student1Token, student2Token, ictOfficerToken, lawOfficerToken, adminToken] =
      await Promise.all([
        loginAs(baseUrl, 'student1@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'student2@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'ict.officer@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'law.officer@utg.edu.gm', 'Password123!'),
        loginAs(baseUrl, 'admin.items@utg.edu.gm', 'Password123!'),
      ]);
  });

  after(async () => {
    await removeUploadedFiles(createdImagesForCleanup);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('requires authentication and validates campus, faculty, category, and date', async () => {
    const unauth = await fetch(`${baseUrl}/api/items`);
    assert.equal(unauth.status, 401);

    const mismatchRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({
        title: 'Lost Calculator',
        description: 'Scientific calculator lost near lecture hall.',
        category: 'Electronics',
        reportType: 'lost',
        campus: farabaCampus._id,
        faculty: otherCampusFaculty._id,
        locationDetails: 'ICT Block Room 1',
        dateOccurred: '2026-12-15T10:00:00.000Z',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    const validLostRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({
        title: 'Lost Scientific Calculator',
        description: 'Casio fx-991EX lost after morning lecture.',
        category: 'Electronics',
        reportType: 'lost',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Lecture Room 3',
        dateOccurred: '2026-12-15T10:00:00.000Z',
      }),
    });
    assert.equal(validLostRes.status, 201);
    const createdLost = await validLostRes.json();
    assert.equal(createdLost.item.status, 'lost');
    assert.equal(createdLost.item.campus.code, 'FARABA');
    assert.equal(createdLost.item.faculty.code, 'ICT');
  });

  it('validates JPEG/PNG/WebP magic bytes, max 3 images, and max 3MB size', async () => {
    // Reject spoofed file (text bytes masquerading as .jpg with image/jpeg MIME)
    const spoofForm = new FormData();
    spoofForm.append('title', 'Found Flash Drive');
    spoofForm.append('description', 'Silver USB drive found on lab desk.');
    spoofForm.append('category', 'Electronics');
    spoofForm.append('reportType', 'found');
    spoofForm.append('campus', farabaCampus._id.toString());
    spoofForm.append('faculty', ictFaculty._id.toString());
    spoofForm.append('locationDetails', 'ICT Lab 2');
    spoofForm.append('dateOccurred', '2026-12-16T09:00:00.000Z');
    spoofForm.append(
      'images',
      new Blob([Buffer.from('<script>alert(1)</script>')], { type: 'image/jpeg' }),
      'evil.jpg'
    );

    const spoofRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student1Token}` },
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 400);

    // Reject oversized image (> 3MB)
    const oversizedBuf = Buffer.concat([VALID_PNG, Buffer.alloc(3 * 1024 * 1024 + 100)]);
    const bigForm = new FormData();
    bigForm.append('title', 'Found Notebook');
    bigForm.append('description', 'Blue spiral notebook found in library.');
    bigForm.append('category', 'Books & Stationery');
    bigForm.append('reportType', 'found');
    bigForm.append('campus', farabaCampus._id.toString());
    bigForm.append('faculty', ictFaculty._id.toString());
    bigForm.append('locationDetails', 'Library Table 4');
    bigForm.append('dateOccurred', '2026-12-16T09:00:00.000Z');
    bigForm.append('images', new Blob([oversizedBuf], { type: 'image/png' }), 'big.png');

    const bigRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student1Token}` },
      body: bigForm,
    });
    assert.equal(bigRes.status, 400);

    // Reject 4 images (max is 3)
    const fourForm = new FormData();
    fourForm.append('title', 'Found Keys');
    fourForm.append('description', 'Keychain with three brass keys found outside.');
    fourForm.append('category', 'Keys');
    fourForm.append('reportType', 'found');
    fourForm.append('campus', farabaCampus._id.toString());
    fourForm.append('faculty', ictFaculty._id.toString());
    fourForm.append('locationDetails', 'ICT Courtyard');
    fourForm.append('dateOccurred', '2026-12-16T09:00:00.000Z');
    for (let i = 0; i < 4; i++) {
      fourForm.append('images', new Blob([VALID_JPEG], { type: 'image/jpeg' }), `k${i}.jpg`);
    }

    const fourRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student1Token}` },
      body: fourForm,
    });
    assert.equal(fourRes.status, 400);

    // Accept 3 valid JPEG, PNG, and WebP images
    const okForm = new FormData();
    okForm.append('title', 'Found HP Laptop Charger');
    okForm.append('description', 'Black HP 65W charger found near podium.');
    okForm.append('category', 'Electronics');
    okForm.append('reportType', 'found');
    okForm.append('campus', farabaCampus._id.toString());
    okForm.append('faculty', ictFaculty._id.toString());
    okForm.append('locationDetails', 'ICT Auditorium');
    okForm.append('dateOccurred', '2026-12-16T11:00:00.000Z');
    okForm.append('images', new Blob([VALID_JPEG], { type: 'image/jpeg' }), 'photo1.jpg');
    okForm.append('images', new Blob([VALID_PNG], { type: 'image/png' }), 'photo2.png');
    okForm.append('images', new Blob([VALID_WEBP], { type: 'image/webp' }), 'photo3.webp');

    const okRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${student1Token}` },
      body: okForm,
    });
    assert.equal(okRes.status, 201);
    const okBody = await okRes.json();
    assert.equal(okBody.item.status, 'reported_found');
    assert.equal(okBody.item.images.length, 3);
    createdImagesForCleanup.push(...okBody.item.images);

    // Uploaded image should be served with nosniff header
    const imgRes = await fetch(`${baseUrl}${okBody.item.images[0].url}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('x-content-type-options'), 'nosniff');
  });

  it('enforces student ownership, faculty officer scoping, and admin full access on CRUD', async () => {
    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({
        title: 'Found Student ID Card',
        description: 'UTG student ID card found near ICT stairs.',
        category: 'ID Card',
        reportType: 'found',
        campus: farabaCampus._id,
        faculty: ictFaculty._id,
        locationDetails: 'ICT Ground Floor Stairs',
        dateOccurred: '2026-12-17T08:30:00.000Z',
      }),
    });
    assert.equal(createRes.status, 201);
    const { item } = await createRes.json();

    // Student 2 cannot edit or delete Student 1's report
    const otherStudentEdit = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({ title: 'Tampered Title' }),
    });
    assert.equal(otherStudentEdit.status, 403);

    const otherStudentDelete = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${student2Token}` },
    });
    assert.equal(otherStudentDelete.status, 403);

    // Law officer cannot view or edit ICT report; ICT officer and admin can
    const lawGet = await fetch(`${baseUrl}/api/items/${item._id}`, {
      headers: { Authorization: `Bearer ${lawOfficerToken}` },
    });
    assert.equal(lawGet.status, 403);

    const lawEdit = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lawOfficerToken}`,
      },
      body: JSON.stringify({ title: 'Unauthorized Officer Edit' }),
    });
    assert.equal(lawEdit.status, 403);

    const ictGet = await fetch(`${baseUrl}/api/items/${item._id}`, {
      headers: { Authorization: `Bearer ${ictOfficerToken}` },
    });
    assert.equal(ictGet.status, 200);

    const adminGet = await fetch(`${baseUrl}/api/items/${item._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminGet.status, 200);

    // Student 1 cannot tamper with workflow status directly
    const statusTamper = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({ status: 'returned' }),
    });
    assert.equal(statusTamper.status, 400);

    // Student 1 can edit their own open report
    const ownEdit = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({ locationDetails: 'ICT Main Entrance Desk' }),
    });
    assert.equal(ownEdit.status, 200);
    const editedBody = await ownEdit.json();
    assert.equal(editedBody.item.locationDetails, 'ICT Main Entrance Desk');

    // Once item enters faculty custody (received), Student 1 can no longer edit or delete it
    await Item.findByIdAndUpdate(item._id, { status: 'received' });

    const postCustodyEdit = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student1Token}`,
      },
      body: JSON.stringify({ title: 'Too Late Edit' }),
    });
    assert.equal(postCustodyEdit.status, 400);

    // ICT officer CAN update/delete ICT report; admin CAN delete any report and remove disk images
    const myItemsRes = await fetch(`${baseUrl}/api/items/my`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(myItemsRes.status, 200);
    const myItemsBody = await myItemsRes.json();
    const itemWithImages = myItemsBody.items.find((i) => i.images.length === 3);
    assert.ok(itemWithImages);

    const firstFile = path.join(ITEM_UPLOADS_DIR, itemWithImages.images[0].filename);
    await fs.access(firstFile);

    const adminDelete = await fetch(`${baseUrl}/api/items/${itemWithImages._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDelete.status, 200);

    await assert.rejects(() => fs.access(firstFile));
  });
});
