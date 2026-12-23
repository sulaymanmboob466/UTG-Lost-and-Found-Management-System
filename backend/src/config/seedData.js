/**
 * Confirmed UTG campus and academic units.
 * Seeded idempotently by backend/src/config/seed.js.
 */
export const CAMPUSES = [
  {
    name: 'Faraba Campus',
    code: 'FARABA',
    isActive: true,
  },
];

export const FACULTIES = [
  {
    name: 'Information Technology and Communication',
    code: 'ICT',
    campusCodes: ['FARABA'],
    isActive: true,
  },
  {
    name: 'Faculty of Law',
    code: 'LAW',
    campusCodes: ['FARABA'],
    isActive: true,
  },
  {
    name: 'Business Administration',
    code: 'BPA',
    campusCodes: ['FARABA'],
    isActive: true,
  },
  {
    name: 'School of Arts and Science',
    code: 'SAS',
    campusCodes: ['FARABA'],
    isActive: true,
  },
  {
    name: 'School of Education',
    code: 'EDUCATION',
    campusCodes: ['FARABA'],
    isActive: true,
  },
];
