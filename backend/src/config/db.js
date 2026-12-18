const mongoose = require('mongoose');
const config = require('./env');

mongoose.set('bufferCommands', false);

const RECONNECT_INTERVAL_MS = 10000;
let listenersRegistered = false;
let topologyListenersRegistered = false;
let reconnectTimer = null;
let isConnecting = false;

const dropLegacyAttendanceIndexes = async (conn) => {
  try {
    const legacyAttendanceIndexes = [
      ['attendancerecords', 'student_1_date_1'],
      ['attendancerecords', 'student_1_date_1_session_1'],
      ['attendanceregisters', 'class_1_section_1_date_1'],
      ['attendanceregisters', 'class_1_section_1_date_1_session_1'],
      ['exammarks', 'exam_1_student_1'],
      ['examschedules', 'exam_1_class_1_subject_1'],
      ['reportcards', 'student_1_exam_1_version_1'],
      ['reportcards', 'reportCardNumber_1'],
      ['students', 'admissionNo_1'],
      ['teachers', 'employeeId_1'],
      ['payments', 'orderId_1'],
      ['admissions', 'applicationNumber_1'],
    ];
    for (const [colName, idxName] of legacyAttendanceIndexes) {
      const col = conn.connection.db.collection(colName);
      const exists = await col.indexExists(idxName).catch(() => false);
      if (exists) {
        await col.dropIndex(idxName);
        console.log(`[Database] Dropped legacy index ${colName}.${idxName}`);
      }
    }
  } catch (idxErr) {
    console.warn(`[Database] Legacy index check skipped: ${idxErr.message}`);
  }
};

const registerTopologyListeners = (conn) => {
  if (topologyListenersRegistered) return;
  try {
    const client = conn && conn.connection && typeof conn.connection.getClient === 'function'
      ? conn.connection.getClient()
      : null;

    if (!client || typeof client.on !== 'function') return;
    topologyListenersRegistered = true;

    client.on('topologyDescriptionChanged', (event) => {
      const prevType = event.previousDescription && event.previousDescription.type;
      const nextType = event.newDescription && event.newDescription.type;
      if (prevType !== nextType) {
        console.log(`[Database Topology] Topology transitioned: ${prevType || 'Unknown'} -> ${nextType}`);
      }
    });

    client.on('serverDescriptionChanged', (event) => {
      const prevType = event.previousDescription && event.previousDescription.type;
      const nextType = event.newDescription && event.newDescription.type;
      if (prevType !== nextType) {
        console.log(
          `[Database Failover] Node ${event.address} state changed: ${prevType || 'Unknown'} -> ${nextType}`
        );
      }
    });
  } catch (err) {
    console.warn(`[Database Topology] Could not attach topology listeners: ${err.message}`);
  }
};

const registerConnectionListeners = (onConnected) => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    console.log(`[Database] MongoDB connected to: ${mongoose.connection.name} (readPreference=primary, w=majority)`);
  });

  mongoose.connection.on('error', (err) => {
    console.error(`[Database Error] MongoDB connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[Database] MongoDB connection lost. Scheduling automatic reconnection...');
    scheduleReconnect(onConnected);
  });

  mongoose.connection.on('reconnected', () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    console.log('[Database] MongoDB connection re-established (automatic failover recovery complete)');
  });
};

const scheduleReconnect = (onConnected) => {
  if (reconnectTimer || mongoose.connection.readyState === 1 || isConnecting) return;
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (mongoose.connection.readyState !== 1) {
      await connectDB({ onConnected });
    }
  }, RECONNECT_INTERVAL_MS);
  if (typeof reconnectTimer.unref === 'function') {
    reconnectTimer.unref();
  }
};

const buildConnectionOptions = () => {
  const dbCfg = config.db || {};
  return {
    // Connection Pooling for Web ERP + Mobile App concurrent traffic
    maxPoolSize: dbCfg.maxPoolSize || (config.isProd ? 100 : 25),
    minPoolSize: dbCfg.minPoolSize || (config.isProd ? 15 : 5),
    maxIdleTimeMS: dbCfg.maxIdleTimeMS || 30000,
    waitQueueTimeoutMS: dbCfg.waitQueueTimeoutMS || 10000,

    // Failover & Socket Timeouts
    serverSelectionTimeoutMS: dbCfg.serverSelectionTimeoutMS || 10000,
    socketTimeoutMS: dbCfg.socketTimeoutMS || 45000,
    connectTimeoutMS: dbCfg.connectTimeoutMS || 10000,
    heartbeatFrequencyMS: dbCfg.heartbeatFrequencyMS || 5000,
    family: 4,

    // Replica Set & Sharded Cluster Write/Read Safety
    writeConcern: {
      w: 'majority',
      j: true,
      wtimeout: dbCfg.wTimeoutMS || 10000,
    },
    retryWrites: true,
    retryReads: true,
    readPreference: 'primary',
    readConcern: { level: 'majority' },
  };
};

const connectDB = async ({ onConnected } = {}) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (isConnecting) {
    return null;
  }

  isConnecting = true;
  try {
    const options = buildConnectionOptions();

    registerConnectionListeners(onConnected);

    if (!config.mongodbUri) {
      throw new Error('MONGODB_URI is required.');
    }

    if (
      config.isProd &&
      !config.db.allowLocalCluster &&
      /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(config.mongodbUri)
    ) {
      throw new Error(
        'Production MONGODB_URI must point to MongoDB Atlas or a Sharded Cluster (localhost is disabled).'
      );
    }

    const conn = await mongoose.connect(config.mongodbUri, options);
    registerTopologyListeners(conn);
    await dropLegacyAttendanceIndexes(conn);

    if (typeof onConnected === 'function') {
      await onConnected(conn);
    }

    return conn;
  } catch (error) {
    console.error(`[Database Error] Could not connect to MongoDB: ${error.message}`);
    if (config.isProd && process.env.STRICT_DB === 'true') {
      console.error('[Database Fatal] Strict production mode enabled. Halting process.');
      process.exit(1);
    } else {
      console.warn(`[Database] MongoDB unavailable; retrying automatically every ${RECONNECT_INTERVAL_MS / 1000}s...`);
      scheduleReconnect(onConnected);
    }
    return null;
  } finally {
    isConnecting = false;
  }
};

const closeDB = async () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close(false);
    console.log('[Database] MongoDB connection closed cleanly.');
  }
};

const getClusterStatus = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { connected: false, readyState: mongoose.connection.readyState };
  }
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    return {
      connected: true,
      readyState: mongoose.connection.readyState,
      isMongos: hello.msg === 'isdbgrid',
      setName: hello.setName || null,
      isWritablePrimary: Boolean(hello.isWritablePrimary),
      hosts: hello.hosts || [],
      me: hello.me || null,
    };
  } catch (err) {
    return {
      connected: true,
      readyState: mongoose.connection.readyState,
      error: err.message,
    };
  }
};

connectDB.buildConnectionOptions = buildConnectionOptions;
connectDB.closeDB = closeDB;
connectDB.getClusterStatus = getClusterStatus;

module.exports = connectDB;
