const path = require("path");
const mongoose = require("mongoose");

const Product = require("../models/Product");
const { parseProductExcel } = require("../services/excelService");
// Import the modularized Cloudinary service
const cloudinaryService = require("../services/cloudinaryService");


const {
  uploadBuffer,
  deleteImage,
} = require("../services/cloudinaryService");
/**
 * Maximum number of products allowed in one Excel import.
 *
 * This prevents accidental huge imports from consuming
 * excessive memory / Cloudinary requests / database writes.
 */
const MAX_PRODUCTS_PER_IMPORT = 100;

/**
 * Normalize a filename so Excel values and uploaded filenames
 * can be compared reliably.
 *
 * Example:
 * " Shoes.JPG " → "shoes.jpg"
 */
const normalizeFilename = (filename) => {
  return path
    .basename(String(filename || "").trim())
    .toLowerCase();
};

/**
 * Convert the Excel image column into an array.
 *
 * Supported:
 * image: shoes.jpg
 * or:
 * image: shoes1.jpg, shoes2.jpg, shoes3.jpg
 */
const parseImageNames = (imageValue) => {
  if (!imageValue) {
    return [];
  }

  return String(imageValue)
    .split(",")
    .map((image) => normalizeFilename(image))
    .filter(Boolean);
};

/**
 * Import products from Excel + images.
 *
 * Expected multipart/form-data:
 * excelFile: products.xlsx
 * images: shoes.jpg, tshirt.jpg, watch.jpg
 */
const uploadProductsFromExcel = async (req, res) => {
  let session = null;

  // Keep track of every Cloudinary upload.
  // If something fails later, these can be removed.
  const uploadedCloudinaryImages = [];

  try {
    /**
     * ---------------------------------------------------------
     * 1. Check MongoDB connection
     * ---------------------------------------------------------
     */
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: "Database is not connected. Please try again later.",
      });
    }

    /**
     * ---------------------------------------------------------
     * 2. Get uploaded files
     * ---------------------------------------------------------
     */
    const excelFile = req.files?.excelFile?.[0];
    const imageFiles = req.files?.images || [];

    if (!excelFile) {
      return res.status(400).json({
        success: false,
        message: "Excel file is required.",
      });
    }

    if (imageFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product image is required.",
      });
    }

    /**
     * ---------------------------------------------------------
     * 3. Parse and validate Excel
     * ---------------------------------------------------------
     */
    const productsFromExcel = parseProductExcel(excelFile.buffer);

    if (!productsFromExcel.length) {
      return res.status(400).json({
        success: false,
        message: "Excel file does not contain any products.",
      });
    }

    if (productsFromExcel.length > MAX_PRODUCTS_PER_IMPORT) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${MAX_PRODUCTS_PER_IMPORT} products can be imported at once.`,
      });
    }

    /**
     * ---------------------------------------------------------
     * 4. Build image lookup
     * ---------------------------------------------------------
     */
    const imageLookup = new Map();

    for (const file of imageFiles) {
      const normalizedName = normalizeFilename(file.originalname);

      if (!normalizedName) {
        continue;
      }

      if (imageLookup.has(normalizedName)) {
        return res.status(400).json({
          success: false,
          message: `Duplicate uploaded image filename: "${file.originalname}".`,
        });
      }

      imageLookup.set(normalizedName, file);
    }

    /**
     * ---------------------------------------------------------
     * 5. Validate every Excel product against uploaded images
     * ---------------------------------------------------------
     */
    const imageNamesRequiredByExcel = new Set();

    for (const product of productsFromExcel) {
      const imageNames = parseImageNames(product.image);

      if (imageNames.length === 0) {
        throw new Error(
          `Product "${product.name}" does not have a valid image filename.`
        );
      }

      for (const imageName of imageNames) {
        imageNamesRequiredByExcel.add(imageName);

        if (!imageLookup.has(imageName)) {
          throw new Error(
            `Image "${imageName}" for product "${product.name}" was not uploaded.`
          );
        }
      }
    }

    /**
     * ---------------------------------------------------------
     * 6. Upload required images to Cloudinary via Service
     * ---------------------------------------------------------
     */
    const cloudinaryImageCache = new Map();

    for (const imageName of imageNamesRequiredByExcel) {
      const imageFile = imageLookup.get(imageName);

      if (!imageFile) {
        throw new Error(`Uploaded image not found: "${imageName}".`);
      }

      // Using the modularized service layer to handle the buffers
      const uploadedImage = await cloudinaryService.uploadBuffer(
        imageFile.buffer,
        imageFile.originalname
      );

      cloudinaryImageCache.set(imageName, uploadedImage);
      uploadedCloudinaryImages.push(uploadedImage);
    }

    /**
     * ---------------------------------------------------------
     * 7. Prepare MongoDB documents
     * ---------------------------------------------------------
     */
    const productDocuments = productsFromExcel.map((product) => {
      const imageNames = parseImageNames(product.image);

      const images = imageNames.map((imageName) => {
        const cloudinaryImage = cloudinaryImageCache.get(imageName);

        if (!cloudinaryImage) {
          throw new Error(
            `Cloudinary image missing for "${imageName}".`
          );
        }

        return {
          url: cloudinaryImage.url,
          publicId: cloudinaryImage.publicId,
        };
      });

      return {
        name: product.name,
        price: product.price,
        quantity: product.quantity,
        images: images,
      };
    });

    /**
     * ---------------------------------------------------------
     * 8. Start MongoDB transaction
     * ---------------------------------------------------------
     */
    session = await mongoose.startSession();

    let createdProducts = [];

    await session.withTransaction(async () => {
      createdProducts = await Product.insertMany(productDocuments, {
        session,
        ordered: true,
      });
    });

    /**
     * ---------------------------------------------------------
     * 9. Success response
     * ---------------------------------------------------------
     */
    return res.status(201).json({
      success: true,
      message: "Products imported successfully.",
      count: createdProducts.length,
      products: createdProducts.map((product) => ({
        id: product._id,
        name: product.name,
        price: product.price,
        quantity: product.quantity,
        images: product.images,
        isActive: product.isActive,
        createdAt: product.createdAt,
      })),
    });

  } catch (error) {
    console.error("Product Excel import error:", error);

    /**
     * ---------------------------------------------------------
     * Roll back Cloudinary uploads via Service
     * ---------------------------------------------------------
     */
    if (uploadedCloudinaryImages.length > 0) {
      await Promise.allSettled(
        uploadedCloudinaryImages.map((image) =>
          cloudinaryService.deleteImage(image.publicId)
        )
      );
    }

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to import products.",
    });

  } finally {
    /**
     * Always release MongoDB session.
     */
    if (session) {
      await session.endSession();
    }
  }
};
/**
 * Create one product from the manual Add Product form.
 *
 * Request:
 * POST /api/products
 * Content-Type: multipart/form-data
 *
 * Fields:
 * name, price, quantity, images[]
 */
const addProduct = async (req, res) => {
  // Track uploaded assets so we can clean them up on failure.
  const uploadedImages = [];

  try {
    // 1. Verify database connectivity.
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: "Database is unavailable. Please try again later.",
      });
    }

    // 2. Read and validate the form fields.
    const { name, price, quantity, category } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Product name is required and must not exceed 150 characters.",
      });
    }

    // Reject empty strings and invalid numeric values explicitly.
    if (
      price === undefined ||
      String(price).trim() === "" ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative number.",
      });
    }

    if (
      quantity === undefined ||
      String(quantity).trim() === "" ||
      !Number.isSafeInteger(Number(quantity)) ||
      Number(quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a non-negative integer.",
      });
    }

    // 3. Validate uploaded images.
    const files = req.files || [];

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one product image.",
      });
    }

    // 4. Upload images to Cloudinary.
    // Sequential uploads make cleanup tracking straightforward.
    for (const file of files) {
      const image = await uploadBuffer(
        file.buffer,
        file.originalname
      );

      uploadedImages.push(image);
    }

    // 5. Build the document according to Product.js.
    const productData = {
      name: name.trim(),
      category : category.trim(),
      price: Number(price),
      quantity: Number(quantity),

      images: uploadedImages.map((image) => ({
        url: image.url,
        publicId: image.publicId,
      })),

      isActive: true,
    };

    // 6. Save the product to MongoDB.
    const product = await Product.create(productData);
    console.log("Product created:", product);
    // 7. Return the created product.
    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product: {
        id: product._id,
        name: product.name,
        price: product.price,
        quantity: product.quantity,
        images: product.images,
        isActive: product.isActive,
        createdAt: product.createdAt,
      },
    });
  } catch (error) {
    console.error("Add product error:", error);

    // Cloudinary and MongoDB are separate systems.
    // If creation fails, attempt to remove images uploaded
    // during this request.
    if (uploadedImages.length > 0) {
      const cleanupResults = await Promise.allSettled(
        uploadedImages.map((image) => deleteImage(image.publicId))
      );

      cleanupResults.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Cloudinary cleanup failed:", result.reason);
        }
      });
    }

    // A validation or duplicate-key error is a client error.
    if (error.name === "ValidationError" || error.code === 11000) {
      return res.status(400).json({
        success: false,
        message:
          error.code === 11000
            ? "A product with conflicting unique data already exists."
            : error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create product. Please try again.",
    });
  }
};
module.exports = {
  uploadProductsFromExcel,
  addProduct,
};
