// ===== بيانات المستخدم الحالي =====
let currentUser = null;

// ===== بيانات المحادثات =====
let chats = [];
let activeId = null;

// ===== عناصر DOM =====
const chatsList = document.getElementById('chatsList');
const messagesEl = document.getElementById('messages');
const messagesWrap = document.getElementById('messagesWrap');
const chatTitle = document.getElementById('chatTitle');
const chatSubtitle = document.getElementById('chatSubtitle');
const chatAvatar = document.getElementById('chatAvatar');
const searchInput = document.getElementById('searchInput');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const usersList = document.getElementById('usersList');

// ===== دالة جلب بيانات المستخدم الحالي =====
async function fetchCurrentUser() {
    try {
        const response = await fetch('/current-user', {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            }
        });
        
        if (response.ok) {
            currentUser = await response.json();
            // تحديث واجهة المستخدم ببيانات المستخدم الحالي
            document.getElementById('myAvatar').textContent = 
                (currentUser.firstName?.charAt(0) || '') + (currentUser.lastName?.charAt(0) || '') || 'U';
            document.getElementById('myName').textContent = 
                `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.username;
        }
    } catch (error) {
        console.error('Error fetching current user:', error);
    }
}

// ===== دالة جلب المحادثات من قاعدة البيانات =====
async function fetchChatsFromDB() {
    try {
        const response = await fetch('/get-chat', {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            }
        });
        
        if (response.ok) {
            const dbChats = await response.json();
            
            // تحويل بيانات المحادثات من قاعدة البيانات إلى التنسيق المطلوب
            chats = dbChats.map(chat => {
                // استخراج اسم المحادثة والصورة الرمزية
                let chatName = '';
                let chatAvatarText = '';
                
                if (chat.participants && chat.participants.length > 0) {
                    if (chat.participants.length === 2) {
                        // محادثة فردية: استخدام اسم المستخدم الآخر
                        const otherUser = chat.participants.find(p => p._id !== currentUser._id);
                        if (otherUser) {
                            chatName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || otherUser.username;
                            chatAvatarText = (otherUser.firstName?.charAt(0) || '') + (otherUser.lastName?.charAt(0) || '') || otherUser.username?.charAt(0) || 'U';
                        }
                    } else {
                        // محادثة جماعية: استخدام أسماء جميع المشاركين
                        chatName = chat.participants.map(p => 
                            `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.username
                        ).join(', ');
                        chatAvatarText = 'G'; // Group
                    }
                }
                
                return {
                    id: chat._id,
                    avatar: chatAvatarText,
                    name: chatName,
                    status: 'نشط',
                    last: chat.last || { text: '', time: '', timestamp: Date.now() },
                    messages: chat.messages || [],
                    participants: chat.participants || []
                };
            });
            
            if (chats.length > 0 && !activeId) {
                activeId = chats[0].id;
            }
            
            render();
            scrollToBottom();
        }
    } catch (error) {
        console.error('Error fetching chats:', error);
        chatsList.innerHTML = '<div class="loading">فشل في تحميل المحادثات</div>';
    }
}

// ===== دالة البحث عن مستخدمين في قاعدة البيانات =====
async function searchUsers(query) {
    try {
        const response = await fetch(`/users?search=${encodeURIComponent(query)}`, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            }
        });
        
        if (response.ok) {
            const users = await response.json();
            
            // تصفية المستخدم الحالي من النتائج
            const filteredUsers = users.filter(user => user._id !== currentUser._id);
            
            // عرض نتائج البحث كقائمة مستخدمين
            usersList.innerHTML = '';
            
            if (filteredUsers.length === 0) {
                usersList.innerHTML = '<div class="loading">لا توجد نتائج</div>';
                return;
            }
            
            filteredUsers.forEach(user => {
                const item = document.createElement('div');
                item.className = 'chat-item';
                
                const userAvatar = (user.firstName?.charAt(0) || '') + (user.lastName?.charAt(0) || '') || user.username?.charAt(0) || 'U';
                const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username;
                
                item.innerHTML = `
                    <div style="width:48px;height:48px;border-radius:50%;background:#d1d5db;display:flex;align-items:center;justify-content:center;font-weight:700">${userAvatar}</div>
                    <div class="meta">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                            <div class="name">${userName}</div>
                        </div>
                        <div class="preview">انقر لبدء محادثة</div>
                    </div>`;
                
                item.addEventListener('click', async () => {
                    // إنشاء محادثة جديدة مع هذا المستخدم
                    await createNewChat(user._id);
                    // إخفاء قائمة المستخدمين بعد الاختيار
                    usersList.innerHTML = '';
                });
                
                usersList.appendChild(item);
            });
        }
    } catch (error) {
        console.error('Error searching users:', error);
    }
}

// ===== دالة إنشاء محادثة جديدة =====
async function createNewChat(participantId) {
    try {
        const response = await fetch('/create-chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            },
            body: JSON.stringify({ participantId })
        });
        
        if (response.ok) {
            const newChat = await response.json();
            
            // إضافة المحادثة الجديدة إلى القائمة
            let chatName = '';
            let chatAvatarText = '';
            
            if (newChat.participants && newChat.participants.length > 0) {
                const otherUser = newChat.participants.find(p => p._id !== currentUser._id);
                if (otherUser) {
                    chatName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || otherUser.username;
                    chatAvatarText = (otherUser.firstName?.charAt(0) || '') + (otherUser.lastName?.charAt(0) || '') || otherUser.username?.charAt(0) || 'U';
                }
            }
            
            const formattedChat = {
                id: newChat._id,
                avatar: chatAvatarText,
                name: chatName,
                status: 'نشط',
                last: newChat.last || { text: '', time: '', timestamp: Date.now() },
                messages: newChat.messages || [],
                participants: newChat.participants || []
            };
            
            // التحقق من عدم وجود المحادثة مسبقاً
            const existingChatIndex = chats.findIndex(c => {
                if (c.participants && c.participants.length === 2) {
                    return c.participants.some(p => p._id === participantId);
                }
                return false;
            });
            
            if (existingChatIndex !== -1) {
                // إذا كانت المحادثة موجودة مسبقاً، انتقل إليها
                activeId = chats[existingChatIndex].id;
            } else {
                // إذا كانت محادثة جديدة، أضفها إلى القائمة
                chats.unshift(formattedChat);
                activeId = formattedChat.id;
            }
            
            // إعادة تعيين البحث وعرض المحادثات
            searchInput.value = '';
            render();
            scrollToBottom();
        }
    } catch (error) {
        console.error('Error creating new chat:', error);
        alert('فشل في إنشاء المحادثة');
    }
}

// ===== دالة إرسال رسالة إلى الخادم =====
async function sendMessageToServer(chatId, text) {
    try {
        const response = await fetch('/send-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            },
            body: JSON.stringify({ chatId, text })
        });
        
        if (!response.ok) {
            throw new Error('Failed to send message');
        }
    } catch (error) {
        console.error('Error sending message:', error);
    }
}

// ===== دالة رفع ملف إلى الخادم =====
async function uploadFileToServer(chatId, file) {
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('chatId', chatId);
        
        const response = await fetch('/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            },
            body: formData
        });
        
        if (!response.ok) {
            throw new Error('Failed to upload file');
        }
    } catch (error) {
        console.error('Error uploading file:', error);
        alert('فشل في رفع الملف');
    }
}

// ===== دالة لحساب الحالة الديناميكية =====
function getStatus(chat){
    if(!chat.last || !chat.last.timestamp) return 'غير متصل';
    const diff = Date.now() - chat.last.timestamp;
    if(diff < 60*1000) return 'متصل الآن';
    if(diff < 60*60*1000) return `نشط منذ ${Math.floor(diff/60000)} دقيقة`;
    if(diff < 24*60*60*1000) return `نشط منذ ${Math.floor(diff/3600000)} ساعة`;
    return 'غير متصل';
}

// ===== دوال العرض =====
function renderChats(filter=''){
    chatsList.innerHTML='';
    
    if (chats.length === 0) {
        chatsList.innerHTML = '<div class="loading">لا توجد محادثات</div>';
        return;
    }
    
    const filtered = chats.filter(c => 
        c.name.includes(filter) || c.last.text.includes(filter)
    );
    
    if (filtered.length === 0) {
        chatsList.innerHTML = '<div class="loading">لا توجد نتائج</div>';
        return;
    }
    
    filtered.forEach(c => {
        const item = document.createElement('div');
        item.className = 'chat-item' + (c.id === activeId ? ' active' : '');
        item.innerHTML = `
            <div style="width:48px;height:48px;border-radius:50%;background:#d1d5db;display:flex;align-items:center;justify-content:center;font-weight:700">${c.avatar}</div>
            <div class="meta">
                <div style="display:flex;justify-content:space-between;align-items:center">
                    <div class="name">${c.name}</div>
                    <div class="time">${c.last.time}</div>
                </div>
                <div class="preview">${c.last.text}</div>
            </div>`;
        item.addEventListener('click', () => {
            activeId = c.id;
            render();
            scrollToBottom();
        });
        chatsList.appendChild(item);
    });
}

function renderMessages(){
    const chat = chats.find(c => c.id === activeId);
    if (!chat) {
        messagesEl.innerHTML = '<div class="loading">اختر محادثة لبدء الدردشة</div>';
        return;
    }
    
    messagesEl.innerHTML = '';
    chat.messages.forEach(m => {
        const row = document.createElement('div');
        row.className = 'msg-row ' + (m.fromMe ? 'me' : 'them');
        const b = document.createElement('div');
        b.className = 'msg ' + (m.fromMe ? 'me' : 'them');
        b.innerHTML = `<div>${escapeHtml(m.text)}</div><div class="time">${m.time}</div>`;
        row.appendChild(b);
        messagesEl.appendChild(row);
    });
}

function renderHeader(){
    const chat = chats.find(c => c.id === activeId);
    if (!chat) {
        chatTitle.textContent = 'اختر محادثة';
        chatSubtitle.textContent = '';
        chatAvatar.textContent = '';
        return;
    }
    
    chatTitle.textContent = chat.name;
    chatSubtitle.textContent = getStatus(chat);
    chatAvatar.textContent = chat.avatar;
}

function render(){
    renderChats(searchInput.value.trim());
    renderMessages();
    renderHeader();
}

// ===== إرسال رسالة =====
async function sendMessage(){
    const text = messageInput.value.trim();
    if(!text) return;
    
    const chat = chats.find(c => c.id === activeId);
    if (!chat) return;
    
    const now = new Date();
    const time = now.toLocaleTimeString('ar-EG', {hour: '2-digit', minute: '2-digit'});
    
    // إضافة الرسالة محلياً أولاً
    chat.messages.push({
        id: Date.now(),
        fromMe: true,
        text,
        time
    });
    
    chat.last = {
        text,
        time,
        timestamp: now.getTime()
    };
    
    messageInput.value = '';
    render();
    scrollToBottom();
    
    // إرسال الرسالة إلى الخادم
    await sendMessageToServer(chat.id, text);
}

// ===== معالجات الأحداث =====
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keydown', e => {
    if(e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim();
    if (query.length > 1) {
        // إذا كان نص البحث أكثر من حرف، ابحث عن المستخدمين
        searchUsers(query);
    } else {
        // إذا كان نص البحث أقل، اعرض المحادثات العادية
        usersList.innerHTML = '';
        renderChats(query);
    }
});

function scrollToBottom(){
    requestAnimationFrame(() => {
        messagesWrap.scrollTop = messagesWrap.scrollHeight;
    });
}

function escapeHtml(unsafe){
    return unsafe.replace(/[&<>"']/g, m => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot',
        "'": '&#039'
    })[m]);
}

// ===== تهيئة التطبيق =====
async function initApp() {
    await fetchCurrentUser();
    if (currentUser) {
        await fetchChatsFromDB();
    }
    
    render();
    scrollToBottom();
}

// بدء التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', initApp);

// ===== إنشاء محادثة جديدة =====
document.getElementById('newChatBtn').addEventListener('click', async () => {
    // جلب قائمة المستخدمين لإنشاء محادثة معهم
    try {
        const response = await fetch('/users', {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
            }
        });
        
        if (response.ok) {
            const users = await response.json();
            
            // تصفية المستخدم الحالي من القائمة
            const filteredUsers = users.filter(user => user._id !== currentUser._id);
            
            // عرض قائمة المستخدمين للاختيار منها
            let userListHTML = '<div style="padding:10px;max-height:300px;overflow-y:auto;">';
            userListHTML += '<h3 style="margin-bottom:10px;">اختر شخصاً للدردشة معه</h3>';
            
            filteredUsers.forEach(user => {
                const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username;
                userListHTML += `
                    <div class="user-item" style="padding:10px;border-bottom:1px solid #eee;cursor:pointer;" data-id="${user._id}">
                        <strong>${userName}</strong> (${user.username})
                    </div>`;
            });
            
            userListHTML += '</div>';
            
            // إنشاء نافذة منبثقة لعرض المستخدمين
            const popup = document.createElement('div');
            popup.style.position = 'fixed';
            popup.style.top = '50%';
            popup.style.left = '50%';
            popup.style.transform = 'translate(-50%, -50%)';
            popup.style.backgroundColor = 'white';
            popup.style.padding = '0';
            popup.style.borderRadius = '8px';
            popup.style.boxShadow = '0 4px 20px rgba(0,0,0,0.2)';
            popup.style.zIndex = '1000';
            popup.style.minWidth = '300px';
            popup.innerHTML = userListHTML;
            
            // إضافة حدث النقر للمستخدمين
            const userItems = popup.querySelectorAll('.user-item');
            userItems.forEach(item => {
                item.addEventListener('click', async () => {
                    const userId = item.getAttribute('data-id');
                    await createNewChat(userId);
                    document.body.removeChild(popup);
                });
            });
            
            // إضافة النافذة إلى الجسم
            document.body.appendChild(popup);
            
            // إضافة حدث لإغلاق النافذة عند النقر خارجها
            const closePopup = (e) => {
                if (!popup.contains(e.target)) {
                    document.body.removeChild(popup);
                    document.removeEventListener('click', closePopup);
                }
            };
            
            setTimeout(() => {
                document.addEventListener('click', closePopup);
            }, 100);
        }
    } catch (error) {
        console.error('Error fetching users:', error);
        alert('فشل في تحميل قائمة المستخدمين');
    }
});

// ===== تفعيل زر المرفقات =====
const attachBtn = document.getElementById('attachBtn');
const fileInput = document.getElementById('fileInput');

attachBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if(!file) return;
    
    const chat = chats.find(c => c.id === activeId);
    if (!chat) return;
    
    const now = new Date();
    const time = now.toLocaleTimeString('ar-EG', {hour: '2-digit', minute: '2-digit'});
    
    // إضافة إشعار الرفع محلياً
    chat.messages.push({
        id: Date.now(),
        fromMe: true,
        text: `📎 تم إرفاق ملف: ${file.name}`,
        time
    });
    
    chat.last = {
        text: `📎 ${file.name}`,
        time,
        timestamp: now.getTime()
    };
    
    render();
    scrollToBottom();
    
    // رفع الملف إلى الخادم
    await uploadFileToServer(chat.id, file);
    
    fileInput.value = '';
});

// ===== تفعيل الإيموجي =====
(function(){
    function initEmoji(){
        if(!window.EmojiButton){
            console.error('EmojiButton library not loaded.');
            return;
        }
        const emojiBtn = document.getElementById('emojiBtn');
        const messageInput = document.getElementById('messageInput');
        const picker = new window.EmojiButton({ position: 'top-end' });
        emojiBtn.addEventListener('click', () => {
            picker.togglePicker(emojiBtn);
        });
        picker.on('emoji', emoji => {
            messageInput.value += emoji;
            messageInput.focus();
        });
    }

    if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', initEmoji);
    } else {
        initEmoji();
    }
})();

// ===== تحديث الحالة كل دقيقة =====
setInterval(() => { 
    renderHeader(); 
}, 60000);