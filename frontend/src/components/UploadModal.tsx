import React, { useState } from 'react';
import { X, Upload as UploadIcon, Loader2 } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File, data: { title: string; description: string; contractNumber: string }) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose, onUpload }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const fileList = Array.from(e.dataTransfer.files);
      uploadFiles(fileList);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const fileList = Array.from(e.target.files);
      uploadFiles(fileList);
    }
  };

  const uploadFiles = async (fileList: File[]) => {
    setUploading(true);
    for (const file of fileList) {
      await onUpload(file, { title: '', description: '', contractNumber: '' });
    }
    setUploading(false);
    handleClose();
  };

  const handleSubmit = () => {
    if (!file) return;
    onUpload(file, { title: '', description: '', contractNumber: '' });
    handleClose();
  };

  const handleClose = () => {
    setFiles([]);
    setUploading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold">上传合同</h2>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-8">
          {uploading ? (
            <div className="border-2 border-dashed rounded-lg p-12 text-center border-primary-300 bg-primary-50">
              <Loader2 className="mx-auto mb-4 text-primary-500 animate-spin" size={64} />
              <p className="text-lg text-primary-700 mb-2 font-medium">
                正在上传并分析合同...
              </p>
              <p className="text-sm text-primary-500">
                AI 正在识别合同信息，请稍候
              </p>
            </div>
          ) : (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300'
              }`}
            >
              <UploadIcon className="mx-auto mb-4 text-gray-400" size={64} />
              <p className="text-lg text-gray-700 mb-3 font-medium">
                拖拽文件到此处，或点击选择文件
              </p>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.bmp,.gif"
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
                multiple
              />
              <label
                htmlFor="file-upload"
                className="inline-block px-6 py-3 bg-primary-600 text-white rounded-lg cursor-pointer hover:bg-primary-700 transition-colors text-base font-medium"
              >
                选择文件
              </label>
              <p className="text-sm text-gray-500 mt-4">支持 PDF、Word 文档、图片文件（可多选）</p>
              <p className="text-xs text-gray-400 mt-2">AI 将自动识别合同标题、编号等信息</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
