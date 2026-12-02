require("dotenv").config();

const express = require("express");
const connectDB = require("./config/db");

const app = express();

connectDB();

const productRoutes = require("./routes/productRoutes");
// app.use("/api/test", testCloudinaryRouter);
app.use("/api/products", productRoutes);

// middleware/routes...

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});