import type { NextFunction, Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse";
import { branchService } from "./branch.service";
import {
  branchIdParamSchema,
  createBranchSchema,
  updateBranchSchema,
} from "./branch.validation";

async function createBranch(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = createBranchSchema.parse(req.body);
    const data = await branchService.createBranch(payload);
    sendResponse(res, {
      statusCode: 201,
      message: "Branch created successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function getAllBranches(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await branchService.getAllBranches();
    sendResponse(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getBranchById(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = branchIdParamSchema.parse(req.params);
    const data = await branchService.getBranchById(id);
    sendResponse(res, { data });
  } catch (err) {
    next(err);
  }
}

async function updateBranch(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = branchIdParamSchema.parse(req.params);
    const payload = updateBranchSchema.parse(req.body);
    const data = await branchService.updateBranch(id, payload);
    sendResponse(res, {
      message: "Branch updated successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteBranch(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = branchIdParamSchema.parse(req.params);
    const data = await branchService.deleteBranch(id);
    sendResponse(res, {
      message: "Branch deleted successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export const branchController = {
  createBranch,
  getAllBranches,
  getBranchById,
  updateBranch,
  deleteBranch,
};
