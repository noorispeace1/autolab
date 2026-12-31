export interface IBranch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBranchDTO {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  managerName?: string;
  isActive?: boolean;
}

export interface UpdateBranchDTO {
  name?: string;
  code?: string;
  address?: string;
  phone?: string;
  managerName?: string;
  isActive?: boolean;
}
