const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, default: '' },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, default: '' },
    address: { type: String, default: '' },
    houseNumber: { type: String, default: '' },
    neighborhood: { type: String, default: '' },
    complement: { type: String, default: '' },
    state: { type: String, default: '' },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    role: { type: String, enum: ['user', 'admin', 'wholesale_client'], default: 'user' },
    document: { type: String, default: '' },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);