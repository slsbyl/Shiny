/**
 * Creates the store owner account, or promotes an existing account to owner.
 * Staff roles can no longer be chosen at sign-up, so this is the only way to grant them.
 *
 *   OWNER_EMAIL=me@example.com OWNER_NAME="Shiny Owner" OWNER_PASSWORD='a long password' npm run create-owner
 *
 * OWNER_PASSWORD is only needed when the account does not exist yet.
 */
import { config } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../models/userModel.js';

const { OWNER_EMAIL, OWNER_NAME = 'Shiny Owner', OWNER_PASSWORD } = process.env;

async function main() {
  if (!OWNER_EMAIL) throw new Error('Set OWNER_EMAIL.');
  await connectDatabase(config.databaseUrl);

  const email = OWNER_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'owner';
    await existing.save({ validateBeforeSave: false });
    console.log(`${email} is now an owner.`);
  } else {
    if (!OWNER_PASSWORD || OWNER_PASSWORD.length < 12) throw new Error('Set OWNER_PASSWORD (at least 12 characters).');
    await User.create({ name: OWNER_NAME, email, password: OWNER_PASSWORD, role: 'owner' });
    console.log(`Owner account created for ${email}.`);
  }
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
