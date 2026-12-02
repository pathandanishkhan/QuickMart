// backend/services/excelService.js

const XLSX = require("xlsx");

/**
 * Required columns in the Excel file.
 */
const REQUIRED_COLUMNS = ["name", "price", "quantity", "image"];

/**
 * Parse and validate an Excel file containing product data.
 *
 * Expected Excel format:
 *
 * | name   | price | quantity | image      |
 * |--------|-------|----------|------------|
 * | Shoes  | 2999  | 20       | shoes.jpg  |
 * | Watch  | 1999  | 10       | watch.jpg  |
 *
 * @param {Buffer|string} fileSource
 * @returns {Array<Object>}
 */
const parseProductExcel = (fileSource) => {
  if (!fileSource) {
    throw new Error("Excel file is required.");
  }

  let workbook;

  try {
    workbook = XLSX.read(fileSource, {
      type: Buffer.isBuffer(fileSource) ? "buffer" : "file",
    });
    
  } catch (error) {
    throw new Error("Invalid or corrupted Excel file.");
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("Excel file does not contain any sheets.");
  }

  // Use the first worksheet.
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];

  if (!worksheet) {
    throw new Error("Unable to read the first worksheet.");
  }

  // Convert worksheet into JSON.
  const rows = XLSX.utils.sheet_to_json(worksheet, {
    defval: "",
    raw: true,
  });

  if (rows.length === 0) {
    throw new Error("Excel sheet is empty.");
  }

  // Normalize column names.
  const normalizedRows = rows.map((row) => {
    const normalizedRow = {};

    Object.entries(row).forEach(([key, value]) => {
      normalizedRow[key.trim().toLowerCase()] = value;
    });

    return normalizedRow;
  });

  // Validate Excel columns.
  validateColumns(normalizedRows[0]);

  // Validate and transform every product.
  return normalizedRows.map((row, index) =>
    validateProductRow(row, index + 2)
  );
};

/**
 * Validate required Excel columns.
 *
 * @param {Object} row
 */
const validateColumns = (row) => {
  const availableColumns = Object.keys(row);

  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !availableColumns.includes(column)
  );

  if (missingColumns.length > 0) {
    throw new Error(
      `Missing required column(s): ${missingColumns.join(", ")}.`
    );
  }
};

/**
 * Validate and transform a single product row.
 * @param {Object} row
 * @param {number} rowNumber
 * @returns {Object}
 */
const validateProductRow = (row, rowNumber) => {
  const name = String(row.name || "").trim();
  const image = String(row.image || "").trim();
  const category = String(row.category || "").trim();

  const price = Number(row.price);
  const quantity = Number(row.quantity);
// price = price+ "n";
  const errors = [];

  // Name validation
  if (!name) {
    errors.push("name is required");
  }
  if (!category) {
    errors.push("category is required");
  }
  // Price validation
  if (row.price === "" || !Number.isFinite(price)) {
    errors.push("price must be a valid number");
  } else if (price < 0) {
    errors.push("price cannot be negative");
  }

  // Quantity validation
  if (row.quantity === "" || !Number.isFinite(quantity)) {
    errors.push("quantity must be a valid number");
  } else if (!Number.isInteger(quantity)) {
    errors.push("quantity must be an integer");
  } else if (quantity < 0) {
    errors.push("quantity cannot be negative");
  }

  // Image validation
  if (!image) {
    errors.push("image is required");
  }
  // price = price + "n"

  if (errors.length > 0) {
    throw new Error(
      `Invalid data at Excel row ${rowNumber}: ${errors.join(", ")}.`
    );
  }

  return {
    name,
    category,
    price,
    quantity,
    image,
  };
};

module.exports = {
  parseProductExcel,
};

