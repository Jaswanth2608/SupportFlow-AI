import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not configured in .env');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    const safe = String(error.message || error).replace(/\/\/([^@/?#]+)@/g, '//***@');
    console.error('❌ MongoDB connection failed:', safe);
    process.exit(1);
  }
};

export default connectDB;