require('dotenv').config();
const mongoose = require('mongoose');

/**
 * Test MongoDB Atlas connection in isolation.
 * Run: node scripts/test-connection.js
 */
async function testConnection() {
  console.log('🔍 Testing MongoDB connection...\n');

  const uri = process.env.MONGODB_URI;

  // 1. Check env variable exists
  if (!uri) {
    console.error('❌ MONGODB_URI not set in .env');
    console.error('   Create backend/.env with: MONGODB_URI=mongodb+srv://...');
    process.exit(1);
  }

  // 2. Show URI with masked password
  const maskedUri = uri.replace(/:[^:@]*@/, ':****@');
  console.log(`📡 URI: ${maskedUri}\n`);

  // 3. Attempt connection
  try {
    console.log('⏳ Connecting (timeout: 10s)...');
    const startTime = Date.now();

    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    const duration = Date.now() - startTime;

    console.log('\n✅ Connected successfully!');
    console.log(`   ⏱️  Time: ${duration}ms`);
    console.log(`   🖥️  Host: ${conn.connection.host}`);
    console.log(`   📊 Database: ${conn.connection.name}`);
    console.log(`   🔢 Port: ${conn.connection.port}`);

    // 4. List existing collections
    const collections = await conn.connection.db
      .listCollections()
      .toArray();

    if (collections.length === 0) {
      console.log('\n📁 Collections: (none yet — database is empty)');
    } else {
      console.log(`\n📁 Collections (${collections.length}):`);
      for (const col of collections) {
        const count = await conn.connection.db
          .collection(col.name)
          .countDocuments();
        console.log(`   • ${col.name} (${count} documents)`);
      }
    }

    // 5. Show MongoDB version
    const admin = conn.connection.db.admin();
    const info = await admin.serverInfo();
    console.log(`\n🔧 MongoDB version: ${info.version}`);

    console.log('\n✅ All checks passed.\n');

    // 6. Disconnect cleanly
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Connection failed!\n');
    console.error(`   Error: ${error.message}\n`);

    // Provide helpful troubleshooting hints
    if (error.message.includes('Authentication failed')) {
      console.error('💡 Hint: Wrong username or password');
      console.error('   → Check MONGODB_URI in .env');
      console.error('   → Verify credentials in Atlas → Database Access\n');
    } else if (error.message.includes('ENOTFOUND')) {
      console.error('💡 Hint: Wrong cluster hostname');
      console.error('   → Recopy connection string from Atlas\n');
    } else if (error.message.includes('timeout') || error.message.includes('Server selection')) {
      console.error('💡 Hint: Network / IP whitelist issue');
      console.error('   → Check Atlas → Network Access');
      console.error('   → Add 0.0.0.0/0 to allow all IPs\n');
    } else if (error.message.includes('ECONNREFUSED')) {
      console.error('💡 Hint: Cluster might be paused');
      console.error('   → Go to Atlas → Database → Resume cluster\n');
    }

    process.exit(1);
  }
}

testConnection();