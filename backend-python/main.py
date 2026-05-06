"""
FastAPI 主服务器 - 合同审查系统后端
"""
import os
import json
import uuid
import logging
from pathlib import Path
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, File, UploadFile, HTTPException, Query
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn

# 配置日志
import sys
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout)
    ],
    force=True
)
logger = logging.getLogger(__name__)

from config import settings
from models import Contract, ContractUpdate, ReviewResponse
from ai_service import ai_service

# 创建FastAPI应用
app = FastAPI(title="合同审查系统API", version="1.0.0")

# 配置CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 创建必要的目录
UPLOAD_DIR = Path(settings.UPLOAD_DIR)
UPLOAD_DIR.mkdir(exist_ok=True)

DB_FILE = Path(settings.DB_FILE)
if not DB_FILE.exists():
    DB_FILE.write_text("[]", encoding='utf-8')

# 静态文件服务
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


def read_db() -> List[dict]:
    """读取数据库"""
    try:
        return json.loads(DB_FILE.read_text(encoding='utf-8'))
    except:
        return []


def write_db(data: List[dict]):
    """写入数据库"""
    DB_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


@app.get("/")
async def root():
    """根路径"""
    return {"message": "合同审查系统API", "version": "1.0.0"}


@app.post("/api/contracts/upload", response_model=dict)
async def upload_contract(file: UploadFile = File(...)):
    """上传合同文件"""
    try:
        if not file:
            raise HTTPException(status_code=400, detail="请上传文件")
        
        logger.info(f"📄 开始处理文件上传: {file.filename}")
        
        # 生成唯一文件名
        file_ext = Path(file.filename).suffix
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = UPLOAD_DIR / unique_filename
        
        logger.info(f"📁 保存路径: {file_path}")
        
        # 保存文件
        content = await file.read()
        file_path.write_bytes(content)
        
        logger.info(f"✓ 文件已保存: {file.filename} ({len(content) / 1024:.2f} KB)")
        
        # 同步提取文本并缓存
        if settings.DASHSCOPE_API_KEY:
            logger.info("🔄 开始提取合同文本（带页码标记）...")
            try:
                await ai_service.extract_text_from_file(str(file_path))
                logger.info("✓ 合同文本提取完成，已缓存到 text_cache")
            except Exception as e:
                logger.warning(f"⚠️ 文本提取失败（不影响上传）: {e}")
                import traceback
                logger.error(traceback.format_exc())
        else:
            logger.warning("⚠️ 未配置 DASHSCOPE_API_KEY，跳过文本提取")
        
        # 创建合同记录
        logger.info("📝 创建合同记录...")
        contracts = read_db()
        
        new_contract = {
            "id": str(uuid.uuid4()),
            "title": Path(file.filename).stem,
            "fileName": file.filename,
            "filePath": unique_filename,
            "fileSize": len(content),
            "fileType": file_ext.lower(),
            "uploadDate": datetime.now().isoformat()
        }
        
        contracts.append(new_contract)
        write_db(contracts)
        
        logger.info(f"✅ 合同上传成功: {new_contract['id']}")
        return {"success": True, "contract": new_contract}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ 上传失败: {e}")
        import traceback
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/contracts", response_model=List[Contract])
async def get_contracts():
    """获取所有合同"""
    try:
        contracts = read_db()
        return contracts
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/contracts/{contract_id}", response_model=Contract)
async def get_contract(contract_id: str):
    """获取单个合同"""
    try:
        contracts = read_db()
        contract = next((c for c in contracts if c["id"] == contract_id), None)
        
        if not contract:
            raise HTTPException(status_code=404, detail="合同不存在")
        
        return contract
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.put("/api/contracts/{contract_id}", response_model=dict)
async def update_contract(contract_id: str, update_data: dict):
    """更新合同"""
    try:
        contracts = read_db()
        index = next((i for i, c in enumerate(contracts) if c["id"] == contract_id), None)
        
        if index is None:
            raise HTTPException(status_code=404, detail="合同不存在")
        
        contracts[index].update(update_data)
        write_db(contracts)
        
        return {"contract": contracts[index]}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"更新合同失败: {e}")
        raise HTTPException(status_code=500, detail="更新失败")


@app.delete("/api/contracts/{contract_id}")
async def delete_contract(contract_id: str):
    """删除合同"""
    try:
        contracts = read_db()
        contract = next((c for c in contracts if c["id"] == contract_id), None)
        
        if not contract:
            raise HTTPException(status_code=404, detail="合同不存在")
        
        file_path = UPLOAD_DIR / contract["filePath"]
        
        # 删除文件
        if file_path.exists():
            file_path.unlink()
        
        # 删除文本缓存
        ai_service.clear_text_cache(str(file_path))
        logger.info("✓ 已清理文本缓存")
        
        # 从数据库删除
        contracts = [c for c in contracts if c["id"] != contract_id]
        write_db(contracts)
        
        return {"message": "删除成功"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"删除合同失败: {e}")
        raise HTTPException(status_code=500, detail="删除失败")


@app.get("/api/contracts/{contract_id}/preview")
async def preview_contract(contract_id: str):
    """预览合同PDF"""
    try:
        contracts = read_db()
        contract = next((c for c in contracts if c["id"] == contract_id), None)
        
        if not contract:
            raise HTTPException(status_code=404, detail="合同不存在")
        
        file_path = UPLOAD_DIR / contract["filePath"]
        
        if not file_path.exists():
            logger.error(f"文件不存在: {file_path}")
            raise HTTPException(status_code=404, detail="合同文件不存在，可能已被删除")
        
        if contract["fileType"] == ".pdf":
            return FileResponse(file_path, media_type="application/pdf")
        else:
            raise HTTPException(status_code=400, detail="不支持的文件类型")
            
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/contracts/{contract_id}/review/stream")
async def review_contract_stream(
    contract_id: str,
    reviewStance: str = Query(..., description="审查立场")
):
    """流式审查合同风险（SSE）"""
    try:
        contracts = read_db()
        contract = next((c for c in contracts if c["id"] == contract_id), None)
        
        if not contract:
            raise HTTPException(status_code=404, detail="合同不存在")
        
        file_path = UPLOAD_DIR / contract["filePath"]
        
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="合同文件不存在")
        
        # 判断用户角色
        user_role = "partyB" if "乙方" in reviewStance else "partyA"
        
        logger.info(f"开始流式审查合同 {contract_id}，立场：{reviewStance}（{user_role}）")
        
        async def event_generator():
            """SSE事件生成器"""
            try:
                async for data in ai_service.review_contract_risks_stream(
                    contract_id, str(file_path), reviewStance, user_role
                ):
                    # 发送SSE格式数据
                    yield f"data:{json.dumps(data, ensure_ascii=False)}\n\n"
            except Exception as e:
                logger.error(f"流式审查失败: {e}")
                error_data = {"type": "error", "message": str(e)}
                yield f"data:{json.dumps(error_data, ensure_ascii=False)}\n\n"
        
        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Access-Control-Allow-Origin": "*"
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"流式审查失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import socket
    
    # 获取本机IP
    hostname = socket.gethostname()
    local_ip = socket.gethostbyname(hostname)
    
    logger.info("\n========================================")
    logger.info("后端服务已启动！")
    logger.info("========================================")
    logger.info(f"本机访问: http://localhost:{settings.PORT}")
    logger.info(f"局域网访问: http://{local_ip}:{settings.PORT}")
    logger.info("========================================\n")
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=True,
        log_level="info",
        access_log=True
    )
