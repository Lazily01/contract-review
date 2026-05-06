import page_verifier
import json

# 模拟真实的合同文本
contract_text = """===第1页===
建筑劳务合同
甲方（委托方）：四川广安智胜建筑工程有限公司
乙方（受托方）：广安亿达建筑劳务有限公司

劳动者姓名： (以下简称乙方)

性别： 身份证号码： 

电话： 

联系地址： 

===第2页===
第三条工资和支付方式
3.1 乙方工资由基本工资和绩效工资组成。
"""

# 模拟真实的风险JSON
risks_json = {
    "1": {
        "title": "劳动者信息不完整",
        "quote": "劳动者姓名： (以下简称乙方)\n\n性别： 身份证号码： \n\n电话： \n\n联系地址： ",
        "page": "1",
        "level": "high"
    }
}

# 测试
verifier = page_verifier.PageVerifier()
risks_json_str = json.dumps(risks_json, ensure_ascii=False)

print("=== 输入 ===")
print(f"合同文本长度: {len(contract_text)}")
print(f"风险JSON: {risks_json_str}")

print("\n=== 开始校验 ===")
result = verifier.verify_risks_json(contract_text, risks_json_str)

print("\n=== 输出结果 ===")
print(result)

# 解析并详细检查
result_data = json.loads(result)
print("\n=== 详细检查 ===")
for risk_id, risk_data in result_data.items():
    print(f"风险ID: {risk_id}")
    print(f"所有字段: {list(risk_data.keys())}")
    
    for field in ['quote', 'original_quote', 'calibrated_quote']:
        if field in risk_data:
            value = risk_data[field]
            print(f"{field}:")
            print(f"  - 类型: {type(value)}")
            print(f"  - 长度: {len(value) if value else 0}")
            print(f"  - 是否为空: {not value}")
            print(f"  - 内容: {repr(value)}")
        else:
            print(f"{field}: 字段不存在")
