import React, { useState } from 'react';
import { Search, FileText, Upload, Trash2, Settings } from 'lucide-react';
import { Contract } from '../types';
import { cn } from '../utils/cn';
import { PromptEditor } from './PromptEditor';

interface SidebarProps {
  contracts: Contract[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUpload: (files: FileList) => void;
  onDelete: (id: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  contracts,
  selectedId,
  onSelect,
  onUpload,
  onDelete,
  searchQuery,
  onSearchChange,
}) => {
  const [showPromptEditor, setShowPromptEditor] = useState(false);

  const filteredContracts = contracts.filter(
    (c) =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.contractNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-[400px] bg-gray-50 border-r border-gray-200 flex flex-col h-full">
      <div className="pt-6 px-6 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-4xl font-bold text-red-600">📄 AI合同审查</h1>
          <button
            onClick={() => setShowPromptEditor(true)}
            className="px-3 py-1 text-sm bg-orange-500 hover:bg-orange-600 text-white rounded-md transition-colors flex items-center gap-1"
            title="编辑AI提示词"
          >
            <Settings size={14} />
            编辑
          </button>
        </div>
      </div>
      
      <div className="pt-4 pb-4 px-4 border-b border-gray-200">
        <input
          type="file"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.bmp,.gif"
          onChange={(e) => e.target.files && onUpload(e.target.files)}
          className="hidden"
          id="sidebar-file-upload"
          multiple
        />
        <label
          htmlFor="sidebar-file-upload"
          className="w-full bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Upload size={18} />
          上传合同
        </label>
      </div>

      <div className="pt-4 pb-4 px-4 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="搜索合同或编号"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredContracts.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            {searchQuery ? '未找到匹配的合同' : '暂无合同'}
          </div>
        ) : (
          <div className="p-2">
            {filteredContracts.map((contract) => (
              <div
                key={contract.id}
                className={cn(
                  'p-3 mb-2 rounded-lg transition-colors group relative',
                  selectedId === contract.id
                    ? 'bg-primary-100 border border-primary-300'
                    : 'bg-white hover:bg-gray-100 border border-gray-200'
                )}
              >
                <div className="flex items-start gap-2" onClick={() => onSelect(contract.id)}>
                  <FileText size={18} className="text-primary-600 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm text-gray-900 truncate">
                      {contract.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-xs text-gray-500">
                        {contract.contractNumber}
                      </p>
                      {contract.contractType && (
                        <span className="px-2 py-0.5 text-xs rounded bg-blue-100 text-blue-700 whitespace-nowrap">
                          {contract.contractType}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`确定要删除"${contract.title}"吗？`)) {
                      onDelete(contract.id);
                    }
                  }}
                  className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-all"
                  title="删除"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 提示词编辑弹窗 */}
      <PromptEditor
        isOpen={showPromptEditor}
        onClose={() => setShowPromptEditor(false)}
      />
    </div>
  );
};
