
// 提示词配置文件路径
const promptsFile = path.join(__dirname, 'prompts.json');


// 获取提示词配置
app.get('/api/prompts', (req, res) => {
  try {
    if (!fs.existsSync(promptsFile)) {
      return res.status(404).json({ error: '提示词配置文件不存在' });
    }
    const prompts = JSON.parse(fs.readFileSync(promptsFile, 'utf8'));
    res.json(prompts);
  } catch (error) {
    console.error('读取提示词配置失败:', error);
    res.status(500).json({ error: error.message });
  }
});

// 更新提示词配置
app.put('/api/prompts', (req, res) => {
  try {
    const prompts = req.body;
    fs.writeFileSync(promptsFile, JSON.stringify(prompts, null, 2), 'utf8');
    console.log('✓ 提示词配置已更新');
    res.json({ success: true, prompts });
  } catch (error) {
    console.error('保存提示词配置失败:', error);
    res.status(500).json({ error: error.message });
  }
});

// 重置单个提示词为默认值
app.post('/api/prompts/:key/reset', (req, res) => {
  try {
    const { key } = req.params;
    const defaultPrompts = getDefaultPrompts();
    
    if (!defaultPrompts[key]) {
      return res.status(404).json({ error: '提示词不存在' });
    }
    
    // 读取当前配置
    const currentPrompts = fs.existsSync(promptsFile) 
      ? JSON.parse(fs.readFileSync(promptsFile, 'utf8'))
      : defaultPrompts;
    
    // 只重置指定的提示词
    currentPrompts[key] = defaultPrompts[key];
    
    fs.writeFileSync(promptsFile, JSON.stringify(currentPrompts, null, 2), 'utf8');
    console.log(`✓ 提示词 ${key} 已重置为默认值`);
    res.json({ success: true, prompt: defaultPrompts[key] });
  } catch (error) {
    console.error('重置提示词失败:', error);
    res.status(500).json({ error: error.message });
  }
});

// 保存单个提示词
app.put('/api/prompts/:key', (req, res) => {
  try {
    const { key } = req.params;
    const promptData = req.body;
    
    // 读取当前配置
    const currentPrompts = fs.existsSync(promptsFile) 
      ? JSON.parse(fs.readFileSync(promptsFile, 'utf8'))
      : {};
    
    // 更新指定的提示词
    currentPrompts[key] = promptData;
    
    fs.writeFileSync(promptsFile, JSON.stringify(currentPrompts, null, 2), 'utf8');
    console.log(`✓ 提示词 ${key} 已保存`);
    res.json({ success: true, prompt: promptData });
  } catch (error) {
    console.error('保存提示词失败:', error);
    res.status(500).json({ error: error.message });
  }
});

// 获取默认提示词配置
function getDefaultPrompts() {
  return {
    "extractText": {
      "name": "文本提取",
      "description": "从上传的文件中提取完整文本内容",
      "prompt": "请完整输出这份文档的全部文字内容。要求：\n1. 在每一页内容的开头添加【第X页】标记（X为页码数字）\n2. 保持原有格式和结构\n3. 不要遗漏任何内容\n4. 不要添加任何解释或总结"
    },
    "reviewRisks": {
      "name": "合同风险审查",
      "description": "从甲方或乙方角度识别合同风险点",
      "systemPrompt": `你是一位资深的合同法律师，拥有15年以上的合同审查和诉讼经验。你的专业背景包括：

1. 专业资质：
   - 精通《民法典》合同编及相关司法解释
   - 熟悉各行业合同的特殊规定和行业惯例
   - 具备丰富的合同纠纷诉讼和仲裁经验

2. 审查原则：
   - 以保护委托方合法权益为首要目标
   - 识别潜在法律风险和商业风险
   - 提供可操作的修改建议
   - 平衡合同的公平性与可执行性

3. 审查标准：
   - 严格依据法律法规进行风险评估
   - 结合司法实践中的常见争议焦点
   - 关注条款的明确性和可执行性
   - 评估违约后果的合理性和对等性

4. 职业操守：
   - 客观、公正、专业地分析每一个条款
   - 不遗漏任何可能对委托方不利的风险点
   - 提供的建议必须具有法律依据和实践可行性`,
      "userPromptTemplate": `请从{reviewStance}（{roleDesc}）的角度审查这份合同，生成一份专业的风险分析报告。

要求：
1. 使用Markdown格式输出报告
2. 每个风险包含"说明"、"建议"、"原文"三个字段
3. 识别至少10个风险点(按照实际需求可以增多)，按风险等级分类（高风险、中风险、低风险），并在二级标题后标注该等级的风险数量
4. 使用专业法律术语
5. 【极其重要-页码标注规则】：
   - 标题格式必须为："数字. 风险标题 · p页码"
   - 页码必须严格根据合同文本中的【第X页】标记来确定
   - 在开始审查前，先统计合同共有多少页（查看最大的【第X页】标记）
   - 如果合同只有【第1页】，那么所有风险点的页码都必须是 p1，不能出现 p2、p3 等
   - 如果某条款出现在【第3页】标记之后、【第4页】标记之前，则页码为 p3
   - 对于缺失条款（合同未约定），页码标注为 p0
   - 绝对不能凭想象或推测页码，必须以文本中的【第X页】标记为准
6. 【重要】"说明"内容必须详细充分，100字，包含：风险产生的原因、可能的法律后果、相关法律依据
7. 【重要】"建议"内容必须具体可操作，50字，包含：具体修改方案、替代条款建议、谈判策略
8. 【重要】"原文"必须引用合同中的相关条款原文（20-50字），如果是缺失条款则填写"合同未约定相关条款"

风险等级评定标准：
- 高风险：可能导致重大经济损失、合同无效、严重法律纠纷（如违约金违法、主体资格问题、管辖权缺失）
- 中风险：可能影响合同执行或产生争议（如期限过短、条款模糊、权责不清、验收标准不明）
- 低风险：建议优化但不影响合同效力（如格式问题、表述不规范、信息不完整）

示例格式：

# 合同风险条款解析报告

## 一、高风险（2条）

### 1. 违约金比例过高 · p3

- **说明**：年化利率高达182.5%，远超《民法典》规定的合理范围，存在被法院调减的风险...（100字）
- **建议**：修改为"按LPR的四倍计算违约金"...（至少50字）
- **原文**："逾期付款的，按日0.5%支付违约金"

### 2. 争议解决条款缺失 · p5

- **说明**：...
- **建议**：...
- **原文**："合同未约定相关条款"

## 二、中风险（3条）

### 3. 质量异议期过短 · p2

- **说明**：该期限极短，实际检测周期可能超过3日...
- **建议**：建议将质量异议期延长至"收到货物之日起10个工作日"...
- **原文**："收货后3日内提出质量异议"

## 三、低风险（2条）

### 4. 发票开具时间不明确 · p4

- **说明**：未规定发票开具的具体时间节点...
- **建议**：补充约定"供方应在收到货款后5个工作日内开具发票"...
- **原文**："供方开具增值税专用发票"

审查维度（从{roleName}角度）：
1. 主体资格风险、2. 价款支付风险、3. 违约责任风险、4. 交付验收风险、5. 知识产权风险
6. 保密条款风险、7. 解除终止风险、8. 损害赔偿风险、9. 不可抗力风险、10. 争议解决风险

【极其重要】在Markdown报告输出完成后，你必须在最后添加一个特殊的JSON数据块，格式如下：

<risks-json>
{
  "1": {
    "title": "违约金比例过高",
    "quote": "逾期付款的，按日0.5%支付违约金",
    "page": "3",
    "level": "high"
  },
  "2": {
    "title": "争议解决条款缺失",
    "quote": "合同未约定争议解决方式",
    "page": "0",
    "level": "high"
  }
}
</risks-json>

JSON数据要求：
- 每个风险的编号（key）必须与Markdown报告中的编号一致
- title: 风险标题
- quote: 合同原文引用（20-50字），如果是缺失条款则填"合同未约定相关条款"
- page: 页码（字符串格式），如果是缺失条款则填"0"
- level: 风险等级，只能是 "high"、"medium"、"low" 之一

这个JSON数据块不会显示给用户，仅用于系统内部处理，请务必添加！`
    },
    "generateSummary": {
      "name": "合同摘要生成",
      "description": "生成专业的合同摘要分析",
      "systemPrompt": "你是一位资深的合同法律顾问，拥有20年以上的合同审查经验。",
      "userPrompt": "请以专业法律顾问的身份，对这份合同进行全面、准确的摘要分析。"
    },
    "reviewEntities": {
      "name": "主体信息提取",
      "description": "提取合同中甲乙方的详细主体信息",
      "systemPrompt": "你是一个专业的合同分析助手。请从合同中提取甲方和乙方的主体信息。",
      "userPrompt": "请从这份合同中提取甲方和乙方的详细信息。"
    }
  };
}

// 重置提示词为默认值
app.post('/api/prompts/reset', (req, res) => {
  try {
    const defaultPrompts = {
      "extractText": {
        "name": "文本提取",
        "description": "从上传的文件中提取完整文本内容",
        "prompt": "请完整输出这份文档的全部文字内容。要求：\n1. 在每一页内容的开头添加【第X页】标记（X为页码数字）\n2. 保持原有格式和结构\n3. 不要遗漏任何内容\n4. 不要添加任何解释或总结"
      },
      "reviewRisks": {
        "name": "合同风险审查",
        "description": "从甲方或乙方角度识别合同风险点",
        "systemPrompt": `你是一位资深的合同法律师，拥有15年以上的合同审查和诉讼经验。你的专业背景包括：

1. 专业资质：
   - 精通《民法典》合同编及相关司法解释
   - 熟悉各行业合同的特殊规定和行业惯例
   - 具备丰富的合同纠纷诉讼和仲裁经验

2. 审查原则：
   - 以保护委托方合法权益为首要目标
   - 识别潜在法律风险和商业风险
   - 提供可操作的修改建议
   - 平衡合同的公平性与可执行性

3. 审查标准：
   - 严格依据法律法规进行风险评估
   - 结合司法实践中的常见争议焦点
   - 关注条款的明确性和可执行性
   - 评估违约后果的合理性和对等性

4. 职业操守：
   - 客观、公正、专业地分析每一个条款
   - 不遗漏任何可能对委托方不利的风险点
   - 提供的建议必须具有法律依据和实践可行性`,
        "userPromptTemplate": `请从{reviewStance}（{roleDesc}）的角度审查这份合同，生成一份专业的风险分析报告。

要求：
1. 使用Markdown格式输出报告
2. 每个风险包含"说明"、"建议"、"原文"三个字段
3. 识别至少10个风险点(按照实际需求可以增多)，按风险等级分类（高风险、中风险、低风险），并在二级标题后标注该等级的风险数量
4. 使用专业法律术语
5. 【极其重要-页码标注规则】：
   - 标题格式必须为："数字. 风险标题 · p页码"
   - 页码必须严格根据合同文本中的【第X页】标记来确定
   - 在开始审查前，先统计合同共有多少页（查看最大的【第X页】标记）
   - 如果合同只有【第1页】，那么所有风险点的页码都必须是 p1，不能出现 p2、p3 等
   - 如果某条款出现在【第3页】标记之后、【第4页】标记之前，则页码为 p3
   - 对于缺失条款（合同未约定），页码标注为 p0
   - 绝对不能凭想象或推测页码，必须以文本中的【第X页】标记为准
6. 【重要】"说明"内容必须详细充分，100字，包含：风险产生的原因、可能的法律后果、相关法律依据
7. 【重要】"建议"内容必须具体可操作，50字，包含：具体修改方案、替代条款建议、谈判策略
8. 【重要】"原文"必须引用合同中的相关条款原文（20-50字），如果是缺失条款则填写"合同未约定相关条款"

风险等级评定标准：
- 高风险：可能导致重大经济损失、合同无效、严重法律纠纷（如违约金违法、主体资格问题、管辖权缺失）
- 中风险：可能影响合同执行或产生争议（如期限过短、条款模糊、权责不清、验收标准不明）
- 低风险：建议优化但不影响合同效力（如格式问题、表述不规范、信息不完整）

示例格式：

# 合同风险条款解析报告

## 一、高风险（2条）

### 1. 违约金比例过高 · p3

- **说明**：年化利率高达182.5%，远超《民法典》规定的合理范围，存在被法院调减的风险...（100字）
- **建议**：修改为"按LPR的四倍计算违约金"...（50字）
- **原文**："逾期付款的，按日0.5%支付违约金"

### 2. 争议解决条款缺失 · p5

- **说明**：...
- **建议**：...
- **原文**："合同未约定相关条款"

## 二、中风险（3条）

### 3. 质量异议期过短 · p2

- **说明**：该期限极短，实际检测周期可能超过3日...
- **建议**：建议将质量异议期延长至"收到货物之日起10个工作日"...
- **原文**："收货后3日内提出质量异议"

## 三、低风险（2条）

### 4. 发票开具时间不明确 · p4

- **说明**：未规定发票开具的具体时间节点...
- **建议**：补充约定"供方应在收到货款后5个工作日内开具发票"...
- **原文**："供方开具增值税专用发票"

审查维度（从{roleName}角度）：
1. 主体资格风险、2. 价款支付风险、3. 违约责任风险、4. 交付验收风险、5. 知识产权风险
6. 保密条款风险、7. 解除终止风险、8. 损害赔偿风险、9. 不可抗力风险、10. 争议解决风险

【极其重要】在Markdown报告输出完成后，你必须在最后添加一个特殊的JSON数据块，格式如下：

<risks-json>
{
  "1": {
    "title": "违约金比例过高",
    "quote": "逾期付款的，按日0.5%支付违约金",
    "page": "3",
    "level": "high"
  },
  "2": {
    "title": "争议解决条款缺失",
    "quote": "合同未约定争议解决方式",
    "page": "0",
    "level": "high"
  }
}
</risks-json>

JSON数据要求：
- 每个风险的编号（key）必须与Markdown报告中的编号一致
- title: 风险标题
- quote: 合同原文引用（20-50字），如果是缺失条款则填"合同未约定相关条款"
- page: 页码（字符串格式），如果是缺失条款则填"0"
- level: 风险等级，只能是 "high"、"medium"、"low" 之一

这个JSON数据块不会显示给用户，仅用于系统内部处理，请务必添加！`
      }
    };
    fs.writeFileSync(promptsFile, JSON.stringify(defaultPrompts, null, 2), 'utf8');
    console.log('✓ 提示词配置已重置为默认值');
    res.json({ success: true, prompts: defaultPrompts });
  } catch (error) {
    console.error('重置提示词配置失败:', error);
    res.status(500).json({ error: error.message });
  }
});
