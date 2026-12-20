const multer = require("multer");

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    const isCsv = file.originalname.toLowerCase().endsWith(".csv");

    if (!isCsv) {
      return callback(new Error("Please upload a CSV file."));
    }

    callback(null, true);
  },
});

module.exports = upload;
