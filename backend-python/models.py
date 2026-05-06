"""
数据模型
"""
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class Contract(BaseModel):
    """合同模型"""
    id: str
    title: str
    fileName: str
    filePath: str
    fileSize: int
    fileType: str
    uploadDate: str

class ContractCreate(BaseModel):
    """创建合同请求"""
    pass

class ContractUpdate(BaseModel):
    """更新合同请求"""
    title: Optional[str] = None

class RiskDetail(BaseModel):
    """风险详情"""
    id: str
    title: str
    level: str
    quote: str
    page: str
    suggestion: str = ""

class ReviewResponse(BaseModel):
    """审查响应"""
    message_id: str
    content: str
    risk_details: dict
    create_time: int
