const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const port = 3000;

// --- 数据库设置 (使用简单的 JSON 文件) ---
const DB_FILE = path.join(__dirname, 'database.json');

function readDb() {
    if (!fs.existsSync(DB_FILE)) {
        return { shares: {} };
    }
    return JSON.parse(fs.readFileSync(DB_FILE));
}

function writeDb(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// --- 文件上传设置 ---
const storage = multer.diskStorage({
    destination: './public/uploads',
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});
const upload = multer({ storage });

// --- 中间件 ---
app.use(express.json()); // 解析 JSON 请求体
app.use(express.static('public')); // 托管静态文件（HTML, CSS, JS, 图片）

// --- API 路由 ---

// 1. 图片上传 API
app.post('/api/upload', upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '没有上传文件' });
    }
    // 返回可公开访问的图片 URL
    res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

// 2. 创建分享 API
app.post('/api/share', (req, res) => {
    const outfits = req.body.outfits;
    if (!outfits || !Array.isArray(outfits)) {
        return res.status(400).json({ error: '无效的搭配数据' });
    }
    const db = readDb();
    const shareId = crypto.randomBytes(4).toString('hex'); // 生成一个简短的ID
    db.shares[shareId] = { outfits, createdAt: new Date() };
    writeDb(db);
    res.json({ shareId, shareUrl: `/view.html?id=${shareId}` });
});

// 3. 获取分享数据 API
app.get('/api/share/:id', (req, res) => {
    const db = readDb();
    const shareData = db.shares[req.params.id];
    if (shareData) {
        res.json(shareData);
    } else {
        res.status(404).json({ error: '分享不存在或已过期' });
    }
});

// --- 托管前端页面 ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/view.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'view.html'));
});

// --- 启动服务器 ---
app.listen(port, () => {
    // 自动创建 public/uploads 目录
    if (!fs.existsSync('./public/uploads')){
        fs.mkdirSync('./public/uploads', { recursive: true });
    }
    console.log(`服务器启动成功！请在浏览器中打开 http://localhost:${port}`);
});