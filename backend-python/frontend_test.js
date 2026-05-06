// 模拟前端可能的问题代码

// 后端返回的数据格式
const backendResponse = {
  "1": {
    "title": "劳动者信息不完整",
    "quote": "劳动者姓名： (以下简称乙方)\n\n性别： 身份证号码： \n\n电话： \n\n联系地址： ",
    "page": "1",
    "level": "high",
    "original_quote": "劳动者姓名： (以下简称乙方)\n\n性别： 身份证号码： \n\n电话： \n\n联系地址： "
  }
};

// 错误的读取方式 - 可能导致显示空白
console.log("=== 错误的读取方式 ===");
console.log("原文:", backendResponse["1"].content);      // ❌ undefined
console.log("原文:", backendResponse["1"].text);         // ❌ undefined  
console.log("原文:", backendResponse["1"].description);  // ❌ undefined
console.log("原文:", backendResponse["1"].calibrated_quote); // ❌ undefined

// 正确的读取方式
console.log("\n=== 正确的读取方式 ===");
console.log("原文:", backendResponse["1"].quote);           // ✅ 有内容
console.log("原文:", backendResponse["1"].original_quote);  // ✅ 有内容

// 检查所有字段
console.log("\n=== 所有可用字段 ===");
console.log("字段列表:", Object.keys(backendResponse["1"]));
