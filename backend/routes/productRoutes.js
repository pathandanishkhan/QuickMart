const express = require("express");

const {
  uploadProductsFromExcel,
  addProduct,
} = require("../controllers/productController");

const {
  uploadProductImportFiles,
  uploadProductImages,
} = require("../middleware/uploadMiddleware");

const router = express.Router();

// Existing Excel bulk import — preserved.
router.post(
  "/import/excel",
  uploadProductImportFiles,
  uploadProductsFromExcel
);

// New manual product creation endpoint.
router.post(
  "/",
  uploadProductImages,
  addProduct
);

module.exports = router;