import React, { useState, useEffect } from 'react';
import { X, Save, RotateCcw, ChevronDown, ChevronRight, Sparkles, FileText, Shield, ClipboardList, Users, ChevronsUpDown, HelpCircle } from 'lucide-react';

interface PromptConfig {
  name: string;
  description: string;
  prompt?: string;
  systemPrompt?: string;
  userPrompt?: string;
  userPromptTemplate?: string;
}

interface PromptsData {
  [key: string]: PromptConfig;
}

interface PromptEditorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PromptEditor: React.FC<PromptEditorProps> = ({ isOpen, onClose }) => {
  const [prompts, setPrompts] = useState<PromptsData>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [changedKeys, setChangedKeys] = useState<Set<string>>(new Set());
  const [showHelpTip, setShowHelpTip] = useState(false);
  const [helpTipPosition, setHelpTipPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // 全局鼠标事件处理拖动
  useEffect(() => {
    if (!isDragging) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      setHelpTipPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    };
    
    const handleMouseUp = () => {
      setIsDragging(false);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  useEffect(() => {
    if (isOpen) {
      loadPrompts();
    }
  }, [isOpen]);

  const loadPrompts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/prompts');
      if (response.ok) {
        const data = await response.json();
        setPrompts(data);
        setChangedKeys(new Set());
      }
    } catch (error) {
      console.error('加载提示词配置失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 保存单个提示词
  const handleSaveOne = async (key: string) => {
    try {
      setSavingKey(key);
      const response = await fetch(`/api/prompts/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prompts[key]),
      });
      if (response.ok) {
        setChangedKeys(prev => {
          const newSet = new Set(prev);
          newSet.delete(key);
          return newSet;
        });
        alert('保存成功！');
      } else {
        throw new Error('保存失败');
      }
    } catch (error) {
      console.error('保存提示词配置失败:', error);
      alert('保存失败，请重试');
    } finally {
      setSavingKey(null);
    }
  };

  // 重置单个提示词为默认值
  const handleResetOne = async (key: string) => {
    if (!confirm(`确定要将"${prompts[key]?.name}"重置为默认值吗？`)) {
      return;
    }
    try {
      setSavingKey(key);
      const response = await fetch(`/api/prompts/${key}/reset`, {
        method: 'POST',
      });
      if (response.ok) {
        const data = await response.json();
        setPrompts(prev => ({
          ...prev,
          [key]: data.prompt,
        }));
        setChangedKeys(prev => {
          const newSet = new Set(prev);
          newSet.delete(key);
          return newSet;
        });
        alert('已重置为默认值');
      }
    } catch (error) {
      console.error('重置提示词配置失败:', error);
      alert('重置失败，请重试');
    } finally {
      setSavingKey(null);
    }
  };

  const updatePromptField = (key: string, field: string, value: string) => {
    setPrompts(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
    setChangedKeys(prev => new Set(prev).add(key));
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const getPromptFields = (config: PromptConfig): { field: string; label: string; value: string }[] => {
    const fields: { field: string; label: string; value: string }[] = [];
    
    if (config.prompt !== undefined) {
      fields.push({ field: 'prompt', label: '提示词', value: config.prompt });
    }
    if (config.systemPrompt !== undefined) {
      fields.push({ field: 'systemPrompt', label: 'System Prompt', value: config.systemPrompt });
    }
    if (config.userPrompt !== undefined) {
      fields.push({ field: 'userPrompt', label: 'User Prompt', value: config.userPrompt });
    }
    if (config.userPromptTemplate !== undefined) {
      fields.push({ field: 'userPromptTemplate', label: 'User Prompt 模板', value: config.userPromptTemplate });
    }
    
    return fields;
  };

  // 获取每个模块的图标和颜色
  const getModuleStyle = (key: string) => {
    const styles: Record<string, { icon: React.ReactNode; bgColor: string; iconColor: string; borderColor: string }> = {
      extractText: {
        icon: <FileText size={20} />,
        bgColor: 'bg-blue-50',
        iconColor: 'text-blue-600',
        borderColor: 'border-blue-200 hover:border-blue-300',
      },
      reviewRisks: {
        icon: <Shield size={20} />,
        bgColor: 'bg-orange-50',
        iconColor: 'text-orange-600',
        borderColor: 'border-orange-200 hover:border-orange-300',
      },
    };
    return styles[key] || {
      icon: <FileText size={20} />,
      bgColor: 'bg-gray-50',
      iconColor: 'text-gray-600',
      borderColor: 'border-gray-200',
    };
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-[920px] max-h-[85vh] flex flex-col overflow-hidden border border-gray-100">
        {/* 头部 - 白色背景 */}
        <div className="relative bg-white px-6 py-5 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                <Sparkles size={22} className="text-primary-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">AI 提示词配置</h2>
                <p className="text-sm text-gray-500 mt-0.5">自定义各功能模块的 AI 提示词</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const allKeys = Object.keys(prompts);
                  if (expandedKeys.length === allKeys.length) {
                    setExpandedKeys([]);
                  } else {
                    setExpandedKeys(allKeys);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                title={expandedKeys.length === Object.keys(prompts).length ? '收起全部' : '展开全部'}
              >
                <ChevronsUpDown size={16} />
                {expandedKeys.length === Object.keys(prompts).length ? '收起全部' : '展开全部'}
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
              >
                <X size={22} className="text-gray-500" />
              </button>
            </div>
          </div>
        </div>

        {/* 内容区域 */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3">
              <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
              <div className="text-gray-500 text-sm">加载配置中...</div>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(prompts).map(([key, config]) => {
                const style = getModuleStyle(key);
                return (
                  <div 
                    key={key} 
                    className={`border-2 ${style.borderColor} rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md transition-all duration-200`}
                  >
                    {/* 折叠头部 */}
                    <div className={`flex items-center justify-between px-4 py-3 ${style.bgColor}`}>
                      <button
                        onClick={() => toggleExpand(key)}
                        className="flex items-center gap-3 flex-1 group"
                      >
                        <div className={`w-9 h-9 rounded-lg ${style.bgColor} flex items-center justify-center ${style.iconColor} group-hover:scale-110 transition-transform`}>
                          {style.icon}
                        </div>
                        <div className="text-left flex-1">
                          <h3 className="font-semibold text-gray-800">{config.name}</h3>
                          <p className="text-xs text-gray-500 mt-0.5">{config.description}</p>
                        </div>
                        <div className={`w-6 h-6 rounded-full bg-white/80 flex items-center justify-center transition-transform ${expandedKeys.includes(key) ? 'rotate-180' : ''}`}>
                          <ChevronDown size={16} className="text-gray-500" />
                        </div>
                      </button>
                      <div className="flex items-center gap-2 ml-3">
                        {changedKeys.has(key) && (
                          <span className="text-xs text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full font-medium">已修改</span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetOne(key);
                          }}
                          disabled={savingKey === key}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors disabled:opacity-50 font-medium shadow-sm"
                          title="恢复默认"
                        >
                          <RotateCcw size={13} />
                          默认
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSaveOne(key);
                          }}
                          disabled={savingKey === key}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary-600 text-white hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50 font-medium shadow-sm"
                          title="保存"
                        >
                          <Save size={13} />
                          {savingKey === key ? '保存中...' : '保存'}
                        </button>
                      </div>
                    </div>

                    {/* 展开内容 */}
                    {expandedKeys.includes(key) && (
                      <div className="p-5 space-y-5 bg-white border-t border-gray-100">
                        {getPromptFields(config).map(({ field, label, value }) => (
                          <div key={field}>
                            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
                              {label}
                              {/* 在 User Prompt 模板标签旁边显示帮助图标 */}
                              {field === 'userPromptTemplate' && (
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setShowHelpTip(!showHelpTip);
                                    }}
                                    className="p-0.5 rounded hover:bg-gray-200 transition-colors"
                                  >
                                    <HelpCircle size={14} className="text-gray-400 hover:text-gray-600" />
                                  </button>
                                  {showHelpTip && (
                                    <>
                                      <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!isDragging) {
                                            setShowHelpTip(false);
                                            setHelpTipPosition({ x: 0, y: 0 });
                                          }
                                        }}
                                      />
                                      <div 
                                        className="fixed w-80 p-4 bg-gray-800 text-white text-sm rounded-xl shadow-2xl z-50 select-none"
                                        style={
                                          helpTipPosition.x === 0 && helpTipPosition.y === 0
                                            ? { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
                                            : { left: helpTipPosition.x, top: helpTipPosition.y, transform: 'none' }
                                        }
                                      >
                                        <div 
                                          className="flex items-center justify-between mb-3 cursor-move pb-2 border-b border-gray-700"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            const rect = e.currentTarget.parentElement?.getBoundingClientRect();
                                            if (rect) {
                                              setDragOffset({
                                                x: e.clientX - rect.left,
                                                y: e.clientY - rect.top
                                              });
                                              // 初始化位置
                                              if (helpTipPosition.x === 0 && helpTipPosition.y === 0) {
                                                setHelpTipPosition({
                                                  x: rect.left,
                                                  y: rect.top
                                                });
                                              }
                                              setIsDragging(true);
                                            }
                                          }}
                                        >
                                          <p className="font-semibold text-base">📌 模板变量说明</p>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setShowHelpTip(false);
                                              setHelpTipPosition({ x: 0, y: 0 });
                                            }}
                                            className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                                          >
                                            <X size={16} />
                                          </button>
                                        </div>
                                        <ul className="space-y-2 text-gray-300">
                                          <li><code className="text-yellow-300 bg-gray-700 px-1 rounded">{'{reviewStance}'}</code> - 审查立场（甲方/乙方）</li>
                                          <li><code className="text-yellow-300 bg-gray-700 px-1 rounded">{'{roleName}'}</code> - 当前角色名称</li>
                                          <li><code className="text-yellow-300 bg-gray-700 px-1 rounded">{'{roleDesc}'}</code> - 角色描述</li>
                                          <li><code className="text-yellow-300 bg-gray-700 px-1 rounded">{'{oppositeRole}'}</code> - 对方角色名称</li>
                                        </ul>
                                        <p className="mt-3 text-gray-400 text-xs">这些变量会在调用时自动替换为实际值</p>
                                        <p className="mt-1 text-gray-500 text-xs">💡 拖动标题栏可移动此窗口</p>
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}
                            </label>
                            <textarea
                              value={value}
                              onChange={(e) => updatePromptField(key, field, e.target.value)}
                              className="w-full h-44 px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-300 resize-y font-mono text-sm bg-gray-50/50 hover:bg-white transition-colors"
                              placeholder={`请输入${label}...`}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 底部按钮 */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-white">
          <div className="text-xs text-gray-400">
            💡 提示：修改后请点击对应模块的"保存"按钮保存更改
          </div>
          <div className="flex items-center gap-3">
            {changedKeys.size > 0 && (
              <span className="text-sm text-orange-600 bg-orange-50 px-3 py-1 rounded-full font-medium">
                ⚠️ 有 {changedKeys.size} 项未保存
              </span>
            )}
            <button
              onClick={onClose}
              className="px-5 py-2 text-gray-600 hover:bg-gray-100 border border-gray-200 rounded-xl transition-colors font-medium"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
