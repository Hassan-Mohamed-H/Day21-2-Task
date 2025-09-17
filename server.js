// ======== server.js ========
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const session = require("express-session");
const cors = require("cors");
const multer = require("multer");
require("dotenv").config({ path: path.join(__dirname, ".env") });

// ======== Models ========
const { UsersData } = require("./models/users");
const { Chat } = require("./models/chat");
const { Message } = require("./models/message");

// ======== Init App ========
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ======== Middleware ========
app.use(express.json());
app.use(cors());
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 1000 * 60 * 60 }
}));
app.use(express.static(path.join(__dirname, "/public")));

// Multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, './uploads'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// ======== Auth Middleware ========
const checkAuth = (req, res, next) => {
    const token = req.session.token;
    if (!token) return res.status(401).json({ message: "Unauthorized" });
    try {
        const user = jwt.verify(token, process.env.JWT_SECRET);
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ message: "Token expired or invalid" });
    }
};

// ======== Connect DB ========
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
.then(() => console.log("MongoDB connected"))
.catch(err => console.log(err));

// ======== Routes ========
app.get('/', (req, res) => res.sendFile(path.join(__dirname, './views/index.html')));
app.get('/index', (req,res) => res.sendFile(path.join(__dirname, './views/index.html')));
app.get('/register', (req,res) => res.sendFile(path.join(__dirname, 'views', 'register.html')));
app.get('/chat', (req,res) => res.sendFile(path.join(__dirname, './views', 'chat.html')));
app.get('/forgotPassword', (req,res) => res.sendFile(path.join(__dirname, './views', 'forgotPassword.html')));
app.get('/newPassword', (req,res) => res.sendFile(path.join(__dirname, './views', 'newPassword.html')));

// ---- Register ----
app.post("/register", async (req, res) => {
    try {
        const { firstName, lastName, username, email, password } = req.body;
        if (!firstName || !lastName || !username || !email || !password)
            return res.status(400).json({ message: "All fields required" });

        const exists = await UsersData.findOne({ username });
        if (exists) return res.status(400).json({ message: "Username exists" });

        const hash = await bcrypt.hash(password, 10);
        const user = new UsersData({ firstName, lastName, username, email, password: hash });
        await user.save();

        const token = jwt.sign({ _id: user._id, username }, process.env.JWT_SECRET, { expiresIn: "5h" });
        req.session.token = token;
        res.json({ message: "User registered", token });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
});

// ---- Login ----
app.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password)
            return res.status(400).json({ message: "All fields required" });

        const user = await UsersData.findOne({ username });
        if (!user) return res.status(400).json({ message: "User not found" });

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return res.status(400).json({ message: "Invalid password" });

        const token = jwt.sign({ _id: user._id, username }, process.env.JWT_SECRET, { expiresIn: "5h" });
        req.session.token = token;
        res.json({ message: "Login successful", token });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
});

// ---- Logout ----
app.get("/logout", checkAuth, (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ message: "Logout failed" });
        res.json({ message: "Logged out" });
    });
});

// ---- Get current user ----
app.get('/current-user', checkAuth, async (req,res)=>{
    try {
        const user = await UsersData.findById(req.user._id).lean();
        res.json(user);
    } catch(err){ res.status(500).json({ message: "Server error" }); }
});

// ---- Get all users ----
app.get("/users", checkAuth, async (req, res) => {
    try {
        const users = await UsersData.find({}, "username firstName lastName _id").lean();
        res.json(users);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
});

// ---- Get chats ----
app.get("/get-chat", checkAuth, async (req, res) => {
    try {
        const userId = req.user._id;
        const chats = await Chat.find({ participants: userId })
            .populate('participants', 'username firstName lastName avatar')
            .sort({ 'lastMessage.timestamp': -1 })
            .lean();

        for (let chat of chats) {
            const lastMsg = await Message.findOne({ chat: chat._id }).sort({ timestamp: -1 }).lean();
            if (lastMsg) {
                chat.last = {
                    text: lastMsg.text || (lastMsg.file ? `📎 ${lastMsg.file}` : ''),
                    time: lastMsg.time,
                    timestamp: lastMsg.timestamp
                };
            } else chat.last = { text:'', time:'', timestamp:Date.now() };
        }
        res.json(chats);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
});

// ---- Create new chat ----
// ---- Create or get chat with a user ----
app.post("/create-chat", checkAuth, async (req, res) => {
    try {
        const userId = req.user._id;
        const { participantId } = req.body;
        if (!participantId) return res.status(400).json({ message: "Participant ID required" });

        // تحقق لو فيه محادثة موجودة بين المستخدم الحالي والمشارك
        let chat = await Chat.findOne({
            participants: { $all: [userId, participantId] },
            $expr: { $eq: [ { $size: "$participants" }, 2 ] } // للتأكد من محادثة ثنائية فقط
        }).populate('participants', 'firstName lastName username avatar').lean();

        if (!chat) {
            // إنشاء محادثة جديدة
            const newChat = new Chat({
                participants: [userId, participantId],
                lastMessage: { text: '', time: '', timestamp: Date.now() }
            });
            await newChat.save();
            chat = await Chat.findById(newChat._id)
                .populate('participants', 'firstName lastName username avatar')
                .lean();
        }

        // جلب آخر 50 رسالة
        const messages = await Message.find({ chat: chat._id }).sort({ timestamp: 1 }).lean();
        chat.messages = messages.map(m => ({
            id: m._id,
            fromMe: m.sender.toString() === userId.toString(),
            text: m.text || (m.file ? `📎 ${m.file}` : ''),
            time: m.time
        }));

        res.json(chat);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
});


// ---- Send message ----
app.post("/send-message", checkAuth, async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId, text } = req.body;
        if(!chatId || !text) return res.status(400).json({ message:'Message required' });

        const now = new Date();
        const msg = new Message({
            chat: chatId,
            sender: userId,
            text,
            time: now.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}),
            timestamp: now
        });
        await msg.save();
        await Chat.findByIdAndUpdate(chatId, { lastMessage: { text, time: msg.time, timestamp: now } });

        const chat = await Chat.findById(chatId).lean();
        chat.participants.forEach(p=>{
            if(p.toString() !== userId.toString())
                io.to(p.toString()).emit('private-message', { from: req.user.username, message: text });
        });

        res.json({ message: "Message sent" });
    } catch(err){ console.error(err); res.status(500).json({ message:"Server error" }); }
});

// ---- Upload file ----
app.post("/upload", checkAuth, upload.single('file'), async (req, res) => {
    try {
        const { chatId } = req.body;
        if(!req.file || !chatId) return res.status(400).json({ message:"File or chatId missing" });

        const now = new Date();
        const msg = new Message({
            chat: chatId,
            sender: req.user._id,
            file: req.file.filename,
            text: `📎 ${req.file.originalname}`,
            time: now.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}),
            timestamp: now
        });
        await msg.save();
        await Chat.findByIdAndUpdate(chatId, { lastMessage: { text: msg.text, time: msg.time, timestamp: now } });

        const chat = await Chat.findById(chatId).lean();
        chat.participants.forEach(p=>{
            if(p.toString() !== req.user._id.toString())
                io.to(p.toString()).emit('private-message', { from: req.user.username, message: msg.text });
        });

        res.json({ message:"File uploaded", file: req.file.filename });
    } catch(err){ console.error(err); res.status(500).json({ message:"Server error" }); }
});

// ---- 404 ----
app.all(/.*/, (req,res)=> res.status(404).json({ message:"Not found" }));

// ======== Socket.io ========
io.on("connection", socket => {
    socket.on("register", userId => { socket.join(userId); });
    socket.on("disconnect", () => console.log("User disconnected"));
});

// ======== Start Server ========
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
