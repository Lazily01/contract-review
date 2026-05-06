"""
AI服务核心模块 - PDF文本提取、智能页码定位、AI审查
"""
import os
import re
import json
import asyncio
import logging
import sys
from pathlib import Path
from typing import Optional, Dict, List, AsyncGenerator
from openai import AsyncOpenAI
import pypdf
from config import settings
from page_verifier import PageVerifier

# 配置日志
logger = logging.getLogger(__name__)

# 智能锚点选择策略配置

# Prompt定义
REVIEW_SYSTEM_PROMPT = """你是一位拥有15年经验的资深合同法律师，精通《民法典》、司法解释及各行业惯例。
你的审查目标：以委托方利益为核心，通过识别法律/商业风险，确保合同具备高度的可执行性与对等性。
职业要求：分析必须客观严谨，修改建议需具备司法实践可行性，严禁遗漏可能导致委托方陷于被动或损失的条款风险。"""

REVIEW_USER_PROMPT_TEMPLATE = """请从{reviewStance}（{roleDesc}）的角度审查这份合同，生成一份专业的风险分析报告。
      要求：
      1. 使用Markdown格式输出报告，直接开始分析风险内容。
      2. 每个风险包含"说明"、"修改建议"、"原文"两个字段。
      3. 识别至少8个最多20个风险点，按风险等级分类（高风险、中风险、低风险）。
      4. 使用专业法律术语。
      5. **风险标题格式为「数字. 风险标题 [p14]」**：页码必须直接写在标题里（例如：p14），且必须与该风险对应的原文所在的页码完全一致，注意:如果风险跨越多页，使用开始的页码，例如第三页至第四页的风险，请使用[p3]。
      6. 在每个风险分析中，必须精确引用合同中提到的页码和原文。
      7. 如果合同条款没有明确的页码，标记为"p0"，并注明"合同未约定相关条款"。
      8. **跨页条款处理**：如果条款跨越多页，使用开始的页码，例如第三页至第四页的条款，请使用[p3]。

      ## 一、报告输出要求（Markdown格式）
      【重要要求】
      1. "说明"内容必须详细充分，100字，包含：风险产生的原因、可能的法律后果
      2. "修改建议"必须严格遵循以下原则：
        - 必须基于原文内容进行最小化修改
        - 需将**修改部分**用Markdown格式加粗，保留原文表述方式和风格
        - 只能修改存在法律风险的部分，不得改变合同的主要权利和义务
      3. "原文"必须：
        - 引用合同中确切的原文（15-45字），确保语义完整，包含完整法律条款核心内容，不能断章取义
        - 优先选择包含关键法律术语的完整短语；缺失条款填写"合同未约定相关条款" 
        - **【核心要求】直接从合同文本中复制粘贴原文，不得做任何改动**
        - **【严格禁止】不得修改标点符号、不得添加或删除空格、不得改写表述、不得删除任何文字内容**
        - **【验证方法】引用文字必须能在合同原文中用Ctrl+F精确搜索到**
        - **【特别注意】原文含多个分句时，必须完整引用，不得省略**

      风险等级评定标准：
      - 高风险：可能导致重大经济损失、合同无效、严重法律纠纷
      - 中风险：可能影响合同执行或产生争议
      - 低风险：建议优化但不影响合同效力

      报告示例格式：
      ## 高风险（2条）
      ### 1. 违约金比例过高[p3]
      - **说明**：年化利率高达182.5%，超过民间借贷利率司法保护上限，存在被法院调减、违约金条款部分无效的风险。
      - **修改建议**："逾期付款的，按**日万分之五（0.05%）** 支付违约金，直至款项付清之日止"
      >原文："本合同约定，逾期付款的，按日千分之五（0.5%）支付违约金，直至款项付清之日止"

      ### 2. 争议解决条款缺失[p0]
      - **说明**：合同未约定争议解决方式，属于条款缺项，可能导致争议发生后管辖不明，增加维权成本与时间成本。
      - **修改建议**：增加条款："因本合同引起的或与本合同有关的任何争议，双方应首先通过友好协商解决；协商不成的，任何一方均有权向**甲方所在地有管辖权的人民法院**提起诉讼。"
      >原文："合同未约定相关条款"

      ## 二、JSON数据块要求（纯文本格式）
      1. risks-json内所有数据均以纯文本形式呈现，严禁使用任何Markdown格式，仅保留JSON原生语法及对应内容。
      2. 字段专属要求：
        - modify字段：仅保留修改建议纯文本，无任何Markdown格式（不含加粗标识）；
        - quote字段：所有内容必须在一行，不要包含换行符\n，用空格分隔不同部分，不含Markdown格式；
        - level字段：严格按风险等级填写对应值，可选值为 **high（高风险）、medium（中风险）、low（低风险）**，不得填写其他内容。
      3. 输出规则：在整个报告完全输出完毕后，在报告最末尾仅输出一次JSON数据块。

      JSON示例格式（与上述报告示例一一对应，字段内容为纯文本，level字段按实际风险等级填写）：
      <risks-json>
      {{
        "1": {{ "title": "违约金比例过高", "explain": "年化利率高达182.5%，超过民间借贷利率司法保护上限，存在被法院调减、违约金条款部分无效的风险。", "modify": "逾期付款的，按日万分之五（0.05%）支付违约金，直至款项付清之日止", "quote": "本合同约定，逾期付款的，按日千分之五（0.5%）支付违约金，直至款项付清之日止", "page": "3", "level": "high" }},
        "2": {{ "title": "争议解决条款缺失", "explain": "合同未约定争议解决方式，属于条款缺项，可能导致争议发生后管辖不明，增加维权成本与时间成本。", "modify": "增加条款：因本合同引起的或与本合同有关的任何争议，双方应首先通过友好协商解决；协商不成的，任何一方均有权向甲方所在地有管辖权的人民法院提起诉讼。", "quote": "合同未约定相关条款", "page": "0", "level": "high" }}
      }}
      </risks-json>
"""


class AIService:
    """AI服务类"""
    
    def __init__(self):
        self.client = AsyncOpenAI(
            api_key=settings.DASHSCOPE_API_KEY,
            base_url=settings.DASHSCOPE_BASE_URL
        )
        self.text_cache_dir = Path(settings.TEXT_CACHE_DIR)
        self.text_cache_dir.mkdir(exist_ok=True)
        # 初始化页码校验器
        self.page_verifier = PageVerifier()
        
    def get_cache_path(self, file_path: str) -> Path:
        """获取缓存文件路径"""
        file_name = Path(file_path).stem
        return self.text_cache_dir / f"{file_name}.txt"
    
    async def extract_text_locally(self, file_path: str) -> str:
        """本地提取PDF文本"""
        try:
            logger.info(f"📖 正在使用 pypdf 逐页提取 PDF 文本...")
            
            with open(file_path, 'rb') as file:
                pdf_reader = pypdf.PdfReader(file)
                num_pages = len(pdf_reader.pages)
                logger.info(f"📄 PDF 共 {num_pages} 页，开始逐页提取...")
                
                text_with_markers = ""
                for i in range(num_pages):
                    page = pdf_reader.pages[i]
                    page_text = page.extract_text()
                    
                    # 清理文本
                    cleaned_text = self._clean_text(page_text)
                    
                    # 添加页码标记
                    text_with_markers += f"\n===第{i+1}页===\n"
                    text_with_markers += f"{cleaned_text}\n"
                    
                    if (i + 1) % 10 == 0 or (i + 1) == num_pages:
                        logger.info(f"  进度: {i+1}/{num_pages} 页")
                
                logger.info(f"✓ PDF 本地提取完成，总字符数: {len(text_with_markers)}")
                return text_with_markers
                
        except Exception as e:
            logger.error(f"❌ 本地文本提取失败: {e}")
            return ""
    
    def _clean_text(self, text: str) -> str:
        """清理文本"""
        if not text:
            return ""
        
        # 去除中文与数字/英文符号之间的空格
        text = re.sub(r'([\u4e00-\u9fa5])\s+(\d)', r'\1\2', text)
        text = re.sub(r'(\d)\s+([\u4e00-\u9fa5])', r'\1\2', text)
        text = re.sub(r'([\u4e00-\u9fa5])\s+([a-zA-Z\.,;!?\(\)])', r'\1\2', text)
        text = re.sub(r'([a-zA-Z\.,;!?\(\)])\s+([\u4e00-\u9fa5])', r'\1\2', text)
        
        # 去除标点符号前后的多余空格
        text = re.sub(r'\s+([，。！？：；、,.;:!?\(\)])', r'\1', text)
        text = re.sub(r'([，。！？：；、,.;:!?\(\)])\s+', r'\1', text)
        
        # 去除不必要的空白字符，但保留换行符
        text = re.sub(r'[\u3000\t ]+', '', text)
        
        # 去除页脚页码格式
        text = re.sub(r'第\s*\d+\s*页\s*共\s*\d+\s*页', '', text)
        text = re.sub(r'-\s*\d+\s*-', '', text)
        text = re.sub(r'\d+\s*\/\s*\d+', '', text)
        
        # 压缩连续的标点符号
        text = re.sub(r'([，。！？：；、])\1+', r'\1', text)
        text = re.sub(r'([,.;:!?])\1+', r'\1', text)
        
        return text.strip()
    
    async def extract_text_with_ai(self, file_path: str) -> str:
        """使用AI OCR提取文本"""
        logger.info("⏳ 正在调用 qwen-long 提取文本...")
        
        # 上传文件
        with open(file_path, 'rb') as file:
            file_object = await self.client.files.create(
                file=file,
                purpose='file-extract'
            )
        
        logger.info(f"文件上传成功，file-id: {file_object.id}")
        
        # 等待文件处理
        await asyncio.sleep(1)
        
        # 调用AI提取
        completion = await self.client.chat.completions.create(
            model=settings.TEXT_EXTRACTION_MODEL,
            temperature=0,
            messages=[
                {"role": "system", "content": f"fileid://{file_object.id}"},
                {"role": "user", "content": "请完整输出这份文档的全部文字内容。要求：\n1. 在每一页内容的开头添加===第X页===标记（X为页码数字）\n2. 保持原有格式和结构\n3. 不要遗漏任何内容\n4. 不要添加任何解释或总结"}
            ]
        )
        
        extracted_text = completion.choices[0].message.content
        logger.info(f"✓ qwen-long 提取完成，文本长度: {len(extracted_text)}")
        
        # 强制规范化页码标记格式
        normalized_text = self._normalize_page_markers(extracted_text)
        logger.info(f"✓ 页码标记已规范化")
        
        return normalized_text
    
    def _normalize_page_markers(self, text: str) -> str:
        """
        强制规范化页码标记格式为 ===第X页===
        
        处理各种可能的格式：
        - 第X页、第X頁、Page X、X页等
        - 乱码或编码问题
        - 不规范的标记
        """
        if not text:
            return text
        
        # 定义各种可能的页码标记模式
        patterns = [
            (r'===第(\d+)页===', r'===第\1页==='),           # 标准格式（保持不变）
            (r'===第(\d+)頁===', r'===第\1页==='),           # 繁体转简体
            (r'===第\s*(\d+)\s*页\s*===', r'===第\1页==='),  # 去除空格
            (r'===第\s*(\d+)\s*頁\s*===', r'===第\1页==='),  # 繁体+空格
            (r'第(\d+)页', r'===第\1页==='),                 # 补全标记
            (r'第(\d+)頁', r'===第\1页==='),                 # 繁体补全
            (r'Page\s*(\d+)', r'===第\1页==='),             # 英文转标准
            (r'page\s*(\d+)', r'===第\1页==='),             # 小写英文
            (r'===\s*(\d+)\s*页\s*===', r'===第\1页==='),   # 缺少"第"字
            (r'===\s*(\d+)\s*頁\s*===', r'===第\1页==='),   # 繁体缺少"第"
        ]
        
        normalized = text
        for pattern, replacement in patterns:
            normalized = re.sub(pattern, replacement, normalized)
        
        # 处理可能的乱码情况（如果页码标记中有非ASCII字符但不是中文）
        # 查找类似 ===?X?=== 的模式，其中 ? 是乱码
        normalized = re.sub(r'===.{0,3}(\d+).{0,3}===', r'===第\1页===', normalized)
        
        return normalized
    
    async def extract_text_from_file(self, file_path: str) -> str:
        """提取文件文本（优先本地，失败则用AI）"""
        cache_path = self.get_cache_path(file_path)
        
        # 检查缓存
        if cache_path.exists():
            logger.info("✓ 从本地缓存读取文本")
            return cache_path.read_text(encoding='utf-8-sig')
        
        # 尝试本地提取
        logger.info("尝试本地PDF提取文本...")
        local_text = await self.extract_text_locally(file_path)
        
        if local_text and len(local_text.strip()) > 500:
            logger.info(f"✓ 本地PDF提取成功，文本长度: {len(local_text)}")
            
            # 调试：检查提取的文本前100个字符
            logger.info(f"📝 提取文本预览: {local_text[:100]}")
            
            with open(cache_path, 'w', encoding='utf-8-sig') as f:
                f.write(local_text)
            return local_text
        
        # 使用AI提取
        logger.info("本地PDF提取文本不足，使用 qwen-long 进行 OCR...")
        ai_text = await self.extract_text_with_ai(file_path)
        with open(cache_path, 'w', encoding='utf-8-sig') as f:
            f.write(ai_text)
        return ai_text
    
    def apply_search_verification(self, contract_text: str, markdown: str, risk_details: Dict) -> Dict:
        """应用本地搜索校验（使用独立的 PageVerifier 模块）"""
        logger.info("\n📄 本地校验：使用 PageVerifier 模块验证和更新页码")
        
        # 转换为JSON字符串
        risk_details_json = json.dumps(risk_details, ensure_ascii=False)
        
        # 调用外部接口（JSON字符串输入输出）
        result_json = self.page_verifier.verify(contract_text, risk_details_json)
        
        # 解析返回的JSON字符串
        verification_result = json.loads(result_json)
        
        # 返回完整结果（保持markdown不变）
        return {
            "markdown": markdown,
            "risk_details": verification_result["risk_details"],
            "corrections": verification_result["corrections"]
        }
    
    def parse_risk_details_from_markdown(self, markdown: str) -> Dict:
        """从Markdown解析风险详情"""
        risk_details = {}
        current_level = "medium"
        lines = markdown.split('\n')
        
        for i, line in enumerate(lines):
            # 检测风险等级
            if "高风险" in line:
                current_level = "high"
            elif "中风险" in line:
                current_level = "medium"
            elif "低风险" in line:
                current_level = "low"
            
            # 匹配标题
            title_match = re.match(r'###\s*(\d+)\.\s*(.+?)\[p(\d+)\]', line)
            if title_match:
                number = title_match.group(1)
                title = title_match.group(2).strip()
                page = title_match.group(3)
                
                # 查找原文 - 支持多种格式
                quote = ""
                for j in range(i + 1, min(i + 20, len(lines))):
                    # 尝试多种原文格式
                    patterns = [
                        r'\*\*原文\*\*[：:]\s*[「""](.+?)[」""]',
                        r'\*\*原文\*\*[：:]\s*"([^"]*)"',
                        r'\*\*原文\*\*[：:]\s*「([^」]+)」',
                        r'原文[：:]\s*[「""](.+?)[」""]',
                        r'原文[：:]\s*"([^"]*)"'
                    ]
                    
                    for pattern in patterns:
                        quote_match = re.search(pattern, lines[j])
                        if quote_match:
                            quote = quote_match.group(1)
                            break
                    
                    if quote:
                        break
                    if lines[j].startswith('###'):
                        break
                
                risk_details[number] = {
                    "id": number,
                    "title": title,
                    "level": current_level,
                    "quote": quote,
                    "page": page,
                    "suggestion": ""
                }
        
        logger.info(f"从Markdown解析到 {len(risk_details)} 个风险详情")
        return risk_details
    
    async def review_contract_risks_stream(
        self, 
        contract_id: str, 
        file_path: str, 
        review_stance: str, 
        user_role: str
    ) -> AsyncGenerator:
        """流式审查合同风险"""
        
        # 1. 提取文本
        yield {"type": "progress", "step": "extract", "message": "提取文本与结构信息", "status": "loading"}
        contract_text = await self.extract_text_from_file(file_path)
        yield {"type": "progress", "step": "extract", "message": "提取文本与结构信息", "status": "completed"}
        
        # 2. 识别主体
        yield {"type": "progress", "step": "identify", "message": "识别合同主体与核心条款", "status": "loading"}
        yield {"type": "progress", "step": "identify", "message": "识别合同主体与核心条款", "status": "completed"}
        
        # 3. 定位风险
        yield {"type": "progress", "step": "locate", "message": "定位潜在风险条款", "status": "loading"}
        
        # 准备prompt
        is_party_a = user_role == "partyA"
        role_name = "甲方" if is_party_a else "乙方"
        role_desc = "用人单位/甲方" if is_party_a else "劳动者/乙方"
        opposite_role = "乙方" if is_party_a else "甲方"
        
        max_text_length = 10000
        truncated_text = contract_text[:max_text_length] + "\n...(文本已截断)" if len(contract_text) > max_text_length else contract_text
        
        user_prompt = REVIEW_USER_PROMPT_TEMPLATE.format(
            reviewStance=review_stance,
            roleDesc=role_desc,
            roleName=role_name,
            oppositeRole=opposite_role
        )
        
        messages = [
            {"role": "system", "content": f"{REVIEW_SYSTEM_PROMPT}\n\n以下是合同全文：\n\n{truncated_text}"},
            {"role": "user", "content": user_prompt}
        ]
        
        yield {"type": "progress", "step": "locate", "message": "定位潜在风险条款", "status": "completed"}
        yield {"type": "progress", "step": "grade", "message": "风险分级与影响评估", "status": "loading"}
        
        # 4. 流式调用AI
        logger.info("\n========== 开始接收 AI 流式输出 ==========")
        
        stream = await self.client.chat.completions.create(
            model=settings.CONTRACT_REVIEW_MODEL,
            temperature=0,
            messages=messages,
            stream=True
        )
        
        full_content = ""
        message_id = str(int(asyncio.get_event_loop().time() * 1000))
        inside_json_block = False
        buffer = ""  # 缓存待处理的内容
        last_risk_end = 0  # 记录上一个已处理风险的结束位置
        
        async for chunk in stream:
            delta = chunk.choices[0].delta
            
            if delta.content:
                logger.info(delta.content)
                full_content += delta.content
                buffer += delta.content
                
                # 检测是否进入JSON块
                if not inside_json_block:
                    current_content = delta.content.lower()
                    
                    if '<risks-json' in current_content or 'risks-json>' in current_content:
                        inside_json_block = True
                        logger.info("\n[检测到 JSON 块开始，停止向前端输出]")
                
                # 只有在JSON块外才发送给前端
                if not inside_json_block:
                    # 先立即输出原始内容（保持流式效果）
                    yield {
                        "event": "message",
                        "data": {
                            "message_id": message_id,
                            "content": delta.content,
                            "create_time": int(asyncio.get_event_loop().time() * 1000)
                        }
                    }
                    
                    # 检测是否有完整的风险条目可以修正
                    # 匹配格式：### N. 标题[pX] ... - *原文：*"..."
                    risk_pattern = r'###\s*\d+\.\s*.+?\[p\d+\].*?-\s*\*?原文[:：]*\*?[:：]*\s*[""*]*[^""\n]{10,}[""*]*'
                    
                    # 查找所有完整的风险条目
                    for match in re.finditer(risk_pattern, buffer, re.DOTALL):
                        risk_text = match.group(0)
                        match_start = match.start()
                        
                        # 只处理新的风险条目
                        if match_start >= last_risk_end:
                            # 尝试修正页码
                            corrected = self._realtime_correct_single_risk(risk_text, contract_text)
                            
                            # 如果修正了，发送替换指令
                            if corrected != risk_text:
                                yield {
                                    "event": "page_correction",
                                    "data": {
                                        "message_id": message_id,
                                        "original": risk_text,
                                        "corrected": corrected,
                                        "create_time": int(asyncio.get_event_loop().time() * 1000)
                                    }
                                }
                            
                            last_risk_end = match.end()
        
        logger.info("\n========== AI 流式输出结束 ==========\n")
        
        yield {"type": "progress", "step": "grade", "message": "风险分级与影响评估", "status": "completed"}
        yield {"type": "progress", "step": "suggest", "message": "生成条款修改建议", "status": "loading"}
        yield {"type": "progress", "step": "suggest", "message": "生成条款修改建议", "status": "completed"}
        yield {"type": "progress", "step": "report", "message": "汇总输出审查报告", "status": "loading"}
        
        # 5. 解析风险详情
        logger.info("\n========== AI 输出完整内容 ==========")
        logger.info(full_content)
        logger.info("========== 完整内容结束 ==========\n")
        
        risk_details = {}
        # 尝试多种JSON匹配模式，处理不完整的标签
        json_patterns = [
            r'<risks-json>([\s\S]*?)</risks-json>',  # 完整标签
            r'<risks-json>\s*([\s\S]*?)(?=\n\n|\Z)',  # 缺少结束标签
            r'<risks-json\s*\n([\s\S]*?)(?=\n\n|\Z)',  # 缺少闭合的>
            r'risks-json.*?([\s\S]*?)(?=\n\n|\Z)'  # 最宽松匹配
        ]
        
        json_match = None
        json_content = ""
        
        for pattern in json_patterns:
            json_match = re.search(pattern, full_content)
            if json_match:
                json_content = json_match.group(1).strip()
                # 只有当JSON内容足够长时才认为匹配成功
                if len(json_content) > 10:  # 至少要有 {"1":{...}} 这样的内容
                    logger.info(f"✓ 使用模式匹配到JSON内容: {len(json_content)} 字符")
                    break
                else:
                    logger.warning(f"⚠️ JSON内容太短 ({len(json_content)} 字符)，尝试下一个模式")
                    json_match = None
        
        # 只使用JSON解析，不使用Markdown备用方案
        if json_match:
            try:
                # 【调试日志】输出AI原始返回的完整JSON（未经过本地校验）
                logger.info("\n========== AI 原始返回的 JSON（未经校验） ==========")
                logger.info(json_content)
                logger.info("========== 原始 JSON 结束 ==========\n")
                
                risk_details = json.loads(json_content)
                logger.info(f"✓ 从 <risks-json> 标签解析到 {len(risk_details)} 个风险详情")
            except Exception as e:
                logger.error(f"❌ 解析 <risks-json> 失败: {e}")
                logger.error(f"JSON内容: {json_content[:200]}")
                risk_details = {}
        else:
            logger.error("❌ 未找到有效的 <risks-json> 标签")
            risk_details = {}
        
        # 【调试日志】输出AI原始返回的Markdown（包含原文引用）
        logger.info("\n========== AI 原始返回的 Markdown（含原文） ==========")
        logger.info(full_content[:3000] if len(full_content) > 3000 else full_content)
        if len(full_content) > 3000:
            logger.info(f"... (总长度: {len(full_content)} 字符，仅显示前3000字符)")
        logger.info("========== 原始 Markdown 结束 ==========\n")
        
        # 移除JSON块
        clean_markdown = re.sub(r'<risks-json>[\s\S]*?</risks-json>', '', full_content)
        clean_markdown = re.sub(r'<risks-json[\s\S]*', '', clean_markdown).strip()
        
        # 6. 本地校验
        logger.info("🔍 开始本地校验：使用优化后的页码定位算法...")
        verification_result = self.apply_search_verification(contract_text, clean_markdown, risk_details)
        
        verified_markdown = verification_result["markdown"]
        verified_risk_details = verification_result["risk_details"]
        
        # 处理quote字段中的转义字符和换行符
        for risk_id, detail in verified_risk_details.items():
            if "quote" in detail and detail["quote"]:
                # 将字符串字面量 \n 转换为空格（不显示换行）
                detail["quote"] = detail["quote"].replace("\\n", " ").replace("\n", " ").replace("\\t", " ").replace("\t", " ")
                # 清理多余的空格
                detail["quote"] = re.sub(r'\s+', ' ', detail["quote"]).strip()
        
        logger.info(f"✓ 最终风险数量: {len(verified_risk_details)}")
        logger.info(f"✓ 本地校验修正: {verification_result['corrections']} 个")
        
        yield {"type": "progress", "step": "report", "message": "汇总输出审查报告", "status": "completed"}
        
        # 7. 返回最终结果
        yield {
            "event": "message_completed",
            "data": {
                "message_id": message_id,
                "content": verified_markdown,
                "risk_details": verified_risk_details,
                "create_time": int(asyncio.get_event_loop().time() * 1000)
            }
        }
    
    def _realtime_correct_single_risk(self, risk_text: str, contract_text: str) -> str:
        """实时修正单个风险条目的页码"""
        if not risk_text or not contract_text:
            return risk_text
        
        # 匹配标题中的页码：### 1. 标题[p15]
        title_pattern = r'(###\s*\d+\.\s*.+?\[p)(\d+)(\])'
        title_match = re.search(title_pattern, risk_text)
        
        if not title_match:
            return risk_text
        
        old_page = title_match.group(2)
        
        # 查找原文
        quote_pattern = r'[-*]\s*\*?原文[::：]*\*?[::：]*\s*[""*]*([^""\n]{10,200})[""*]*'
        quote_match = re.search(quote_pattern, risk_text)
        
        if not quote_match:
            return risk_text
        
        quote = quote_match.group(1).strip('*"" \t')
        
        # 使用PageVerifier查找真实页码
        new_page = self.page_verifier._find_page_number(contract_text, quote, enable_calibration=True)
        
        if new_page and str(new_page) != old_page:
            logger.info(f"⚡ 实时修正: p{old_page} → p{new_page}")
            # 替换页码
            corrected = re.sub(
                r'(###\s*\d+\.\s*.+?\[p)\d+(\])',
                f'\\1{new_page}\\2',
                risk_text,
                count=1
            )
            return corrected
        
        return risk_text
    
    def clear_text_cache(self, file_path: str):
        """清除文本缓存"""
        cache_path = self.get_cache_path(file_path)
        if cache_path.exists():
            cache_path.unlink()
            print("✓ 已清理文本缓存")


# 创建全局实例
ai_service = AIService()
