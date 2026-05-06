import React, { useState, useEffect } from 'react';
import { Calendar, FileText, User, Trash2, Edit, Save, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Contract } from '../types';
import { contractAPI } from '../services/api';
import { ChatReviewPanel } from './ChatReviewPanel';



interface DetailPanelProps {
  contract: Contract | null;
  onDelete: () => void;
  onEdit: (id: string, data: Partial<Contract>) => void;
}

export const DetailPanel: React.FC<DetailPanelProps> = ({ contract, onDelete, onEdit }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [selectedParty, setSelectedParty] = useState<'A' | 'B' | ''>('');
  const [showAnalysisResult, setShowAnalysisResult] = useState(false);
  const [showChatReview, setShowChatReview] = useState(false);
  const [activeTab, setActiveTab] = useState<'review' | 'summary' | 'entity'>('review');
  const [expandedRisks, setExpandedRisks] = useState<Set<number>>(new Set([0]));
  const [risks, setRisks] = useState<any[]>([]);
  const [isLoadingRisks, setIsLoadingRisks] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState('');
  const [markdownContent, setMarkdownContent] = useState('');
  const [riskDetails, setRiskDetails] = useState<Record<string, any>>({});
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['basic']));
  const [summary, setSummary] = useState<any>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [entities, setEntities] = useState<any>(null);
  const [isLoadingEntities, setIsLoadingEntities] = useState(false);
  const [showEntityConfirm, setShowEntityConfirm] = useState(false);
  const [manualQueryName, setManualQueryName] = useState('');
  const [editData, setEditData] = useState({
    title: '',
    contractType: '',
    partyA: '',
    partyB: '',
    amount: '',
    signDate: '',
    description: ''
  });

  const contractTypes = [
    '通用合同',
    '买卖合同',
    '房屋租赁合同',
    '借贷合同',
    '委托合同',
    '保密合同',
    '承揽合同',
    '中介合同',
    '保证合同',
    '融资租赁合同',
    '运输合同',
    '行纪合同',
    '供用电、水、气、热力合同',
    '物业服务合同',
    '工程施工合同',
    '股权转让合同',
    '保理合同',
    '赠与合同',
    '仓储合同',
    '劳动合同',
    '继承协议',
    '增资协议',
    '劳务外包合同',
    '股权代持合同',
    '特许经营合同',
    '广告合作合同',
    '政府采购合同',
    '软件许可合同',
    '竞业限制合同',
    '知识产权许可合同',
    '知识产权转让合同',
    '投资意向书',
    '预约合同',
    '债权转让合同',
    'MCN-达人合作合同'
  ];

  useEffect(() => {
    if (contract) {
      setEditData({
        title: contract.title || '',
        contractType: contract.contractType || '',
        partyA: contract.partyA || '',
        partyB: contract.partyB || '',
        amount: contract.amount || '',
        signDate: contract.signDate || '',
        description: contract.description || ''
      });
    }
  }, [contract]);

  const handleSave = () => {
    if (contract) {
      onEdit(contract.id, editData);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    if (contract) {
      setEditData({
        title: contract.title || '',
        contractType: contract.contractType || '',
        partyA: contract.partyA || '',
        partyB: contract.partyB || '',
        amount: contract.amount || '',
        signDate: contract.signDate || '',
        description: contract.description || ''
      });
    }
    setIsEditing(false);
  };

  const handleOpenAnalysis = () => {
    if (contract) {
      setSelectedParty('');
      setShowAnalysisModal(true);
    }
  };

  const handleStartAnalysis = async () => {
    if (!contract) return;
    
    const reviewStance = selectedParty === 'A' ? contract.partyA : contract.partyB;
    console.log('开始审查，选择立场:', reviewStance);
    
    setShowAnalysisModal(false);
    setShowAnalysisResult(true);
    setActiveTab('review');
    setIsLoadingRisks(true);
    setStreamingStatus('AI 正在审查合同...');
    setMarkdownContent('');
    setRiskDetails({});
    
    // 使用流式 API（类似 Coze 的 SSE 格式）
    contractAPI.reviewContractStream(
      contract.id,
      reviewStance || '',
      // onContent: 收到 Markdown 文本片段，逐字追加
      (content) => {
        setMarkdownContent(prev => prev + content);
      },
      // onComplete: 完成，收到完整内容和风险映射
      (fullContent, riskDetailsData) => {
        console.log('审查完成，完整内容长度:', fullContent.length);
        console.log('风险映射:', riskDetailsData);
        setRiskDetails(riskDetailsData);
        setIsLoadingRisks(false);
        setStreamingStatus('');
      },
      // onError: 错误处理
      (error) => {
        console.error('审查失败:', error);
        alert('AI 审查失败，请检查 API Key 配置或稍后重试');
        setShowAnalysisResult(false);
        setIsLoadingRisks(false);
        setStreamingStatus('');
        setMarkdownContent('');
      }
    );
  };

  const toggleRisk = (index: number) => {
    const newExpanded = new Set(expandedRisks);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedRisks(newExpanded);
  };

  const toggleAllRisks = () => {
    const currentRisks = risks.length > 0 ? risks : mockRisks;
    if (expandedRisks.size === currentRisks.length) {
      // 全部展开状态，点击后全部收起
      setExpandedRisks(new Set());
    } else {
      // 部分或全部收起状态，点击后全部展开
      setExpandedRisks(new Set(currentRisks.map((_, index) => index)));
    }
  };

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const loadSummary = async () => {
    if (!contract || summary) return;
    
    setIsLoadingSummary(true);
    try {
      const result = await contractAPI.generateSummary(contract.id);
      setSummary(result.summary);
    } catch (error) {
      console.error('生成摘要失败:', error);
    } finally {
      setIsLoadingSummary(false);
    }
  };

  // 切换到合同摘要标签时自动加载
  useEffect(() => {
    if (activeTab === 'summary' && showAnalysisResult && !summary && !isLoadingSummary) {
      loadSummary();
    }
  }, [activeTab, showAnalysisResult]);

  const loadEntities = async () => {
    if (!contract || entities) return;
    
    setIsLoadingEntities(true);
    try {
      const userRole = selectedParty === 'A' ? 'partyA' : 'partyB';
      const result = await contractAPI.reviewEntities(contract.id, userRole);
      setEntities(result.entities);
    } catch (error) {
      console.error('主体审查失败:', error);
      alert('主体审查失败：' + (error as Error).message);
    } finally {
      setIsLoadingEntities(false);
    }
  };

  // 切换到主体审查标签时显示确认框
  useEffect(() => {
    if (activeTab === 'entity' && showAnalysisResult && !entities && !isLoadingEntities && !showEntityConfirm) {
      setShowEntityConfirm(true);
    }
  }, [activeTab, showAnalysisResult]);

  const handleConfirmEntityReview = async () => {
    setShowEntityConfirm(false);
    await loadEntities();
  };

  const handleCancelEntityReview = () => {
    setShowEntityConfirm(false);
  };

  // 模拟风险数据
  const mockRisks = [
    {
      id: 1,
      title: '主体组织机构信息是否匹配',
      description: '主体识别为公司时且有组织机构代码，但该名字无法查出工商信息或查出的组织机构代码与填写的不匹配',
      suggestion: '根据公司名称小理科技有限公司无法查询到统一社会信用代码，请核查！'
    },
    {
      id: 2,
      title: '违约金比例过高风险',
      description: '合同约定的违约金比例超过法律规定的合理范围，可能被法院调整',
      suggestion: '合同约定违约金为合同总价的30%，建议调整为不超过20%，以避免被认定为过高而被法院调减。'
    },
    {
      id: 3,
      title: '付款条件不明确',
      description: '付款时间、付款方式、付款条件等关键信息描述不清晰，容易产生争议',
      suggestion: '建议明确约定：货到7个工作日内付款，通过银行转账方式支付至指定账户，并提供发票作为付款前提条件。'
    },
    {
      id: 4,
      title: '金额书写是否规范',
      description: '金额需保持大小写一致、大写以『元整』开头且含千分位',
      suggestion: '货物含税单价为：3200元（大写：人民币叁仟贰佰元整），合同含税总价为：¥320,000.00（大写：人民币叁拾贰万元整），税率为 13 %。'
    },
    {
      id: 5,
      title: '管辖权约定不利',
      description: '合同约定的管辖法院对己方不利，增加诉讼成本和难度',
      suggestion: '合同约定由对方所在地法院管辖，建议修改为：由合同签订地或被告所在地法院管辖，以便于己方维权。'
    },
    {
      id: 6,
      title: '知识产权归属不明',
      description: '合同未明确约定项目成果的知识产权归属，可能引发权属争议',
      suggestion: '建议增加条款：本项目产生的所有知识产权归甲方所有，乙方不得擅自使用或转让给第三方。'
    },
    {
      id: 7,
      title: '保密期限过短',
      description: '保密期限仅为1年，不足以保护商业秘密',
      suggestion: '建议将保密期限延长至合同终止后3年或5年，并明确保密信息的范围和违约责任。'
    },
    {
      id: 8,
      title: '免责条款过于宽泛',
      description: '对方的免责条款范围过大，可能导致己方无法追究对方责任',
      suggestion: '建议删除或限制"因不可抗力及其他不可归责于乙方的原因"等宽泛表述，明确列举具体免责情形。'
    },
    {
      id: 9,
      title: '交付期限不明确',
      description: '合同未明确约定具体的交付时间和验收标准，容易产生履行争议',
      suggestion: '建议明确约定：乙方应于2025年3月31日前完成交付，甲方收到后15个工作日内完成验收，逾期视为验收合格。'
    },
    {
      id: 10,
      title: '质保期限过短',
      description: '质保期仅为6个月，低于行业标准，不利于保护采购方权益',
      suggestion: '建议将质保期延长至12个月或18个月，并明确质保期内的免费维修、更换等服务内容。'
    },
    {
      id: 11,
      title: '缺少价格调整机制',
      description: '合同期限较长但未约定价格调整条款，原材料涨价风险由己方承担',
      suggestion: '建议增加条款：若原材料价格上涨超过10%，双方应协商调整合同价格，调整幅度不超过涨幅的80%。'
    },
    {
      id: 12,
      title: '合同解除条件不对等',
      description: '对方可以单方解除合同，但己方解除需满足严苛条件，权利义务不对等',
      suggestion: '建议修改为：任何一方在对方违约且经催告后15日内仍未改正的情况下，均有权解除合同。'
    },
    {
      id: 13,
      title: '税费承担约定不明',
      description: '合同未明确各项税费的承担主体，可能导致额外成本',
      suggestion: '建议明确约定：合同价款为含税价，增值税由乙方承担并开具13%税率的增值税专用发票。'
    },
    {
      id: 14,
      title: '不可抗力范围过宽',
      description: '不可抗力条款将政策变化、市场波动等可预见情形纳入，不符合法律规定',
      suggestion: '建议将不可抗力限定为：地震、洪水、战争等不能预见、不能避免且不能克服的客观情况，并要求24小时内通知对方。'
    },
    {
      id: 15,
      title: '数据安全责任不清',
      description: '合同涉及数据处理但未约定数据安全保护措施和泄露责任',
      suggestion: '建议增加条款：乙方应采取加密、访问控制等措施保护数据安全，如发生数据泄露应承担不低于¥500,000元的违约金。'
    },
    {
      id: 16,
      title: '验收标准模糊',
      description: '合同仅约定"符合行业标准"，未明确具体的验收指标和测试方法',
      suggestion: '建议明确验收标准：功能完整性达到100%，性能指标响应时间≤2秒，并发用户数≥1000人，Bug数量≤5个。'
    }
  ];

  // 高亮建议中的关键信息（数字、金额、代码等）
  const highlightSuggestion = (text: string) => {
    // 匹配金额、数字、代码等关键信息
    const parts = text.split(/(\d+[\d,]*\.?\d*%?|¥[\d,]+\.?\d*|[A-Z0-9]{15,}|『[^』]+』)/g);
    return parts.map((part, index) => {
      // 如果是数字、金额、代码或引号内容，用红色显示
      if (/(\d+[\d,]*\.?\d*%?|¥[\d,]+\.?\d*|[A-Z0-9]{15,}|『[^』]+』)/.test(part)) {
        return <span key={index} className="text-red-600 font-medium">{part}</span>;
      }
      return <span key={index}>{part}</span>;
    });
  };

  // 引用类型定义
  interface QuoteItem {
    id: number;
    text: string;
    page: number;
  }

  // 渲染带引用标记的Markdown风险说明，[1][2]等标记可点击，对应不同的引用
  const renderDescriptionWithRef = (description: string, quotes: QuoteItem[]) => {
    // 自定义渲染器，处理文本中的[1][2]等引用标记
    const renderTextWithRefs = (text: string) => {
      const parts = text.split(/(\[\d+\])/g);
      return parts.map((part, index) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (match) {
          const refId = parseInt(match[1], 10);
          // 根据id找到对应的引用
          const quoteItem = quotes?.find(q => q.id === refId);
          const quoteText = quoteItem?.text || '未找到引用';
          const quotePage = quoteItem?.page || 0;
          
          return (
            <span
              key={index}
              className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-blue-500 rounded cursor-pointer hover:bg-blue-600 transition-colors mx-0.5 align-middle"
              onClick={() => {
                console.log(`=== 引用 [${refId}] 信息 ===`);
                console.log('原文引用 (text):', quoteText);
                console.log('所在页码 (page):', quotePage);
                console.log('========================');
              }}
              title={`点击跳转：${quoteText}（第${quotePage}页）`}
            >
              {refId}
            </span>
          );
        }
        return <span key={index}>{part}</span>;
      });
    };

    // 递归处理children，将字符串中的[1]等标记转换为可点击元素
    const processChildren = (children: React.ReactNode): React.ReactNode => {
      return React.Children.map(children, (child) => {
        if (typeof child === 'string') {
          return renderTextWithRefs(child);
        }
        if (React.isValidElement(child) && child.props.children) {
          return React.cloneElement(child, {
            ...child.props,
            children: processChildren(child.props.children)
          } as any);
        }
        return child;
      });
    };

    return (
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0">{processChildren(children)}</p>,
          strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
          li: ({ children }) => <li>{processChildren(children)}</li>,
          code: ({ children }) => <code className="bg-gray-100 px-1 py-0.5 rounded text-sm text-red-600">{children}</code>,
        }}
      >
        {description}
      </ReactMarkdown>
    );
  };
  if (!contract) {
    return (
      <div className="w-[600px] bg-gradient-to-br from-gray-50 to-blue-50 border-l border-gray-200 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="mb-6 text-7xl animate-pulse">
            📋
          </div>
          <h3 className="text-2xl font-bold text-gray-800 mb-3 flex items-center justify-center gap-2">
            <span>合同详情</span>
            <span className="text-xl">📝</span>
          </h3>
          <p className="text-gray-600 mb-8 flex items-center justify-center gap-2">
            <span className="text-xl">👈</span>
            <span>请从左侧选择一份合同</span>
          </p>
          
          <div className="space-y-4 text-left bg-white rounded-xl p-6 shadow-lg max-w-sm mx-auto">
            <div className="flex items-start gap-3 text-sm text-gray-600">
              <span className="text-2xl">🔍</span>
              <div>
                <p className="font-semibold text-gray-800 mb-1">智能审查</p>
                <p>AI自动识别合同风险点</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm text-gray-600">
              <span className="text-2xl">📊</span>
              <div>
                <p className="font-semibold text-gray-800 mb-1">合同摘要</p>
                <p>快速了解合同核心内容</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm text-gray-600">
              <span className="text-2xl">🏢</span>
              <div>
                <p className="font-semibold text-gray-800 mb-1">主体审查</p>
                <p>验证企业工商信息真实性</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // AI 审查结果页面
  if (showAnalysisResult) {
    return (
      <div className="w-[600px] bg-white border-l border-gray-200 flex flex-col h-full">
        {/* 头部 */}
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold">合同详情</h2>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 text-sm rounded ${
                selectedParty === 'A' 
                  ? 'bg-blue-100 text-blue-700 font-medium' 
                  : 'bg-green-100 text-green-700 font-medium'
              }`}>
                {selectedParty === 'A' ? '甲方' : '乙方'}
              </span>
              <span className="text-sm text-gray-600">
                {selectedParty === 'A' ? contract.partyA : contract.partyB}
              </span>
            </div>
            <button
              onClick={() => setShowAnalysisResult(false)}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              返回
            </button>
          </div>
        </div>


        {/* 内容区域 */}
        <div className="flex-1 overflow-y-auto bg-gray-50">
          {activeTab === 'review' && (
            <div className="h-full flex flex-col">
              {/* 流式 Markdown 渲染区域 */}
              <div className="flex-1 overflow-y-auto p-6 bg-white">
                {/* 加载状态提示 */}
                {isLoadingRisks && !markdownContent && (
                  <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200 mb-4">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <p className="text-blue-700 text-sm">{streamingStatus || 'AI 正在审查合同...'}</p>
                  </div>
                )}
                
                {/* Markdown 内容渲染 */}
                {markdownContent && (
                  <div className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-h1:text-xl prose-h1:font-bold prose-h1:mb-4 prose-h1:border-b prose-h1:pb-2 prose-h2:text-lg prose-h2:font-semibold prose-h2:mt-6 prose-h2:mb-3 prose-h3:text-base prose-h3:font-medium prose-h3:mt-4 prose-h3:mb-2 prose-p:text-gray-700 prose-p:leading-relaxed prose-ul:my-2 prose-li:my-1 prose-strong:text-gray-900">
                    <ReactMarkdown
                      components={{
                        // 自定义 h3 渲染，从标题中提取编号和页码
                        h3: ({ children, ...props }: any) => {
                          const text = String(children);
                          // 匹配风险标题格式：数字. 标题 · p页码（支持跨页格式 p3-5）
                          const match = text.match(/^(\d+)\.\s*(.+?)\s*·\s*p(\d+(?:-\d+)?)$/);
                          
                          if (match) {
                            const riskNumber = match[1];  // 风险编号
                            const riskTitle = match[2];   // 风险标题
                            const pageRange = match[3];  // 页码或页码范围
                            const detail = riskDetails[riskNumber];
                            const isCrossPage = pageRange.includes('-');
                            
                            return (
                              <h3 {...props} className="text-base font-medium text-gray-900 mt-4 mb-2 flex items-center gap-2 flex-wrap">
                                <span>{riskNumber}. {riskTitle}</span>
                                {isCrossPage ? (
                                  // 跨页：显示两个页码按钮
                                  <>
                                    {pageRange.split('-').map((page, index) => (
                                      <button
                                        key={page}
                                        onClick={() => {
                                          if (detail) {
                                            console.log('=== 风险详情 ===');
                                            console.log('编号:', detail.id);
                                            console.log('标题:', detail.title);
                                            console.log('等级:', detail.level);
                                            console.log(`第${page}页原文:`, detail.pageQuotes?.[index]?.quote || detail.quote);
                                            console.log('================');
                                          } else {
                                            console.log('风险详情尚未加载，ID:', riskNumber);
                                          }
                                        }}
                                        className="inline-flex items-center justify-center h-6 px-2 text-xs font-medium text-purple-600 bg-purple-50 rounded hover:bg-purple-100 transition-colors cursor-pointer flex-shrink-0 border border-purple-200"
                                        title={`第${page}页${index === 0 ? '（起始页）' : '（结束页）'}`}
                                      >
                                        p{page}
                                      </button>
                                    ))}
                                  </>
                                ) : (
                                  // 单页：显示一个页码按钮
                                  <button
                                    onClick={() => {
                                      if (detail) {
                                        console.log('=== 风险详情 ===');
                                        console.log('编号:', detail.id);
                                        console.log('标题:', detail.title);
                                        console.log('等级:', detail.level);
                                        console.log('原文:', detail.quote);
                                        console.log('页码:', detail.page);
                                        console.log('================');
                                      } else {
                                        console.log('风险详情尚未加载，ID:', riskNumber);
                                      }
                                    }}
                                    className="inline-flex items-center justify-center h-6 px-2 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100 transition-colors cursor-pointer flex-shrink-0 border border-blue-200"
                                    title="点击查看风险详情"
                                  >
                                    p{pageRange}
                                  </button>
                                )}
                              </h3>
                            );
                          }
                          
                          // 不匹配页码格式的标题，尝试匹配普通格式
                          const simpleMatch = text.match(/^(\d+)\.\s*.+/);
                          if (simpleMatch) {
                            return (
                              <h3 {...props} className="text-base font-medium text-gray-900 mt-4 mb-2">
                                {text}
                              </h3>
                            );
                          }
                          
                          return <h3 {...props}>{children}</h3>;
                        }
                      }}
                    >
                      {markdownContent}
                    </ReactMarkdown>
                  </div>
                )}
                
                {/* 空状态 */}
                {!isLoadingRisks && !markdownContent && (
                  <div className="text-center text-gray-500 py-12">
                    <p>点击下方"重新审查"按钮开始分析</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* 底部按钮 */}
        <div className="p-4 border-t border-gray-200 bg-white">
          <div className="flex gap-3">
            <button
              onClick={handleStartAnalysis}
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg transition-colors"
            >
              重新审查
            </button>
            <button
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg transition-colors"
            >
              下载
            </button>
          </div>
        </div>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  return (
    <div className="w-[600px] bg-white border-l border-gray-200 flex flex-col h-full">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">合同详情</h3>
          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1 px-3 py-1.5 text-sm text-primary-600 hover:bg-primary-50 rounded transition-colors"
            >
              <Edit size={16} />
              编辑
            </button>
          )}
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-500 flex items-center gap-2 mb-1">
              <FileText size={16} />
              合同标题
            </label>
            {isEditing ? (
              <input
                type="text"
                value={editData.title}
                onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            ) : (
              <p className="text-sm font-medium">{contract.title}</p>
            )}
          </div>

          <div>
            <label className="text-sm text-gray-500 flex items-center gap-2 mb-1">
              <FileText size={16} />
              合同编号
            </label>
            <p className="text-sm font-medium">{contract.contractNumber}</p>
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">合同类型</label>
            {isEditing ? (
              <select
                value={editData.contractType}
                onChange={(e) => setEditData({ ...editData, contractType: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="" disabled>请选择类型</option>
                {contractTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm font-medium">{contract.contractType || '未设置'}</p>
            )}
          </div>

          <div>
            <label className="text-sm text-gray-500 flex items-center gap-2 mb-1">
              <Calendar size={16} />
              上传日期
            </label>
            <p className="text-sm font-medium">{formatDate(contract.uploadDate)}</p>
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">文件信息</label>
            <p className="text-sm break-all">
              {contract.fileName}
              <br />
              <span className="text-gray-500">{formatFileSize(contract.fileSize)}</span>
            </p>
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">描述</label>
            {isEditing ? (
              <textarea
                value={editData.description}
                onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                rows={3}
              />
            ) : (
              <p className="text-sm text-gray-700">{contract.description || '无'}</p>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 border-b border-gray-200">
        <h4 className="font-semibold text-sm mb-3">AI 识别信息</h4>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500">甲方</label>
            {isEditing ? (
              <input
                type="text"
                value={editData.partyA}
                onChange={(e) => setEditData({ ...editData, partyA: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            ) : (
              <p className="text-sm font-medium">{contract.partyA || '未识别'}</p>
            )}
          </div>
          <div>
            <label className="text-xs text-gray-500">乙方</label>
            {isEditing ? (
              <input
                type="text"
                value={editData.partyB}
                onChange={(e) => setEditData({ ...editData, partyB: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            ) : (
              <p className="text-sm font-medium">{contract.partyB || '未识别'}</p>
            )}
          </div>
          <div>
            <label className="text-xs text-gray-500">合同金额</label>
            {isEditing ? (
              <input
                type="text"
                value={editData.amount}
                onChange={(e) => setEditData({ ...editData, amount: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            ) : (
              <p className="text-sm font-medium">{contract.amount || '未识别'}</p>
            )}
          </div>
          <div>
            <label className="text-xs text-gray-500">签订日期</label>
            {isEditing ? (
              <input
                type="text"
                value={editData.signDate}
                onChange={(e) => setEditData({ ...editData, signDate: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            ) : (
              <p className="text-sm font-medium">{contract.signDate || '未识别'}</p>
            )}
          </div>
        </div>
      </div>

      {contract.signers && contract.signers.length > 0 && (
        <div className="p-6 border-b border-gray-200">
          <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <User size={16} />
            签署人 ({contract.signers.length})
          </h4>
          <div className="space-y-3">
            {contract.signers.map((signer, index) => (
              <div key={index} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{signer.name}</p>
                  <p className="text-xs text-gray-500">{signer.role}</p>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded ${
                    signer.status === 'signed'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {signer.status === 'signed' ? '已签署' : '待签署'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="p-6 mt-auto border-t border-gray-200">
        <div className="flex flex-col gap-2">
          {isEditing ? (
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                className="flex-1 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Save size={18} />
                保存
              </button>
              <button
                onClick={handleCancel}
                className="flex-1 bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <X size={18} />
                取消
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => setShowChatReview(true)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <FileText size={18} />
                AI分析
              </button>
              <button
                onClick={onDelete}
                className="w-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 size={18} />
                删除合同
              </button>
            </>
          )}
        </div>
      </div>

      {/* AI 分析弹窗 */}
      {showAnalysisModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowAnalysisModal(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4">AI 合同审查</h3>
            <p className="text-sm text-gray-600 mb-6">请准确识别合同风险，让合同审查更高效无忧。</p>
            
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <span className="text-red-500">*</span>审查立场
              </label>
              
              <div className="grid grid-cols-2 gap-4">
                <div 
                  className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                    selectedParty === 'A' 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedParty('A')}
                >
                  <div className="text-sm text-gray-600 mb-2">甲方</div>
                  <div className="text-sm font-medium">{contract?.partyA || '未提供主体名称'}</div>
                </div>
                
                <div 
                  className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                    selectedParty === 'B' 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedParty('B')}
                >
                  <div className="text-sm text-gray-600 mb-2">乙方</div>
                  <div className="text-sm font-medium">{contract?.partyB || '未提供主体名称'}</div>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowAnalysisModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleStartAnalysis}
                disabled={!selectedParty}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                开始审查
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 对话式审查面板 */}
      {showChatReview && contract && (
        <ChatReviewPanel
          contract={contract}
          onClose={() => setShowChatReview(false)}
        />
      )}
    </div>
  );
};
