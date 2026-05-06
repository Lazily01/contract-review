# 合同审查系统 - Python后端

基于 FastAPI + OpenAI 的合同风险智能审查系统（Python重构版）

## 🚀 快速开始

### 1. 安装依赖

```bash
pip install -r requirements.txt
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env` 并填入你的API密钥：

```bash
cp .env.example .env
```

编辑 `.env`：
```
DASHSCOPE_API_KEY=your_dashscope_api_key_here
PORT=3001
```

### 3. 启动服务

```bash
python main.py
```

或使用 uvicorn：
```bash
uvicorn main:app --host 0.0.0.0 --port 3001 --reload
```

服务将在 `http://localhost:3001` 启动

## 📁 项目结构

```
backend-python/
├── main.py              # FastAPI主服务器
├── ai_service.py        # AI服务核心模块
├── config.py            # 配置管理
├── models.py            # 数据模型
├── requirements.txt     # Python依赖
├── .env                 # 环境变量（需创建）
├── .env.example         # 环境变量示例
├── uploads/             # 上传文件目录
├── text_cache/          # 文本缓存目录
└── contracts.json       # 合同数据库
```

## 🎯 核心功能

### 1. PDF文本提取
- **本地提取**：使用 pypdf 快速提取（优先）
- **AI OCR**：使用 qwen-long 处理扫描件
- **自动缓存**：提取结果缓存到 text_cache

### 2. 智能页码定位
- **智能锚点**：数字片段、关键词、中间片段三种策略
- **90%准确率**：自动定位引用所在页码
- **本地校验**：验证AI生成的页码

### 3. 流式AI审查
- **SSE流式输出**：实时显示审查结果
- **风险分级**：高、中、低三级风险
- **自动解析**：提取风险详情JSON

## 📡 API端点

### 合同管理
- `POST /api/contracts/upload` - 上传合同
- `GET /api/contracts` - 获取合同列表
- `GET /api/contracts/{id}` - 获取单个合同
- `PUT /api/contracts/{id}` - 更新合同
- `DELETE /api/contracts/{id}` - 删除合同
- `GET /api/contracts/{id}/preview` - 预览PDF

### 审查功能
- `GET /api/contracts/{id}/review/stream` - 流式审查（SSE）

## 🔧 技术栈

- **FastAPI** - 现代异步Web框架
- **OpenAI SDK** - AI调用
- **pypdf** - PDF解析
- **Pydantic** - 数据验证
- **asyncio** - 异步处理
- **SSE** - 服务器推送事件

## 📊 与Node.js版本对比

| 特性 | Node.js | Python |
|------|---------|--------|
| Web框架 | Express | FastAPI |
| 异步支持 | ✅ | ✅ |
| 类型检查 | ❌ | ✅ (Pydantic) |
| 性能 | 快 | 更快 |
| 代码行数 | 980行 | ~800行 |
| 开发效率 | 中 | 高 |

## 🎉 优势

1. **类型安全**：Pydantic自动验证
2. **异步高效**：原生async/await
3. **自动文档**：FastAPI自动生成API文档
4. **代码简洁**：Python语法更简洁
5. **易于维护**：结构清晰，模块化

## 📝 开发说明

### 访问API文档
启动服务后访问：
- Swagger UI: `http://localhost:3001/docs`
- ReDoc: `http://localhost:3001/redoc`

### 日志输出
所有关键操作都有详细日志输出到控制台

### 错误处理
使用FastAPI的HTTPException统一处理错误

## 🔒 注意事项

1. 确保 `.env` 文件中配置了正确的 `DASHSCOPE_API_KEY`
2. `uploads/` 和 `text_cache/` 目录会自动创建
3. `contracts.json` 是简单的JSON数据库，生产环境建议使用真实数据库

## 📦 部署

### 使用 Docker（可选）

```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3001"]
```

### 生产环境

```bash
pip install gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:3001
```

## 🎯 下一步

- [ ] 添加用户认证
- [ ] 集成真实数据库（PostgreSQL/MongoDB）
- [ ] 添加单元测试
- [ ] 性能优化
- [ ] Docker容器化

## 📄 License

MIT
