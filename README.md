# 类 ChatGPT 对话问答系统

一个个人用的对话问答系统：多会话、SSE 流式逐字输出、Markdown/代码高亮，并支持上传文档做 RAG 检索问答（带引用来源）。

- 前端：React + TypeScript + Vite + Tailwind CSS + Zustand
- 后端：FastAPI + SQLAlchemy + SQLite + sqlite-vec
- 模型：DeepSeek（OpenAI 兼容）对话 + 智谱/通义等 Embedding（均可通过 `.env` 切换）

## 目录结构

```
ChatGPT/
├── backend/                # FastAPI 后端
│   ├── app/
│   │   ├── main.py         # 入口、CORS、路由挂载、建表
│   │   ├── core/           # config 配置 + llm 客户端封装
│   │   ├── db/             # SQLAlchemy 引擎/模型（含 sqlite-vec 向量表）
│   │   ├── schemas/        # Pydantic 请求/响应模型
│   │   ├── api/            # chat / conversations / documents 路由
│   │   └── rag/            # 解析 / 切片 / 向量化 / 检索 / 拼 prompt
│   ├── requirements.txt
│   └── .env.example
├── frontend/               # React + Vite 前端
└── README.md
```

## 前置要求

> 注意：本机当前未安装可用的 Python 与 Node/npm，运行前需先自行安装。

- Python 3.10+（建议 3.11/3.12）
- Node.js 18+（含 npm）

## 后端启动

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt

# 配置环境变量
copy .env.example .env          # Windows
# cp .env.example .env          # macOS/Linux
# 然后编辑 .env，至少填写 LLM_API_KEY 和 EMBEDDING_API_KEY

uvicorn app.main:app --reload --port 8000
```

启动后访问 http://localhost:8000/docs 查看交互式 API 文档。

### .env 关键配置

| 变量 | 说明 |
|------|------|
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | 对话模型，默认 DeepSeek |
| `EMBEDDING_API_KEY` / `EMBEDDING_BASE_URL` / `EMBEDDING_MODEL` / `EMBEDDING_DIM` | 向量模型，默认智谱 embedding-3（2048 维） |
| `RETRIEVE_TOP_K` / `RETRIEVE_MIN_SCORE` | 检索数量与相似度阈值 |
| `CHUNK_SIZE` / `CHUNK_OVERLAP` | 切片大小与重叠 |

> 重要：`EMBEDDING_DIM` 必须与所选 embedding 模型输出维度一致。更换 embedding 模型后，需删除旧的 `chat.db` 重新建库，避免向量维度冲突。

## 前端启动

```bash
cd frontend
npm install
npm run dev
```

打开 http://localhost:5173 即可使用。前端通过 Vite 代理把 `/api` 转发到 `http://localhost:8000`，无需额外配置跨域。

## 功能

- 多会话：新建 / 切换 / 重命名 / 删除，自动用首条消息生成标题
- 流式问答：逐字打字机效果，支持随时「停止生成」
- Markdown / 代码高亮 / 表格渲染
- 文档问答（RAG）：上传 PDF / Word / TXT / Markdown，自动解析、切片、向量化；提问时勾选「文档问答」并选择参与检索的文档，回答下方展示引用来源
- 复制回答

## API 一览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/conversations` | 会话列表 |
| POST | `/api/conversations` | 新建会话 |
| PATCH | `/api/conversations/{id}` | 重命名 |
| DELETE | `/api/conversations/{id}` | 删除会话 |
| GET | `/api/conversations/{id}/messages` | 历史消息 |
| POST | `/api/chat` | 发消息，SSE 流式返回 |
| GET | `/api/documents` | 文档列表及状态 |
| POST | `/api/documents` | 上传文档（multipart） |
| DELETE | `/api/documents/{id}` | 删除文档及其向量 |

`/api/chat` 的 SSE 事件：`citations`（引用来源，仅 RAG）→ 多个 `delta`（增量 token）→ `done`（结束，含 conversation_id/title）；出错为 `error`。

## 快速验证

后端启动后，用 curl 验证流式：

```bash
curl -N -X POST http://localhost:8000/api/chat ^
  -H "Content-Type: application/json" ^
  -d "{\"message\":\"你好，做个自我介绍\",\"use_rag\":false}"
```

应能看到逐段返回的 `data: {"type":"delta",...}` 直到 `data: {"type":"done",...}`。

## 后续可扩展（已预留结构）

- 联网搜索：在 `app/rag` 同级加 `tools/web_search.py`，在 `/api/chat` 检索分支并列接入
- 多模态：`messages` 的 content 改为数组结构 + 切换视觉模型
- 语音输入/播报：前端接入浏览器 Web Speech API
- 对话导出：前端把消息拼成 Markdown/PDF 下载
- 换库到 PostgreSQL + pgvector：因使用 SQLAlchemy ORM，主要改 `DATABASE_URL` 与向量表实现
```
