# 合同管理系统

类似法大大的合同管理系统，支持合同上传、查看、管理等功能。

## 功能特性

- ✅ 合同文档上传（支持 PDF、Word）
- ✅ 文档在线预览
- ✅ 合同列表管理
- ✅ 搜索功能
- ✅ 合同详情查看
- ✅ 文档下载和打印
- ✅ 缩放控制

## 技术栈

### 后端
- Node.js + Express
- 本地文件存储
- Multer（文件上传）
- Mammoth（Word 转 HTML）
- PDF-Parse（PDF 解析）

### 前端
- React 18 + TypeScript
- Vite
- TailwindCSS
- React-PDF（PDF 预览）
- Lucide React（图标）

## 安装和运行

### 1. 安装依赖

```bash
# 安装所有依赖（根目录、后端、前端）
npm run install-all
```

### 2. 启动开发服务器

```bash
# 同时启动前端和后端
npm run dev
```

或者分别启动：

```bash
# 启动后端（端口 3001）
cd backend
npm run dev

# 启动前端（端口 3000）
cd frontend
npm run dev
```

### 3. 访问应用

打开浏览器访问：http://localhost:3000

## 项目结构

```
contract/
├── backend/              # 后端服务
│   ├── server.js        # Express 服务器
│   ├── uploads/         # 文档存储目录
│   └── contracts.json   # 合同数据库（JSON）
├── frontend/            # 前端应用
│   ├── src/
│   │   ├── components/  # React 组件
│   │   ├── services/    # API 服务
│   │   ├── types/       # TypeScript 类型
│   │   └── utils/       # 工具函数
│   └── public/
└── package.json         # 根配置
```

## API 接口

- `GET /api/contracts` - 获取所有合同
- `GET /api/contracts/:id` - 获取单个合同详情
- `POST /api/contracts/upload` - 上传合同
- `PUT /api/contracts/:id` - 更新合同信息
- `DELETE /api/contracts/:id` - 删除合同
- `GET /api/contracts/:id/preview` - 预览合同文档

## 使用说明

1. **上传合同**：点击左侧"上传合同"按钮，选择 PDF 或 Word 文件
2. **查看合同**：在左侧列表中点击合同即可在中间区域查看
3. **搜索合同**：使用左侧搜索框搜索合同标题或编号
4. **管理合同**：在右侧详情面板可以编辑或删除合同
5. **文档操作**：使用顶部工具栏进行缩放、打印、下载等操作

## 注意事项

- 文档存储在 `backend/uploads/` 目录
- 合同数据保存在 `backend/contracts.json` 文件
- 支持的文件格式：`.pdf`、`.doc`、`.docx`
- 默认端口：前端 3000，后端 3001
