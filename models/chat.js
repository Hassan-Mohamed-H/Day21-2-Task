
const mongoose = require('mongoose');







const chatSchema = new mongoose.Schema({
    name: { type: String, required: true }, // اسم المحادثة أو اسم الطرف الآخر
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'UsersData' }], // كل من يشارك في الشات
    lastMessage: {
        text: { type: String },
        time: { type: String },
        timestamp: { type: Date }
    },
    isGroup: { type: Boolean, default: false }
}, { timestamps: true });





const Chat = mongoose.model('Chat', chatSchema);
module.exports = { Chat };
