const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();

const PORT = process.env.PORT || 3000;
const TG_BOT_TOKEN = '8914211777:AAGmRq9wErcgLNglbHdGIHbq51w2xR_FHFc';
const TG_CHAT_ID = '5042495708';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    const publicIndex = path.join(__dirname, 'public', 'index.html');
    const rootIndex = path.join(__dirname, 'index.html');

    if (fs.existsSync(publicIndex)) {
        return res.sendFile(publicIndex);
    }
    if (fs.existsSync(rootIndex)) {
        return res.sendFile(rootIndex);
    }
    return res.status(200).send('FADI SYSTEM PRO Server is running');
});

async function sendTelegramNotification(messageText) {
    const timeStr = new Date().toLocaleString('ar-YE', { hour12: true });
    const fullText = `${messageText}\n🕒 الوقت: <code>${timeStr}</code>`;

    const res = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: TG_CHAT_ID,
            text: fullText,
            parse_mode: 'HTML'
        })
    });

    return await res.json();
}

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