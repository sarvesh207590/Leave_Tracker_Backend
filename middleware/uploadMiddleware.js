const multer = require('multer');

/**
 * Multer config for CSV uploads.
 * Stores file in memory (no disk writes) — safe for small CSVs.
 * Limits: 1MB max, CSV only.
 */
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 1 * 1024 * 1024 }, // 1 MB
    fileFilter: (req, file, cb) => {
        if (
            file.mimetype === 'text/csv' ||
            file.mimetype === 'application/vnd.ms-excel' ||
            file.originalname.endsWith('.csv')
        ) {
            cb(null, true);
        } else {
            cb(new Error('Only CSV files are allowed'), false);
        }
    },
});

module.exports = upload;
