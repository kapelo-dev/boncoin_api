const express = require('express');
const router = express.Router();
const importController = require('../controllers/importController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Créer le dossier uploads s'il n'existe pas
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuration de multer avec stockage sur disque
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const fileExt = path.extname(file.originalname).toLowerCase();
    const allowedExtensions = ['.xlsx', '.xls'];
    
    // Vérifier uniquement l'extension du fichier
    if (allowedExtensions.includes(fileExt)) {
      return cb(null, true);
    } else {
      console.log('Type de fichier rejeté:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        extension: fileExt
      });
      cb(new Error('Seuls les fichiers Excel (.xlsx, .xls) sont autorisés'));
    }
  }
});

// Middleware pour gérer les erreurs de multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    // Une erreur de Multer s'est produite lors du téléchargement
    return res.status(400).json({
      success: false,
      error: err.message
    });
  } else if (err) {
    // Une erreur inconnue s'est produite
    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
  // Tout s'est bien passé, passer au middleware suivant
  next();
};

// Route pour téléverser un fichier Excel
router.post('/upload', upload.single('file'), handleMulterError, importController.uploadExcel);

// Route pour traiter le fichier Excel et insérer les données
router.post('/process', importController.processExcel);

module.exports = router;
