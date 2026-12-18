/**
 * MongoDB Sharding Initialization Script for Sri Vidya School EMS
 *
 * Run via mongos:
 *   mongosh "<MONGOS_URI>" --file backend/scripts/shard-collections.js
 */

const DB_NAME = typeof process !== 'undefined' && process.env && process.env.MONGO_INITDB_DATABASE
  ? process.env.MONGO_INITDB_DATABASE
  : 'srividya_school_db';

const schoolDb = db.getSiblingDB(DB_NAME);

print(`[Sharding] Enabling sharding on database: ${DB_NAME}`);
sh.enableSharding(DB_NAME);

const shardedCollections = [
  {
    collection: 'students',
    shardKey: { schoolId: 1, admissionNo: 1 },
    unique: true,
  },
  {
    collection: 'teachers',
    shardKey: { schoolId: 1, employeeId: 1 },
    unique: true,
  },
  {
    collection: 'attendancerecords',
    shardKey: { schoolId: 1, academicYear: 1, student: 1 },
    unique: false,
  },
  {
    collection: 'attendanceregisters',
    shardKey: { schoolId: 1, academicYear: 1, class: 1 },
    unique: false,
  },
  {
    collection: 'exammarks',
    shardKey: { schoolId: 1, academicYear: 1, student: 1 },
    unique: false,
  },
  {
    collection: 'reportcards',
    shardKey: { schoolId: 1, academicYear: 1, student: 1 },
    unique: false,
  },
  {
    collection: 'studentdocuments',
    shardKey: { schoolId: 1, academicYear: 1, student: 1 },
    unique: false,
  },
  {
    collection: 'fees',
    shardKey: { schoolId: 1, academicYear: 1, student: 1 },
    unique: false,
  },
  {
    collection: 'payments',
    shardKey: { schoolId: 1, orderId: 1 },
    unique: true,
  },
  {
    collection: 'admissions',
    shardKey: { schoolId: 1, academicYear: 1, applicationNumber: 1 },
    unique: true,
  },
  {
    collection: 'analyticsevents',
    shardKey: { _id: 'hashed' },
    unique: false,
  },
];

for (const cfg of shardedCollections) {
  const ns = `${DB_NAME}.${cfg.collection}`;
  try {
    schoolDb.getCollection(cfg.collection).createIndex(
      cfg.shardKey,
      cfg.unique ? { unique: true } : {}
    );
    sh.shardCollection(ns, cfg.shardKey, cfg.unique);
    print(`[Sharding] Sharded ${ns} on ${JSON.stringify(cfg.shardKey)}`);
  } catch (err) {
    if (String(err.message).includes('already sharded')) {
      print(`[Sharding] ${ns} is already sharded.`);
    } else {
      print(`[Sharding Warning] ${ns}: ${err.message}`);
    }
  }
}

print('[Sharding] Current cluster status:');
sh.status();
