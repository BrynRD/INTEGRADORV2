// Run once: node scripts/hash-passwords.js
// Updates all plain-text passwords in the users table to bcrypt hashes.

require('dotenv').config();
const bcrypt    = require('bcryptjs');
const sequelize = require('../src/config/database');
const User      = require('../src/models/User');

const PLAIN_PASSWORD = '123456';
const SALT_ROUNDS    = 10;

async function run() {
  try {
    await sequelize.authenticate();
    console.log('[DB] Connected');

    const users = await User.scope('withPassword').findAll();
    console.log(`Found ${users.length} user(s)`);

    for (const user of users) {
      const isAlreadyHashed = user.passwordHash && user.passwordHash.startsWith('$2');
      if (isAlreadyHashed) {
        console.log(`  SKIP  ${user.email} — already hashed`);
        continue;
      }

      const hash = await bcrypt.hash(PLAIN_PASSWORD, SALT_ROUNDS);
      await user.update({ passwordHash: hash });
      console.log(`  DONE  ${user.email} — password set to bcrypt hash of "${PLAIN_PASSWORD}"`);
    }

    console.log('\nDone. Restart the server and try logging in with password: 123456');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await sequelize.close();
  }
}

run();
