import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Owner' }
})

const User = mongoose.model('User', userSchema)

export default User
