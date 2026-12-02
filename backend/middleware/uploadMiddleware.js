const multer = require("multer");

const storage = multer.memoryStorage();

const EXCEL_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const fileFilter = (req, file, cb) => {
  const fieldName = file.fieldname;

  // Excel validation
  if (fieldName === "excelFile") {
    const extension = file.originalname
      .toLowerCase()
      .substring(file.originalname.lastIndexOf("."));

    const validExtension = [".xlsx", ".xls"].includes(extension);
    const validMimeType = EXCEL_MIME_TYPES.has(file.mimetype);

    if (validExtension && validMimeType) {
      return cb(null, true);
    }

    return cb(
      new multer.MulterError("LIMIT_UNEXPECTED_FILE"),
      false
    );
  }

  // Image validation
  if (fieldName === "images") {
    if (IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(null, true);
    }

    return cb(
      new multer.MulterError("LIMIT_UNEXPECTED_FILE"),
      false
    );
  }

  return cb(
    new multer.MulterError("LIMIT_UNEXPECTED_FILE"),
    false
  );
};

const uploadProductImport = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 101,
  },
});

const uploadProductImportFiles = (req, res, next) => {
  uploadProductImport.fields([
    {
      name: "excelFile",
      maxCount: 1,
    },
    {
      name: "images",
      maxCount: 100,
    },
  ])(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "Each uploaded file cannot exceed 5 MB.",
        });
      }

      if (error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({
          success: false,
          message: "Too many files uploaded.",
        });
      }

      if (error.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({
          success: false,
          message:
            "Invalid file type or field. Upload one Excel file and image files.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "File upload failed.",
      });
    }

    console.error("Multer error:", error);

    return res.status(500).json({
      success: false,
      message: "Unexpected file upload error.",
    });
  });
};


// UPLOAD MANUALLY CODE

const path = require("path");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB per image
const MAX_IMAGES = 10;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
]);

const imageStorage = multer.memoryStorage();

const imageFileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  const isAllowedMimeType = ALLOWED_IMAGE_TYPES.has(file.mimetype);
  const isAllowedExtension = ALLOWED_IMAGE_EXTENSIONS.has(extension);

  if (!isAllowedMimeType || !isAllowedExtension) {
    return cb(
      new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname)
    );
  }

  cb(null, true);
};

const manualImageUpload = multer({
  storage: imageStorage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: MAX_IMAGES,
  },
});

/**
 * Middleware for the manual Add Product form.
 *
 * Expected multipart/form-data:
 * name     = "Running Shoes"
 * price    = "2999"
 * quantity = "20"
 * images   = shoes-front.jpg
 * images   = shoes-side.jpg
 */
const uploadProductImages = (req, res, next) => {
  manualImageUpload.array("images", MAX_IMAGES)(
    req,
    res,
    (error) => {
      if (!error) {
        return next();
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            success: false,
            message: "Each image must be 5 MB or smaller.",
          });
        }

        if (error.code === "LIMIT_FILE_COUNT") {
          return res.status(400).json({
            success: false,
            message: `You can upload a maximum of ${MAX_IMAGES} images.`,
          });
        }

        if (error.code === "LIMIT_UNEXPECTED_FILE") {
          return res.status(400).json({
            success: false,
            message:
              "Invalid image field or file type. Use the 'images' field with JPG, JPEG, PNG, or WEBP files.",
          });
        }

        return res.status(400).json({
          success: false,
          message: "Invalid image upload.",
        });
      }

      console.error("Manual image upload error:", error);

      return res.status(500).json({
        success: false,
        message: "An unexpected error occurred while uploading images.",
      });
    }
  );
};
module.exports = {
  uploadProductImportFiles,
  uploadProductImages,
};

