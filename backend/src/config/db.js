const mongoose = require('mongoose');
const config = require('./env');

mongoose.set('bufferCommands', false);

const RECONNECT_INTERVAL_MS = 10000;
let listenersRegistered = false;
let reconnectTimer = null;
let isConnecting = false;

const dropLegacyAttendanceIndexes = async (conn) => {
  try {
    const legacyAttendanceIndexes = [
      ['attendancerecords', 'student_1_date_1'],
      ['attendanceregisters', 'class_1_section_1_date_1'],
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

const registerConnectionListeners = (onConnected) => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    console.log(`[Database] MongoDB successfully connected to: ${mongoose.connection.name}`);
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
    console.log('[Database] MongoDB connection re-established');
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

const connectDB = async ({ onConnected } = {}) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (isConnecting) {
    return null;
  }

  isConnecting = true;
  try {
    const options = {
      maxPoolSize: config.isProd ? 50 : 20,
      minPoolSize: config.isProd ? 10 : 2,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      family: 4,
      heartbeatFrequencyMS: 10000,
    };

    registerConnectionListeners(onConnected);

    if (!config.mongodbUri || /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(config.mongodbUri)) {
      throw new Error('MongoDB Atlas MONGODB_URI is required; local MongoDB connections are disabled.');
    }

    const conn = await mongoose.connect(config.mongodbUri, options);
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

module.exports = connectDB;
