const cron = require('node-cron');
const mongoose = require('mongoose');
const { cleanupExpiredDemoSessions } = require('../utils/demoSeed');

async function runCleanup() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await cleanupExpiredDemoSessions();
  } catch (err) {
    console.error('❌ Demo session cleanup failed:', err.message);
  }
}

// Run every 30 minutes
cron.schedule('*/30 * * * *', runCleanup);

console.log('✅ Demo cleanup cron initialized');

module.exports = { runCleanup };
