const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const mongodbUri = (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
if (!mongodbUri) {
  throw new Error('[Config] MONGODB_URI is required and must point to MongoDB Atlas.');
}
const isTestEnv = (process.env.NODE_ENV || '').toLowerCase() === 'test';
const isProdEnv = (process.env.NODE_ENV || '').toLowerCase() === 'production';
const allowLocalCluster = process.env.ALLOW_LOCAL_CLUSTER === 'true';

if (
  isProdEnv &&
  !isTestEnv &&
  !allowLocalCluster &&
  (/^(mongodb(\+srv)?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/i.test(mongodbUri) ||
    /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(mongodbUri))
) {
  throw new Error(
    '[Config] Standalone local MongoDB (localhost / 127.0.0.1) is disabled in production. Configure MONGODB_URI for MongoDB Atlas or a Sharded Cluster.'
  );
}

const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: isProdEnv,
  mongodbUri,
  db: {
    schoolId: process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
    allowLocalCluster,
    maxPoolSize: parseInt(process.env.MONGO_MAX_POOL_SIZE || (isProdEnv ? '100' : '25'), 10),
    minPoolSize: parseInt(process.env.MONGO_MIN_POOL_SIZE || (isProdEnv ? '15' : '5'), 10),
    maxIdleTimeMS: parseInt(process.env.MONGO_MAX_IDLE_TIME_MS || '30000', 10),
    waitQueueTimeoutMS: parseInt(process.env.MONGO_WAIT_QUEUE_TIMEOUT_MS || '10000', 10),
    serverSelectionTimeoutMS: parseInt(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || '10000', 10),
    socketTimeoutMS: parseInt(process.env.MONGO_SOCKET_TIMEOUT_MS || '45000', 10),
    connectTimeoutMS: parseInt(process.env.MONGO_CONNECT_TIMEOUT_MS || '10000', 10),
    heartbeatFrequencyMS: parseInt(process.env.MONGO_HEARTBEAT_FREQUENCY_MS || '5000', 10),
    wTimeoutMS: parseInt(process.env.MONGO_WTIMEOUT_MS || '10000', 10),
  },
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5000,http://127.0.0.1:5000,http://localhost:8080,https://school-website-root-nex.vercel.app')
    .split(',')
    .map(origin => origin.trim()),
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_jwt_fallback_secret_key_2026',
    expire: process.env.JWT_EXPIRE || '2h',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_jwt_refresh_fallback_secret_2026',
    refreshExpire: process.env.JWT_REFRESH_EXPIRE || '7d',
  },
  paymentSecret: process.env.PAYMENT_SECRET || 'srividya_payment_gateway_hmac_secret_2026',
};

module.exports = config;
