import mongoose from 'mongoose';

// Any `$operator` that reaches a query from user input is treated as a literal value.
// Operators written in our own code are wrapped in `mongoose.trusted(...)`.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

export async function connectDatabase(url) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 15000 });
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
