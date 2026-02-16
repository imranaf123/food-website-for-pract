// ═══════════════════════════════════════════════════════
// 🚀 SERVER.JS — Express Backend for Restaurant Website
// ═══════════════════════════════════════════════════════
// This file creates the web server, handles API requests,
// manages the JSON database, and handles image uploads.

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// --- Initialize Express App ---
const app = express();
const PORT = 3000;

// --- Middleware Setup ---
// cors: allows requests from any origin (useful during development)
// express.json: parses incoming JSON request bodies
// express.urlencoded: parses form data
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- Serve Static Files ---
// This serves index.html, style.css, script.js, etc. from the root folder
app.use(express.static(path.join(__dirname)));
// This serves uploaded images from the /uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- Create uploads folder if it doesn't exist ---
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
  console.log('📁 Created uploads/ folder');
}

// --- Multer Configuration for Image Uploads ---
// Multer handles multipart/form-data (file uploads)
const storage = multer.diskStorage({
  // Where to save uploaded files
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  // How to name uploaded files (timestamp + original name to avoid conflicts)
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + file.originalname.replace(/\s+/g, '-');
    cb(null, uniqueName);
  }
});

// File filter: only allow image files
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max file size
});

// --- Helper Functions to Read/Write JSON Database ---

// Read data from data.json
function readData() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'data.json'), 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    // If file doesn't exist or is corrupted, return default structure
    return { items: [], nextId: 1 };
  }
}

// Write data to data.json
function writeData(data) {
  fs.writeFileSync(
    path.join(__dirname, 'data.json'),
    JSON.stringify(data, null, 2),
    'utf-8'
  );
}

// ═══════════════════════════════════════
// 📡 API ROUTES
// ═══════════════════════════════════════

// --- GET /api/items → Return all menu items ---
app.get('/api/items', (req, res) => {
  const data = readData();
  res.json(data.items);
});

// --- GET /api/items/:id → Return a single item ---
app.get('/api/items/:id', (req, res) => {
  const data = readData();
  const item = data.items.find(i => i.id === parseInt(req.params.id));
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }
  res.json(item);
});

// --- POST /api/items → Add a new menu item (with optional image) ---
app.post('/api/items', upload.single('image'), (req, res) => {
  try {
    const data = readData();
    const { name, price, category } = req.body;

    // Validate required fields
    if (!name || !price) {
      return res.status(400).json({ error: 'Name and price are required' });
    }

    // Build new item object
    const newItem = {
      id: data.nextId,
      name: name.trim(),
      price: parseFloat(price),
      category: (category || 'General').trim(),
      // If an image was uploaded, use its path; otherwise use a placeholder
      image: req.file
        ? '/uploads/' + req.file.filename
        : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop'
    };

    data.items.push(newItem);
    data.nextId += 1;
    writeData(data);

    console.log(`✅ Added item: ${newItem.name} (ID: ${newItem.id})`);
    res.status(201).json(newItem);
  } catch (err) {
    console.error('Error adding item:', err);
    res.status(500).json({ error: 'Failed to add item' });
  }
});

// --- PUT /api/items/:id → Update an existing menu item ---
app.put('/api/items/:id', upload.single('image'), (req, res) => {
  try {
    const data = readData();
    const id = parseInt(req.params.id);
    const index = data.items.findIndex(i => i.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const { name, price, category } = req.body;

    // Update fields if provided
    if (name) data.items[index].name = name.trim();
    if (price) data.items[index].price = parseFloat(price);
    if (category) data.items[index].category = category.trim();

    // If a new image was uploaded, update the image path
    if (req.file) {
      // Delete old uploaded image if it exists locally
      const oldImage = data.items[index].image;
      if (oldImage && oldImage.startsWith('/uploads/')) {
        const oldPath = path.join(__dirname, oldImage);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
      data.items[index].image = '/uploads/' + req.file.filename;
    }

    writeData(data);
    console.log(`✏️ Updated item ID: ${id}`);
    res.json(data.items[index]);
  } catch (err) {
    console.error('Error updating item:', err);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// --- DELETE /api/items/:id → Delete a menu item ---
app.delete('/api/items/:id', (req, res) => {
  try {
    const data = readData();
    const id = parseInt(req.params.id);
    const index = data.items.findIndex(i => i.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Item not found' });
    }

    // Delete the associated image file if it was uploaded
    const image = data.items[index].image;
    if (image && image.startsWith('/uploads/')) {
      const imgPath = path.join(__dirname, image);
      if (fs.existsSync(imgPath)) {
        fs.unlinkSync(imgPath);
        console.log(`🗑️ Deleted image: ${image}`);
      }
    }

    const deletedItem = data.items.splice(index, 1)[0];
    writeData(data);

    console.log(`🗑️ Deleted item: ${deletedItem.name} (ID: ${id})`);
    res.json({ message: 'Item deleted', item: deletedItem });
  } catch (err) {
    console.error('Error deleting item:', err);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// --- Serve Admin Panel at /admin ---
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// ═══════════════════════════════════════
// 🟢 START THE SERVER
// ═══════════════════════════════════════
app.listen(PORT, () => {
  console.log('');
  console.log('═══════════════════════════════════════════════');
  console.log('  🍔 My Restaurant Server is Running!');
  console.log('═══════════════════════════════════════════════');
  console.log(`  🌐 Customer Site : http://localhost:${PORT}`);
  console.log(`  🛠️  Admin Panel   : http://localhost:${PORT}/admin`);
  console.log('═══════════════════════════════════════════════');
  console.log('  Press Ctrl+C to stop the server');
  console.log('');
});
