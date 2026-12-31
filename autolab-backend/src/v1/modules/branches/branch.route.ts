import { Router } from "express";
import { requireAdmin } from "../../../middleware/requireAdmin";
import { branchController } from "./branch.controller";

export const branchRouter = Router();

branchRouter.get("/", branchController.getAllBranches);
branchRouter.get("/:id", branchController.getBranchById);
branchRouter.post("/", requireAdmin, branchController.createBranch);
branchRouter.patch("/:id", requireAdmin, branchController.updateBranch);
branchRouter.delete("/:id", requireAdmin, branchController.deleteBranch);
