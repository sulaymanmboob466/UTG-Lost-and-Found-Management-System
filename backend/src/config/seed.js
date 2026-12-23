import 'dotenv/config';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { CAMPUSES, FACULTIES } from './seedData.js';
import Campus from '../models/Campus.js';
import Faculty from '../models/Faculty.js';
import User from '../models/User.js';

/**
 * Upsert confirmed campuses by unique code so re-running never creates duplicates.
 */
export async function seedCampuses(campuses = CAMPUSES) {
  const campusMap = new Map();

  if (!campuses.length) {
    console.log('Campuses seed skipped: no confirmed campuses configured in seedData.js.');
    return campusMap;
  }

  for (const item of campuses) {
    const code = item.code?.trim().toUpperCase();
    const doc = await Campus.findOneAndUpdate(
      { code },
      {
        $set: {
          name: item.name,
          code,
          address: item.address || '',
          isActive: item.isActive ?? true,
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    campusMap.set(doc.code, doc);
  }

  console.log(`Campuses seeded/verified: ${campusMap.size}`);
  return campusMap;
}

/**
 * Upsert confirmed faculties by unique code and link each faculty to its campus ObjectIds.
 */
export async function seedFaculties(faculties = FACULTIES, campusMap = new Map()) {
  if (!faculties.length) {
    console.log('Faculties seed skipped: no confirmed faculties configured in seedData.js.');
    return 0;
  }

  let count = 0;

  for (const item of faculties) {
    const code = item.code?.trim().toUpperCase();
    const campusCodes = (item.campusCodes || []).map((c) => c.trim().toUpperCase());

    const campusIds = [];
    for (const campusCode of campusCodes) {
      let campusDoc = campusMap.get(campusCode);
      if (!campusDoc) {
        campusDoc = await Campus.findOne({ code: campusCode });
      }
      if (!campusDoc) {
        throw new Error(
          `Cannot link faculty "${code}" to unknown campus code "${campusCode}".`
        );
      }
      campusIds.push(campusDoc._id);
    }

    await Faculty.findOneAndUpdate(
      { code },
      {
        $set: {
          name: item.name,
          code,
          campuses: campusIds,
          officeLocation: item.officeLocation || '',
          isActive: item.isActive ?? true,
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    count += 1;
  }

  console.log(`Faculties seeded/verified: ${count}`);
  return count;
}

/**
 * Upsert the initial system administrator using environment variables only.
 * Password is automatically hashed by the User model pre-save hook (bcryptjs).
 */
export async function seedAdmin() {
  const name = process.env.SEED_ADMIN_NAME?.trim();
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const studentOrStaffId = process.env.SEED_ADMIN_ID?.trim().toUpperCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!name || !email || !studentOrStaffId || !password) {
    console.log(
      'Admin seed skipped: set SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_ID, and SEED_ADMIN_PASSWORD in backend/.env.'
    );
    return null;
  }

  let admin = await User.findOne({ email });
  if (admin) {
    admin.name = name;
    admin.studentOrStaffId = studentOrStaffId;
    admin.password = password;
    admin.role = 'admin';
    admin.isVerified = true;
    admin.isActive = true;
    await admin.save();
  } else {
    admin = await User.create({
      name,
      email,
      studentOrStaffId,
      password,
      role: 'admin',
      isVerified: true,
      isActive: true,
    });
  }

  console.log(`Initial admin seeded/verified (role: ${admin.role})`);
  return admin;
}

export async function runSeed() {
  await connectDB();
  try {
    const campusMap = await seedCampuses(CAMPUSES);
    await seedFaculties(FACULTIES, campusMap);
    await seedAdmin();
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  runSeed()
    .then(() => {
      console.log('Database seed completed.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database seed failed:', error.message);
      process.exit(1);
    });
}
