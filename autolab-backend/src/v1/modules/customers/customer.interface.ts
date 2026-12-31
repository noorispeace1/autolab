export type CustomerType = "apps" | "website" | "wholesale" | "retail";

export interface ICustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  type: CustomerType;
  totalOrders: number;
  totalSpent: number;
  dueAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerDTO {
  name: string;
  email?: string;
  phone: string;
  address?: string;
  type?: CustomerType;
  dueAmount?: number;
}

export interface UpdateCustomerDTO {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  type?: CustomerType;
  dueAmount?: number;
}

export interface CustomerListQuery {
  type?: CustomerType;
  search?: string;
  page?: number;
  limit?: number;
}
