import React, { useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ZoomIn, ZoomOut, Download, Printer, ChevronLeft, ChevronRight, Loader2, RotateCw } from 'lucide-react';
import { Contract } from '../types';
import { contractAPI } from '../services/api';
import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';

// 使用 cdnjs 作为备用，更稳定
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;


interface DocumentViewerProps {
  contract: Contract | null;
  onUpload?: (file: File) => void;
  onClose?: () => void;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({ contract, onUpload, onClose }) => {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [isImagePdf, setIsImagePdf] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [rotation, setRotation] = useState<number>(0);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (contract && ['.doc', '.docx'].includes(contract.fileType)) {
      fetch(contractAPI.getPreviewUrl(contract.id))
        .then((res) => res.json())
        .then((data) => setHtmlContent(data.html))
        .catch((err) => console.error('加载文档失败:', err));
    }
  }, [contract]);

  // 检测PDF是否为图片扫描件
  useEffect(() => {
    if (!contract || contract.fileType !== '.pdf') return;

    const timer = setTimeout(() => {
      const textLayers = document.querySelectorAll('.react-pdf__Page__textContent');
      if (textLayers.length === 0) {
        setIsImagePdf(true);
        console.warn('检测到图片PDF（无文本层），无法搜索');
        return;
      }

      // 检查文本层是否有内容
      let hasText = false;
      textLayers.forEach(layer => {
        const spans = layer.querySelectorAll('span');
        if (spans.length > 0) {
          hasText = true;
        }
      });

      if (!hasText) {
        setIsImagePdf(true);
        console.warn('检测到图片PDF（文本层为空），无法搜索');
      } else {
        setIsImagePdf(false);
        console.log('检测到文本PDF，支持搜索');
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [contract]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onUpload) {
      setUploading(true);
      const fileList = Array.from(e.dataTransfer.files);
      for (const file of fileList) {
        await onUpload(file);
      }
      setUploading(false);
    }
  };

  if (!contract) {
    return (
      <div 
        className="flex-1 flex items-center justify-center bg-gray-100"
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.bmp,.gif"
          onChange={async (e) => {
            if (e.target.files && e.target.files.length > 0 && onUpload) {
              setUploading(true);
              const fileList = Array.from(e.target.files);
              for (const file of fileList) {
                await onUpload(file);
              }
              setUploading(false);
            }
          }}
          className="hidden"
          multiple
        />
        <div 
          className={`max-w-2xl w-full mx-8 transition-all ${uploading ? '' : 'cursor-pointer hover:shadow-2xl hover:scale-[1.02]'} ${
            dragActive 
              ? 'border-4 border-dashed border-blue-400 bg-blue-50' 
              : 'border-3 border-blue-200 bg-white'
          } rounded-2xl p-12 shadow-xl transition-all duration-300`}
          onClick={() => !uploading && fileInputRef.current?.click()}
        >
          {uploading ? (
            <div className="text-center">
              <Loader2 className="mx-auto mb-6 text-blue-500 animate-spin" size={64} />
              <h2 className="text-2xl font-bold text-gray-800 mb-3">
                正在上传并分析合同...
              </h2>
              <p className="text-lg text-blue-600 mb-4">
                AI 正在识别合同信息，请稍候
              </p>
              <div className="flex items-center justify-center gap-2 text-gray-500">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <div className="mb-6 text-6xl animate-bounce">
                📄
              </div>
              
              <h2 className="text-3xl font-bold text-gray-800 mb-3 flex items-center justify-center gap-2">
                <span>AI 合同审查</span>
                <span className="text-2xl">✨</span>
              </h2>
              
              <p className="text-lg text-gray-600 mb-8 flex items-center justify-center gap-2">
                {dragActive ? (
                  <>
                    <span className="text-2xl">🎯</span>
                    <span>松开鼠标即可上传文件</span>
                  </>
                ) : (
                  <>
                    <span className="text-xl">🚀</span>
                    <span>让合同审查更高效无忧</span>
                  </>
                )}
              </p>
              
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-dashed border-blue-300 rounded-xl p-10 mb-6 hover:border-blue-400 transition-colors">
                <div className="flex items-center justify-center mb-4 text-5xl">
                  ☁️
                </div>
                <p className="text-blue-700 font-semibold text-lg mb-2 flex items-center justify-center gap-2">
                  <span>📎</span>
                  <span>将文件拖拽到这里，或点击上传</span>
                </p>
                <p className="text-gray-600 text-sm flex items-center justify-center gap-2">
                  <span>📋</span>
                  <span>支持 PDF、Word 文档和图片文件</span>
                </p>
                <p className="text-gray-500 text-xs mt-2">
                  可批量上传，单文件最大 150MB
                </p>
              </div>
              
              <div className="flex items-center justify-center gap-6 text-sm text-gray-500">
                <div className="flex items-center gap-1">
                  <span className="text-lg">⚡</span>
                  <span>智能识别</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-lg">🔍</span>
                  <span>风险分析</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-lg">💡</span>
                  <span>专业建议</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleZoomIn = () => setScale((s) => Math.min(s + 0.2, 3));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.2, 0.5));
  const handleDownload = () => {
    window.open(contractAPI.getDownloadUrl(contract.filePath), '_blank');
  };
  const handlePrint = () => window.print();

  return (
    <div className="flex-1 flex flex-col bg-gray-100">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="font-semibold text-gray-900">{contract.title}</h2>
          {isImagePdf && (
            <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-sm rounded-full flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              图片PDF，不支持搜索
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {contract.fileType === '.pdf' && (
            <>
              <button
                onClick={() => setPageNumber((p) => Math.max(p - 1, 1))}
                disabled={pageNumber <= 1}
                className="p-1 hover:bg-gray-100 rounded disabled:opacity-50"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-xs text-gray-600 mx-1">
                {pageNumber}/{numPages}
              </span>
              <button
                onClick={() => setPageNumber((p) => Math.min(p + 1, numPages))}
                disabled={pageNumber >= numPages}
                className="p-1 hover:bg-gray-100 rounded disabled:opacity-50"
              >
                <ChevronRight size={16} />
              </button>
              <div className="w-px h-5 bg-gray-300 mx-1" />
            </>
          )}
          
          <button onClick={handleZoomOut} className="p-2 hover:bg-gray-100 rounded">
            <ZoomOut size={18} />
          </button>
          <span className="text-sm text-gray-600 w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button onClick={handleZoomIn} className="p-2 hover:bg-gray-100 rounded">
            <ZoomIn size={18} />
          </button>
          
          {contract.fileType === '.pdf' && (
            <button 
              onClick={() => setRotation((r) => (r + 90) % 360)} 
              className="p-2 hover:bg-gray-100 rounded"
              title="旋转90°"
            >
              <RotateCw size={18} />
            </button>
          )}
          
          {onClose && (
            <>
              <div className="w-px h-6 bg-gray-300 mx-2" />
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded transition-colors"
                title="关闭文档"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 bg-gray-100">
        <div className="flex flex-col items-center gap-4 min-h-full">
          {/* 图片文件预览 */}
          {['.png', '.jpg', '.jpeg', '.bmp', '.gif'].includes(contract.fileType) ? (
            <div className="bg-white shadow-lg p-4 rounded-lg">
              <img 
                src={contractAPI.getDownloadUrl(contract.filePath)}
                alt={contract.title}
                style={{ transform: `scale(${scale})`, transformOrigin: 'top center', maxWidth: '100%' }}
                className="max-h-[80vh] object-contain"
              />
            </div>
          ) : contract.fileType === '.pdf' ? (
            <Document
              file={contractAPI.getPreviewUrl(contract.id)}
              onLoadSuccess={({ numPages }) => setNumPages(numPages)}
              onLoadError={(error) => console.error('PDF加载失败:', error)}
              loading={
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 size={40} className="animate-spin text-primary-600 mb-4" />
                  <p className="text-gray-500">正在加载 PDF...</p>
                </div>
              }
              error={
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="text-5xl mb-4">📄</div>
                  <p className="text-red-600 font-medium mb-2">PDF 加载失败</p>
                  <p className="text-gray-500 text-sm mb-4">请尝试刷新页面或重新上传文件</p>
                  <button 
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    刷新页面
                  </button>
                </div>
              }
            >
              {Array.from(new Array(numPages), (el, index) => (
                <div key={`page_${index + 1}`} className="shadow-lg mb-4">
                  <Page 
                    pageNumber={index + 1}
                    scale={scale}
                    renderTextLayer={true}
                    renderAnnotationLayer={false}
                    rotate={rotation}
                  />
                </div>
              ))}
            </Document>
          ) : (
            <div
              className="bg-white shadow-lg p-8 max-w-4xl w-full"
              style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

function FileText({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );
}
