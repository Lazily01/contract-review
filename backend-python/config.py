"""
配置文件
"""
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    """应用配置"""
    DASHSCOPE_API_KEY: str
    PORT: int = 3001
    UPLOAD_DIR: str = "uploads"
    TEXT_CACHE_DIR: str = "text_cache"
    DB_FILE: str = "contracts.json"
    
    # 模型配置
    TEXT_EXTRACTION_MODEL: str = "qwen-long"
    CONTRACT_REVIEW_MODEL: str = "qwen-long"
    
    # API配置
    DASHSCOPE_BASE_URL: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    
    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"  # 忽略额外的环境变量

settings = Settings()
