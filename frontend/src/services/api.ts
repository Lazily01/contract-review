import { Contract } from '../types';

const API_BASE = '/api';

export const contractAPI = {
  async getAll(): Promise<Contract[]> {
    const response = await fetch(`${API_BASE}/contracts`);
    if (!response.ok) throw new Error('获取合同列表失败');
    return response.json();
  },

  async getById(id: string): Promise<Contract> {
    const response = await fetch(`${API_BASE}/contracts/${id}`);
    if (!response.ok) throw new Error('获取合同详情失败');
    return response.json();
  },

  async upload(file: File, data: Partial<Contract>): Promise<Contract> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', data.title || '');
    formData.append('description', data.description || '');
    formData.append('contractNumber', data.contractNumber || '');

    const response = await fetch(`${API_BASE}/contracts/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) throw new Error('上传失败');
    const result = await response.json();
    return result.contract;
  },

  async update(id: string, data: Partial<Contract>): Promise<Contract> {
    const response = await fetch(`${API_BASE}/contracts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) throw new Error('更新失败');
    const result = await response.json();
    return result.contract;
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`${API_BASE}/contracts/${id}`, {
      method: 'DELETE',
    });

    if (!response.ok) throw new Error('删除失败');
  },

  getPreviewUrl(id: string): string {
    return `${API_BASE}/contracts/${id}/preview`;
  },

  getDownloadUrl(filePath: string): string {
    // 动态获取当前主机名（自动适配 localhost 或局域网 IP）
    const apiBaseUrl = `http://${window.location.hostname}:3001`;
    return `${apiBaseUrl}/uploads/${filePath}`;
  },

  async reviewContract(id: string, reviewStance: string): Promise<any> {
    const response = await fetch(`${API_BASE}/contracts/${id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewStance }),
    });

    if (!response.ok) throw new Error('审查失败');
    return response.json();
  },

  // 流式审查合同风险（类似 Coze 的 SSE 格式）
  reviewContractStream(
    id: string, 
    reviewStance: string, 
    onContent: (content: string) => void,
    onComplete: (fullContent: string, riskDetails: Record<string, any>) => void,
    onError: (error: string) => void
  ): () => void {
    const url = `${API_BASE}/contracts/${id}/review/stream?reviewStance=${encodeURIComponent(reviewStance)}`;
    const eventSource = new EventSource(url);
    
    // 监听 message 事件（逐字输出）
    eventSource.addEventListener('message', (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.event === 'message' && parsed.data?.content) {
          onContent(parsed.data.content);
        }
      } catch (e) {
        console.error('解析 message 事件失败:', e);
      }
    });
    
    // 监听 message_completed 事件（完成，包含风险映射）
    eventSource.addEventListener('message_completed', (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.event === 'message_completed' && parsed.data) {
          const { content, risk_details } = parsed.data;
          onComplete(content, risk_details || {});
        }
        eventSource.close();
      } catch (e) {
        console.error('解析 message_completed 事件失败:', e);
        eventSource.close();
      }
    });
    
    eventSource.onerror = (error) => {
      console.error('SSE连接错误:', error);
      onError('连接中断');
      eventSource.close();
    };
    
    // 返回取消函数
    return () => eventSource.close();
  },

  async generateSummary(id: string): Promise<any> {
    const response = await fetch(`${API_BASE}/contracts/${id}/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) throw new Error('生成摘要失败');
    return response.json();
  },

  async reviewEntities(id: string, userRole: string): Promise<any> {
    const response = await fetch(`${API_BASE}/contracts/${id}/entities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userRole }),
    });

    if (!response.ok) throw new Error('主体审查失败');
    return response.json();
  },
};
