import type { NextFunction, Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse";
import { customerService } from "./customer.service";
import {
  createCustomerSchema,
  customerIdParamSchema,
  customerQuerySchema,
  updateCustomerSchema,
} from "./customer.validation";

async function createCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = createCustomerSchema.parse(req.body);
    const data = await customerService.createCustomer(payload);
    sendResponse(res, {
      statusCode: 201,
      message: "Customer created successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function getAllCustomers(req: Request, res: Response, next: NextFunction) {
  try {
    const query = customerQuerySchema.parse(req.query);
    const result = await customerService.getAllCustomers(query);
    sendResponse(res, { data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

async function getCustomerById(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = customerIdParamSchema.parse(req.params);
    const data = await customerService.getCustomerById(id);
    sendResponse(res, { data });
  } catch (err) {
    next(err);
  }
}

async function updateCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = customerIdParamSchema.parse(req.params);
    const payload = updateCustomerSchema.parse(req.body);
    const data = await customerService.updateCustomer(id, payload);
    sendResponse(res, {
      message: "Customer updated successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = customerIdParamSchema.parse(req.params);
    const data = await customerService.deleteCustomer(id);
    sendResponse(res, {
      message: "Customer deleted successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export const customerController = {
  createCustomer,
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};
