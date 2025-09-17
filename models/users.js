const mongoose = require('mongoose');






const userSchema = new mongoose.Schema({
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    avatar: { type: String, default: '' },
    lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });

const UsersData = mongoose.model('UsersData', userSchema);
module.exports = { UsersData };
