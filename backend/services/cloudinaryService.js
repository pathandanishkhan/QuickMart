const crypto = require("crypto");
const cloudinary = require("../config/cloudinary");

/**
 * Upload a raw Buffer to Cloudinary using upload_stream().
 *
 * @param {Buffer} buffer - The file buffer provided by Multer.
 * @param {string} originalName - Original filename for error reporting context.
 * @returns {Promise<{url: string, publicId: string}>}
 */
const uploadBuffer = (buffer, originalName) => {
  return new Promise((resolve, reject) => {
    // Validate that a proper file buffer is received
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      return reject(new Error(`Invalid image buffer: ${originalName}`));
    }

    // Generate a unique public ID for the product image asset
    const publicId = `product-${Date.now()}-${crypto.randomUUID()}`;

    // Initialize Cloudinary's write stream pipeline
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "ecommerce/products",
        public_id: publicId,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(
            new Error(
              `Cloudinary upload failed for "${originalName}": ${
                error.message || "Unknown Cloudinary error"
              }`
            )
          );
        }

        // Catch edge cases where Cloudinary responds with missing target parameters
        if (!result?.secure_url || !result?.public_id) {
          return reject(
            new Error(
              `Cloudinary returned an invalid response for "${originalName}".`
            )
          );
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    // Push the file binary buffer straight into the active stream pipeline
    uploadStream.end(buffer);
  });
};

/**
 * Delete an uploaded asset from Cloudinary storage using its public ID.
 * Primarily utilized during atomic database validation failures (rollbacks).
 *
 * @param {string} publicId - The specific public ID of the target image asset.
 * @returns {Promise<void>}
 */
const deleteImage = async (publicId) => {
  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });
  } catch (error) {
    console.error(
      `Failed to delete Cloudinary image "${publicId}":`,
      error.message
    );
  }
};

module.exports = {
  uploadBuffer,
  deleteImage,
};
