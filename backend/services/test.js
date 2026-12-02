const { parseProductExcel } = require("./excelService");

try {
  console.log("Excel Service loaded successfully!");
//   If you have a real excel file to test, replace 'your_file.xlsx' with its actual path:
  const data = parseProductExcel("./xslmallist.xlsx");
  console.log(data);
  
} catch (error) {
  console.error("Test failed:", error.message);
}
