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
    // 防止文件为空时解析出错
    try {
        const data = fs.readFileSync(DB_FILE);
        return JSON.parse(data);
    } catch (error) {
        return { shares: {} };
    }
}

function writeDb(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// --- 文件上传设置 ---
// 确保 'public/uploads' 目录存在
const uploadDir = './public/uploads';
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
        // 使用一个更安全的文件名
        cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});
const upload = multer({ storage });

// --- 中间件 ---
app.use(express.json()); // 解析 JSON 请求体
// 使用 express.static 托管 public 文件夹下的所有内容
app.use(express.static(path.join(__dirname, 'public')));

// --- API 路由 (API Routes) ---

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
    try {
        const db = readDb();
        const shareId = crypto.randomBytes(4).toString('hex'); // 生成一个简短的8位ID
        db.shares[shareId] = { outfits, createdAt: new Date() };
        writeDb(db);
        // 返回包含完整信息的对象
        res.json({ shareId, shareUrl: `/view.html?id=${shareId}` });
    } catch (error) {
        console.error("创建分享时出错:", error);
        res.status(500).json({ error: "服务器内部错误" });
    }
});

// 3. 获取分享数据 API
app.get('/api/share/:id', (req, res) => {
    try {
        const db = readDb();
        const shareData = db.shares[req.params.id];
        if (shareData) {
            res.json(shareData);
        } else {
            res.status(404).json({ error: '分享不存在或已过期' });
        }
    } catch (error) {
        console.error("获取分享时出错:", error);
        res.status(500).json({ error: "服务器内部错误" });
    }
});

// --- 托管前端页面 ---
// 因为我们已经用了 express.static，所以不需要为 index.html 和 view.html 单独设置路由了
// 浏览器访问 / 或 /index.html 会自动找到 public/index.html
// 浏览器访问 /view.html 会自动找到 public/view.html

// --- 启动服务器 ---
app.listen(port, () => {
    console.log(`服务器启动成功！`);
    console.log(`请在浏览器中打开 http://localhost:${port}`);
    console.log(`你的项目文件夹是: ${__dirname}`);
});