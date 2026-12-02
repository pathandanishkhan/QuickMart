require("dotenv").config();

const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  debug: true,
});

async function testUpload() {
  try {
    const result = await cloudinary.uploader.upload(
      "./test-image.png",
      {
       
        resource_type: "image"
      }
    );

    console.log("✅ UPLOAD SUCCESSFUL");
    console.log("URL:", result.secure_url);
    console.log("Public ID:", result.public_id);

  } catch (error) {
    console.log("❌ UPLOAD FAILED");
    console.log("Message:", error.message);
    console.log("HTTP:", error.http_code);
    console.log("Name:", error.name);
    console.log("Full error:", error);
  }
}

testUpload();