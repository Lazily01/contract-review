// 模拟可能的解析问题

// 模拟API响应字符串
const apiResponse = `{
  "1": {
    "title": "劳动者信息不完整",
    "quote": "劳动者姓名： (以下简称乙方)\\n\\n性别： 身份证号码： \\n\\n电话： \\n\\n联系地址： ",
    "page": "1",
    "level": "high",
    "original_quote": "劳动者姓名： (以下简称乙方)\\n\\n性别： 身份证号码： \\n\\n电话： \\n\\n联系地址： "
  }
}`;

console.log("=== 解析测试 ===");

// 可能的问题1: JSON解析失败
try {
  const parsed = JSON.parse(apiResponse);
  console.log("JSON解析成功");
  
  // 可能的问题2: 访问错误的数据路径
  const riskItem = parsed["1"];  // 正确
  console.log("风险项:", riskItem);
  
  // 可能的问题3: 字段访问错误
  console.log("字段访问测试:");
  console.log("- quote:", riskItem.quote);
  console.log("- original_quote:", riskItem.original_quote);
  
  // 可能的问题4: 数据类型问题
  console.log("数据类型检查:");
  console.log("- quote类型:", typeof riskItem.quote);
  console.log("- quote是否为字符串:", typeof riskItem.quote === 'string');
  console.log("- quote长度:", riskItem.quote ? riskItem.quote.length : 0);
  console.log("- quote是否为空:", !riskItem.quote);
  
} catch (error) {
  console.log("JSON解析失败:", error);
}

// 可能的问题5: 异步处理问题
console.log("\n=== 异步处理测试 ===");
fetch('/api/verify', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({contract: 'test', risks: 'test'})
})
.then(response => response.json())
.then(data => {
  console.log("异步数据:", data);
  // 确保在异步回调中访问数据
  const firstRisk = data[Object.keys(data)[0]];
  console.log("异步原文:", firstRisk ? firstRisk.quote : "无数据");
})
.catch(error => console.log("异步错误:", error));
