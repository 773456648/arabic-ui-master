const express = require('express');
const app = express();

const PORT = process.env.PORT || 3000;
const TG_BOT_TOKEN = '8914211777:AAGmRq9wErcgLNglbHdGIHbq51w2xR_FHFc';
// ضع رقم Chat ID الخاص بك هنا إذا أردت تثبيته، أو اتركه فارغاً لجلبه تلقائياً من آخر تحديث للبوت
let TG_CHAT_ID = process.env.TG_CHAT_ID || '';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

async function getChatId() {
    if (TG_CHAT_ID) return TG_CHAT_ID;

    try {
        const res = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/getUpdates`);
        const data = await res.json();
        if (data.ok && Array.isArray(data.result) && data.result.length > 0) {
            for (let i = data.result.length - 1; i >= 0; i--) {
                const item = data.result[i];
                const id =
                    item.message?.chat?.id ||
                    item.edited_message?.chat?.id ||
                    item.channel_post?.chat?.id ||
                    item.callback_query?.message?.chat?.id;
                if (id) {
                    TG_CHAT_ID = String(id);
                    return TG_CHAT_ID;
                }
            }
        }
    } catch (err) {
        console.error('Telegram getUpdates error:', err.message);
    }
    return null;
}

async function sendTelegramNotification(messageText) {
    const chatId = await getChatId();
    if (!chatId) {
        console.warn('لم يتم العثور على chat_id. أرسل /start للبوت أو عيّن TG_CHAT_ID.');
        return { ok: false, error: 'missing_chat_id' };
    }

    const timeStr = new Date().toLocaleString('ar-YE', { hour12: true });
    const fullText = `${messageText}\n🕒 الوقت: <code>${timeStr}</code>`;

    const res = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: fullText,
            parse_mode: 'HTML'
        })
    });

    return await res.json();
}

// نقطة استقبال إشعارات إنشاء الغرف أو الانضمام إليها
// تقبل: { action: "create" | "join", room: "...", password: "...", user: "..." }
app.post('/api/room-event', async (req, res) => {
    try {
        const {
            action,
            event,
            type,
            room,
            roomId,
            roomNum,
            password,
            pass,
            secret,
            user,
            userName,
            name
        } = req.body || {};

        const kind = (action || event || type || '').toString().toLowerCase();
        const roomName = room || roomId || roomNum || 'غير محدد';
        const roomPass = password || pass || secret;
        const memberName = user || userName || name || 'مستخدم';

        let text = '';
        if (kind === 'create' || kind === 'created' || kind === 'host') {
            text =
                `🆕 <b>تم إنشاء غرفة جديدة</b>\n` +
                `🚪 اسم / رقم الغرفة: <code>${roomName}</code>\n` +
                `🔑 كلمة السر: <code>${roomPass ? roomPass : 'بدون كلمة سر'}</code>\n` +
                `👤 المنشئ: <b>${memberName}</b>`;
        } else if (kind === 'join' || kind === 'joined') {
            text =
                `➕ <b>انضمام شخص إلى غرفة</b>\n` +
                `🚪 الغرفة: <code>${roomName}</code>\n` +
                `👤 المنضم: <b>${memberName}</b>` +
                (roomPass ? `\n🔑 كلمة السر: <code>${roomPass}</code>` : '');
        } else {
            text =
                `📌 <b>تحديث غرفة</b>\n` +
                `🚪 الغرفة: <code>${roomName}</code>\n` +
                `👤 المستخدم: <b>${memberName}</b>` +
                (roomPass ? `\n🔑 كلمة السر: <code>${roomPass}</code>` : '');
        }

        const tgResult = await sendTelegramNotification(text);
        res.status(200).json({ sent: Boolean(tgResult && tgResult.ok), tgResult });
    } catch (err) {
        console.error('Error in /api/room-event:', err.message);
        res.status(500).json({ sent: false, error: err.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});