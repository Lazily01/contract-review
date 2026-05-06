export interface Contract {
  id: string;
  title: string;
  description: string;
  contractNumber: string;
  contractType?: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  fileType: string;
  uploadDate: string;
  status: string;
  partyA?: string;
  partyB?: string;
  amount?: string;
  signDate?: string;
  signers: Signer[];
}

export interface Signer {
  name: string;
  role: string;
  signedDate?: string;
  status: 'pending' | 'signed';
}
