import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { DocumentViewer } from './components/DocumentViewer';
import { ChatReviewPanel } from './components/ChatReviewPanel';
import { Contract } from './types';
import { contractAPI } from './services/api';

function App() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const selectedContract = contracts.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    loadContracts();
  }, []);

  const loadContracts = async () => {
    try {
      setLoading(true);
      const data = await contractAPI.getAll();
      setContracts(data);
      if (data.length > 0 && !selectedId) {
        setSelectedId(data[0].id);
      }
    } catch (error) {
      console.error('加载合同列表失败:', error);
      alert('加载合同列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (files: FileList) => {
    const fileArray = Array.from(files);
    for (const file of fileArray) {
      try {
        const newContract = await contractAPI.upload(file, { title: '', description: '', contractNumber: '' });
        setContracts((prev) => [newContract, ...prev]);
        setSelectedId(newContract.id);
      } catch (error) {
        console.error('上传失败:', error);
        alert(`文件 ${file.name} 上传失败`);
      }
    }
  };

  const handleDelete = async (id?: string) => {
    const contractId = id || selectedContract?.id;
    if (!contractId) return;
    
    const contract = contracts.find(c => c.id === contractId);
    if (!contract) return;

    try {
      await contractAPI.delete(contractId);
      setContracts((prev) => prev.filter((c) => c.id !== contractId));
      if (selectedId === contractId) {
        const remaining = contracts.filter(c => c.id !== contractId);
        setSelectedId(remaining[0]?.id || null);
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败，请重试');
    }
  };

  const handleEdit = async (id: string, data: Partial<Contract>) => {
    try {
      await contractAPI.update(id, data);
      setContracts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...data } : c))
      );
    } catch (error) {
      console.error('更新失败:', error);
      alert('更新失败，请重试');
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden">
      <Sidebar
        contracts={contracts}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onUpload={handleUpload}
        onDelete={handleDelete}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
      
      <DocumentViewer 
        contract={selectedContract} 
        onUpload={async (file) => {
          const fileList = new DataTransfer();
          fileList.items.add(file);
          await handleUpload(fileList.files);
        }}
        onClose={() => setSelectedId(null)}
      />
      
      {/* 对话式审查面板替换原来的 DetailPanel */}
      {selectedContract && (
        <ChatReviewPanel
          contract={selectedContract}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

export default App;
