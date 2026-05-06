"""
页码校验模块 - 原文直接匹配

核心功能：根据引用原文在合同文本中定位页码
文本格式要求：合同文本需包含页码标记 ===第N页===
"""

import re
import logging
import json
from typing import Dict, List, Union

logger = logging.getLogger(__name__)


class PageVerifier:
    """
    页码校验器 - 使用原文直接匹配
    
    主方法：verify() - 校准风险详情的页码和原文，接收和返回JSON字符串
    """
    
    
    def _normalize_punctuation(self, text: str) -> str:
        """
        标点符号统一化
        
        将全角/半角标点符号统一为标准格式
        """
        if not text:
            return text
        
        # 标点符号映射表
        punct_map = {
            '，': ',', '。': '.', '！': '!', '？': '?',
            '：': ':', '；': ';', '、': ',', '（': '(',
            '）': ')', '【': '[', '】': ']', '《': '<',
            '》': '>', '"': '"', '"': '"', ''': "'", ''': "'",
            '—': '-', '…': '...', '～': '~',
            # 更多标点符号
            '·': '·', '※': '※', '℃': '℃', '％': '%',
            '‰': '‰', '§': '§'
        }
        
        for cn, en in punct_map.items():
            text = text.replace(cn, en)
        
        return text
    
    def _calibrate_quote(self, contract_text: str, quote: str, min_length: int = 8) -> str:
        """
        原文校准：修正AI生成的不准确原文
        
        算法：
        1. 统一标点符号格式
        2. 清理空白字符（包括换行符、制表符等）
        3. 先尝试直接匹配（最快）
        4. 如果失败，使用模糊匹配查找最相似片段
        5. 返回校准后的原文
        
        参数：
            contract_text: 合同文本
            quote: AI生成的原文（可能不准确）
            min_length: 最小匹配长度
        
        返回：
            校准后的原文
        """
        if not contract_text or not quote or len(quote) < min_length:
            return quote
        
        # 步骤1: 统一标点符号
        normalized_quote = self._normalize_punctuation(quote)
        normalized_contract = self._normalize_punctuation(contract_text)
        
        # 步骤2: 清理文本（去除空白字符，用于匹配）
        clean_quote = re.sub(r'[\u3000\s\n\r\t]+', '', normalized_quote)
        clean_contract = re.sub(r'[\u3000\s\n\r\t]+', '', normalized_contract)
        
        if len(clean_quote) < min_length:
            return quote
        
        # 步骤3: 尝试直接匹配（完全匹配）
        pos = clean_contract.find(clean_quote)
        if pos >= 0:
            return quote  # 完全匹配，无需校准
        
        # 步骤4: 模糊匹配 - 查找包含最多公共字符的片段
        quote_len = len(clean_quote)
        best_score = 0.0
        best_start = -1
        best_end = -1
        
        # 提取原文的关键特征（前10%和后10%的字符）
        key_start = clean_quote[:max(3, quote_len // 10)]
        key_end = clean_quote[-max(3, quote_len // 10):]
        
        # 在合同中查找包含关键特征的位置
        search_positions = []
        for match in re.finditer(re.escape(key_start[:3]), clean_contract):
            search_positions.append(match.start())
        
        # 在每个候选位置计算匹配度
        for start_pos in search_positions:
            # 窗口大小：原文长度的80%-120%
            for window_size in range(int(quote_len * 0.8), int(quote_len * 1.2) + 1):
                if start_pos + window_size > len(clean_contract):
                    break
                
                candidate = clean_contract[start_pos:start_pos + window_size]
                
                # 快速计算匹配度（字符匹配比例）
                matches = sum(1 for i, c in enumerate(clean_quote) if i < len(candidate) and c == candidate[i])
                score = matches / max(len(clean_quote), len(candidate))
                
                if score > best_score:
                    best_score = score
                    best_start = start_pos
                    best_end = start_pos + window_size
        
        # 如果找到较好的匹配（>0.6），返回校准后的原文
        if best_score > 0.6 and best_start >= 0:
            # 映射回原始文本位置
            original_start = self._map_clean_to_original(contract_text, best_start)
            original_end = self._map_clean_to_original(contract_text, best_end)
            
            if original_start >= 0 and original_end > original_start:
                calibrated = contract_text[original_start:original_end].strip()
                if calibrated:
                    logger.info(f"✓ 原文校准: 相似度={best_score:.2f}, {len(quote)}字 -> {len(calibrated)}字")
                    return calibrated
        
        # 未找到合适匹配，返回原文
        return quote
    
    def _map_clean_to_original(self, original_text: str, clean_pos: int) -> int:
        """
        将清理后文本的位置映射回原始文本位置
        
        参数：
            original_text: 原始文本
            clean_pos: 清理后文本中的位置
        
        返回：
            原始文本中的位置
        """
        clean_count = 0
        for i, char in enumerate(original_text):
            if not re.match(r'[\u3000\s\n\r\t]', char):
                if clean_count == clean_pos:
                    return i
                clean_count += 1
        return -1
    
    def _find_page_number(self, contract_text: str, quote: str, enable_calibration: bool = True) -> Union[str, None]:
        """
        精准页码查找：根据引用原文查找页码
        
        算法：
        1. 特殊情况处理
        2. 原文校准（修正AI幻觉）
        3. 在每个页码区间内查找原文
        4. 返回包含原文的页码
        
        参数：
            contract_text: 合同文本
            quote: 引用原文
            enable_calibration: 是否启用原文校准（默认启用）
        
        返回: 页码字符串 或 None（未找到）
        """
        if not contract_text or not quote:
            return None
        
        # 特殊情况
        if quote == "合同未约定相关条款":
            return "0"
        
        # 步骤1: 原文校准（修正AI幻觉）
        calibrated_quote = quote
        if enable_calibration:
            calibrated_quote = self._calibrate_quote(contract_text, quote)
        
        # 步骤2: 清理原文
        clean_quote = re.sub(r'[\u3000\s\n\r\t]+', '', calibrated_quote)
        
        if not clean_quote:
            return None
        
        # 步骤3: 找到所有页码标记
        page_markers = list(re.finditer(r'===第(\d+)页===', contract_text))
        
        if not page_markers:
            return None
        
        # 步骤4: 在每个页码区间内查找原文
        # 收集所有匹配的页码
        matching_pages = []
        
        for i, marker in enumerate(page_markers):
            page_num = int(marker.group(1))
            start_pos = marker.end()
            
            # 确定区间结束位置
            if i + 1 < len(page_markers):
                end_pos = page_markers[i + 1].start()
            else:
                end_pos = len(contract_text)
            
            # 提取这个页码区间的文本并清理
            page_content = contract_text[start_pos:end_pos]
            clean_page_content = re.sub(r'[\u3000\s\n\r\t]+', '', page_content)
            
            # 检查原文是否在这个区间内
            if clean_quote in clean_page_content:
                match_pos = clean_page_content.find(clean_quote)
                matching_pages.append({
                    'page': page_num,
                    'position': start_pos + match_pos,  # 在原文中的位置
                    'page_start': start_pos,
                    'match_pos': match_pos  # 在页面内的位置
                })
        
        # 如果没有找到匹配
        if not matching_pages:
            return None
        
        # 如果只有一个匹配，直接返回
        if len(matching_pages) == 1:
            return str(matching_pages[0]['page']) if matching_pages[0]['page'] > 0 else "0"
        
        # 如果有多个匹配，选择最靠前的（第一次出现的位置）
        # 这样可以避免重复内容导致的页码错误
        best_match = min(matching_pages, key=lambda x: x['position'])
        logger.info(f"原文在多个页面出现，选择第一次出现的页面: p{best_match['page']} (共{len(matching_pages)}个匹配)")
        
        return str(best_match['page']) if best_match['page'] > 0 else "0"
    
    def verify(
        self,
        contract_text: str,
        risk_details_json: str
    ) -> str:
        """
        主方法：校准风险详情的页码和原文
        
        这是 PageVerifier 的主要接口，提供简单易用的调用方式。
        
        参数：
            contract_text: 完整的合同文本（需包含页码标记 ===第N页===）
            risk_details_json: 风险详情JSON字符串
                格式: {"1": {"title": "...", "quote": "...", "page": "...", "level": "..."}}
        
        返回：
            str: JSON字符串 {"risk_details": {...}, "corrections": 2}
        
        示例：
            verifier = PageVerifier()
            
            # 输入JSON字符串
            risk_details_json = '{"1": {"title": "违约金比例过高", "quote": "...", "page": "15", "level": "high"}}'
            
            # 调用主方法
            result_json = verifier.verify(contract_text, risk_details_json)
            
            # 输出也是JSON字符串
            print(result_json)
        """
        try:
            # 解析输入的JSON字符串
            risk_details = json.loads(risk_details_json)
            
            # 执行校验逻辑
            if not contract_text or not risk_details:
                result = {
                    "risk_details": risk_details,
                    "corrections": 0
                }
            else:
                corrections = 0
                logger.info(f"开始批量校验，共 {len(risk_details)} 个风险项")
                
                for risk_id, detail in risk_details.items():
                    original_quote = detail.get("quote", "")
                    old_page = detail.get("page", "0")
                    
                    # 如果原文为空，保持AI返回的原始值，不做处理
                    if not original_quote or not original_quote.strip():
                        continue
                    
                    # 原文校准（不strip，保留原始格式）
                    calibrated_quote = self._calibrate_quote(contract_text, original_quote)
                    
                    # 查找真实页码（使用校准后的原文）
                    new_page = self._find_page_number(contract_text, calibrated_quote, enable_calibration=False)
                    
                    # 调试信息
                    if original_quote != calibrated_quote:
                        logger.info(f"风险#{risk_id} 原文已校准")
                    else:
                        logger.info(f"风险#{risk_id} 原文无需校准")
                    
                    # 始终确保quote字段存在（使用校准后的原文）
                    detail["quote"] = calibrated_quote
                    
                    # 如果未找到页码，保持原页码
                    if new_page is None:
                        logger.info(f"风险#{risk_id} 未找到页码，保持原页码 p{old_page}")
                        continue
                    
                    # 更新页码
                    if new_page != old_page:
                        detail["page"] = new_page
                        corrections += 1
                        logger.info(f"✓ 页码更新: 风险#{risk_id} p{old_page} → p{new_page}")
                
                logger.info(f"批量校验完成，修正 {corrections} 个页码")
                
                result = {
                    "risk_details": risk_details,
                    "corrections": corrections
                }
            
            # 返回JSON字符串
            return json.dumps(result, ensure_ascii=False, indent=2)
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON格式错误: {str(e)}")
            return risk_details_json  # 解析失败，返回原始输入
        except Exception as e:
            logger.error(f"处理错误: {str(e)}")
            return risk_details_json  # 处理失败，返回原始输入
    
    
