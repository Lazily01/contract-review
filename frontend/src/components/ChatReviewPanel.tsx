import React, { useState, useEffect } from 'react';
import { CheckCircle, Circle, Loader } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface ChatReviewPanelProps {
  contract: any;
  onClose: () => void;
}

interface ProgressStep {
  step: string;
  message: string;
  status: 'pending' | 'loading' | 'completed';
}

export const ChatReviewPanel: React.FC<ChatReviewPanelProps> = ({ contract, onClose }) => {
  const [selectedParty, setSelectedParty] = useState<'A' | 'B' | ''>('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([
    { step: 'extract', message: '提取文本与结构信息', status: 'pending' },
    { step: 'identify', message: '识别合同主体与核心条款', status: 'pending' },
    { step: 'locate', message: '定位潜在风险条款', status: 'pending' },
    { step: 'grade', message: '风险分级与影响评估', status: 'pending' },
    { step: 'suggest', message: '生成条款修改建议', status: 'pending' },
    { step: 'report', message: '汇总输出审查报告', status: 'pending' }
  ]);
  const [markdownContent, setMarkdownContent] = useState('');
  const [riskDetails, setRiskDetails] = useState<Record<string, any>>({});
  const [reviewCompleted, setReviewCompleted] = useState(false);

const handleStartReview = async () => {
    if (!selectedParty) {
      alert('请选择立场');
      return;
    }

    const reviewStance = selectedParty === 'A' ? '甲方' : '乙方';
    setIsReviewing(true);
    setMarkdownContent(''); // 清空旧内容
    setReviewCompleted(false);

    try {
      const apiBaseUrl = `http://${window.location.hostname}:3001`;
      const url = `${apiBaseUrl}/api/contracts/${contract.id}/review/stream?reviewStance=${encodeURIComponent(reviewStance)}`;
      const eventSource = new EventSource(url);

      eventSource.onmessage = (event) => {
        if (event.data === '[DONE]') {
          eventSource.close();
          return;
        }

        try {
          const data = JSON.parse(event.data);

          // 1. 处理进度条 (type: 'progress')
          if (data.type === 'progress') {
            setProgressSteps(prev => prev.map(step => 
              step.step === data.step 
                ? { ...step, status: data.status }
                : step
            ));
          }

          // 2. 处理流式文字 (event: 'message')
          // 这是 AI 正在打字的过程，可能会包含错误的页码 (p15)
          if (data.event === 'message' && data.data?.content) {
            setMarkdownContent(prev => {
              const newContent = prev + data.data.content;
              // 简单的防脏数据截断
              if (newContent.includes('<risks-json')) {
                return newContent.split('<risks-json')[0];
              }
              return newContent;
            });
          }

          // 2.5. 【实时修正】处理页码修正事件 (event: 'page_correction')
          // 后端检测到完整风险条目后，立即发送修正指令
          if (data.event === 'page_correction' && data.data?.original && data.data?.corrected) {
            setMarkdownContent(prev => {
              // 将原始文本替换为修正后的文本
              const corrected = prev.replace(data.data.original, data.data.corrected);
              console.log('⚡ 实时页码修正:', data.data.original.match(/\[p(\d+)\]/)?.[1], '→', data.data.corrected.match(/\[p(\d+)\]/)?.[1]);
              return corrected;
            });
          }

          // 3. 【关键】处理完成事件 (event: 'message_completed')
          // 这是后端修正完页码后发来的“标准答案”
          if (data.event === 'message_completed') {
            const finalData = data.data;
            
            console.log('✅ 收到后端修正后的最终稿，执行全量替换...');
            
            // 动作 A: 强制覆盖 Markdown 内容
            // 此时屏幕上的 "(p15)" 会瞬间变成 "(p16)"
            if (finalData.content) {
              setMarkdownContent(finalData.content); 
            }

            // 动作 B: 保存风险详情
            if (finalData.risk_details) {
              setRiskDetails(finalData.risk_details);
            }

            // 动作 C: 结束流程
            setIsReviewing(false);
            setReviewCompleted(true);
            eventSource.close();
          }

        } catch (e) {
          console.error('解析SSE数据失败:', e);
        }
      };

      eventSource.onerror = (error) => {
        console.error('SSE连接错误:', error);
        // 只有在非正常关闭时才报错（有些后端实现会在结束时断开导致 onerror）
        if (!reviewCompleted) {
            // alert('连接中断'); // 可选：视体验决定是否弹窗
        }
        setIsReviewing(false);
        eventSource.close();
      };
    } catch (error) {
      console.error('启动审查失败:', error);
      alert('启动审查失败');
      setIsReviewing(false);
    }
  };

  const renderProgressIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'loading':
        return <Loader className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Circle className="w-5 h-5 text-gray-300" />;
    }
  };

  return (
    <div style={{ width: '700px' }} className="bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      {/* 头部 */}
      <div className="flex items-center justify-between p-6 border-b">
        <h2 className="text-xl font-semibold text-gray-900">AI 合同审查</h2>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto p-6">
          {!isReviewing && !reviewCompleted && (
            <div className="space-y-6">
              {/* 立场选择 */}
              <div className="bg-blue-50 rounded-lg p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">选择审查立场</h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => setSelectedParty('A')}
                      className={`p-4 border-2 rounded-lg text-center transition-colors ${
                        selectedParty === 'A'
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="font-medium">我是甲方</div>
                    </button>
                    <button
                      onClick={() => setSelectedParty('B')}
                      className={`p-4 border-2 rounded-lg text-center transition-colors ${
                        selectedParty === 'B'
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="font-medium">我是乙方</div>
                    </button>
                  </div>
                </div>
                <button
                  onClick={handleStartReview}
                  disabled={!selectedParty}
                  className="mt-6 w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  确认立场并开始审查
                </button>
              </div>
            </div>
          )}

          {isReviewing && (
            <div className="space-y-6">
              {/* 实时显示 Markdown 内容 */}
              {markdownContent && (
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="prose max-w-none">
                    <ReactMarkdown
                      components={{
                        h2: ({ children, ...props }: any) => {
                          const text = String(children);
                          let icon = '';
                          // 更精确的匹配：必须是标题格式，避免在正文中误判
                          if (/^##\s*高风险/.test(text)) {
                            icon = '🔴 ';
                          } else if (/^##\s*中风险/.test(text)) {
                            icon = '🟡 ';
                          } else if (/^##\s*低风险/.test(text)) {
                            icon = '🟢 ';
                          }
                          return <h2 {...props} className="text-lg font-semibold text-gray-900 mt-6 mb-3">{icon}{children}</h2>;
                        },
                        h3: ({ children, ...props }: any) => {
                          const text = String(children);
                          // 支持单页格式 "[p14]" 和跨页格式 "[p3-5]"
                          const match = text.match(/^(\d+)\.\s*(.+?)\s*\[p(\d+(?:-\d+)?)\]$/);
                          
                          if (match) {
                            const [, id, title, pageRange] = match;
                            const detail = riskDetails[id];
                            const isCrossPage = pageRange.includes('-');
                            
                            return (
                              <h3 {...props} className="text-base font-medium text-gray-900 mt-4 mb-2 flex items-center gap-2 flex-wrap">
                                <span>{id}. {title}</span>
                                {isCrossPage ? (
                                  // 跨页：显示两个页码按钮
                                  <>
                                    {pageRange.split('-').map((page, index) => (
                                      <button
                                        key={page}
                                        onClick={() => {
                                          if (detail) {
                                            console.log('=== 风险详情 ===');
                                            console.log('编号:', id);
                                            console.log('标题:', detail.title);
                                            console.log('等级:', detail.level);
                                            console.log(`第${page}页原文:`, detail.pageQuotes?.[index]?.quote || detail.quote);
                                            if (detail.explain) console.log('说明:', detail.explain);
                                            if (detail.modify) console.log('修改建议:', detail.modify);
                                            console.log('================');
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
                                        console.log('编号:', id);
                                        console.log('标题:', detail.title);
                                        console.log('等级:', detail.level);
                                        console.log('原文:', detail.quote);
                                        console.log('页码:', detail.page);
                                        if (detail.explain) console.log('说明:', detail.explain);
                                        if (detail.modify) console.log('修改建议:', detail.modify);
                                        console.log('================');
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
                          
                          return <h3 {...props}>{children}</h3>;
                        }
                      }}
                    >
                      {markdownContent}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          )}

          {reviewCompleted && (
            <div className="space-y-6">
              {/* 完成提示 */}
              <div className="bg-green-50 rounded-lg p-6 border border-green-200">
                <div className="flex items-center gap-3 text-green-700">
                  <CheckCircle className="w-6 h-6" />
                  <span className="font-medium">审查完成！</span>
                </div>
                <p className="text-sm text-green-600 mt-2">
                  已识别 {Object.keys(riskDetails).length} 个风险点
                </p>
              </div>

              {/* 审查结果 */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="prose max-w-none">
                  <ReactMarkdown
                    components={{
                      h2: ({ children, ...props }: any) => {
                        const text = String(children);
                        let icon = '';
                        if (text.includes('高风险')) {
                          icon = '🔴 ';
                        } else if (text.includes('中风险')) {
                          icon = '🟡 ';
                        } else if (text.includes('低风险')) {
                          icon = '🟢 ';
                        }
                        return <h2 {...props} className="text-lg font-semibold text-gray-900 mt-6 mb-3">{icon}{children}</h2>;
                      },
                      h3: ({ children, ...props }: any) => {
                        const text = String(children);
                        // 支持单页格式 "p14" 和跨页格式 "p3-5"
                        const match = text.match(/^(\d+)\.\s*(.+?)\s*·\s*p(\d+(?:-\d+)?)$/);
                        
                        if (match) {
                          const [, id, title, pageRange] = match;
                          const detail = riskDetails[id];
                          const isCrossPage = pageRange.includes('-');
                          
                          return (
                            <h3 {...props} className="text-base font-medium text-gray-900 mt-4 mb-2 flex items-center gap-2 flex-wrap">
                              <span>{id}. {title}</span>
                              {isCrossPage ? (
                                // 跨页：显示两个页码按钮
                                <>
                                  {pageRange.split('-').map((page, index) => (
                                    <button
                                      key={page}
                                      onClick={() => {
                                        if (detail) {
                                          console.log('=== 风险详情 ===');
                                          console.log('编号:', id);
                                          console.log('标题:', detail.title);
                                          console.log('等级:', detail.level);
                                          console.log(`第${page}页原文:`, detail.pageQuotes?.[index]?.quote || detail.quote);
                                          if (detail.explain) console.log('说明:', detail.explain);
                                          if (detail.modify) console.log('修改建议:', detail.modify);
                                          console.log('================');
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
                                      console.log('编号:', id);
                                      console.log('标题:', detail.title);
                                      console.log('等级:', detail.level);
                                      console.log('原文:', detail.quote);
                                      console.log('页码:', detail.page);
                                      if (detail.explain) console.log('说明:', detail.explain);
                                      if (detail.modify) console.log('修改建议:', detail.modify);
                                      console.log('================');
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
                        
                        return <h3 {...props}>{children}</h3>;
                      }
                    }}
                  >
                    {markdownContent}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );
};
