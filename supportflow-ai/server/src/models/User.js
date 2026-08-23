import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      default: null,
    },
    name: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
      type: String,
      enum: ['customer', 'agent', 'admin'],
      default: undefined,
    },
    needsRoleSelection: {
      type: Boolean,
      default: false,
    },
    googleId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    provider: {
      type: String,
      enum: ['email', 'google', 'both'],
      default: 'email',
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    role: this.role,
    provider: this.provider,
    needsRoleSelection: Boolean(this.needsRoleSelection) || !this.role,
  };
};

const User = mongoose.model('User', userSchema);

export default User;
