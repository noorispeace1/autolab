"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/admin-api";
import type { AdminReviewRecord } from "@/types/admin";

interface ReviewsManagementViewProps {
  onBack?: () => void;
}

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function ReviewsManagementView({ onBack }: ReviewsManagementViewProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | AdminReviewRecord["status"]
  >("ALL");

  // Local additions & deletions (until POST/DELETE review endpoints exist)
  const [localReviews, setLocalReviews] = useState<AdminReviewRecord[]>([]);
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});

  // Add Review Modal
  const [addOpen, setAddOpen] = useState(false);
  const [productTitle, setProductTitle] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");

  const reviewsQuery = useQuery({
    queryKey: ["admin", "reviews"],
    queryFn: () => adminApi.getReviews(),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", "all"],
    queryFn: () => adminApi.getProducts("all"),
  });

  const allReviews = useMemo(() => {
    return [...localReviews, ...(reviewsQuery.data ?? [])].filter(
      (r) => !deletedIds[r._id]
    );
  }, [localReviews, reviewsQuery.data, deletedIds]);

  const filteredReviews = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return allReviews.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (q) {
        const slug = toSlug(r.productTitle);
        return (
          r.productTitle.toLowerCase().includes(q) ||
          slug.includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allReviews, statusFilter, appliedSearch]);

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: AdminReviewRecord["status"];
    }) => adminApi.updateReviewStatus(id, status),
    onSuccess: (updated) => {
      toast.success(`Review marked as ${updated.status}`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update review");
    },
  });

  const handleToggleStatus = (r: AdminReviewRecord) => {
    const next: AdminReviewRecord["status"] =
      r.status === "APPROVED" ? "HIDDEN" : "APPROVED";
    if (r._id.startsWith("local-")) {
      setLocalReviews((prev) =>
        prev.map((x) => (x._id === r._id ? { ...x, status: next } : x))
      );
      toast.success(`Review marked as ${next}`);
      return;
    }
    statusMutation.mutate({ id: r._id, status: next });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productTitle.trim() || !reviewerName.trim() || !message.trim()) {
      toast.error("Please fill in Product, Reviewer Name, and Message");
      return;
    }
    const created: AdminReviewRecord = {
      _id: `local-${Date.now()}`,
      productTitle: productTitle.trim(),
      customerName: reviewerName.trim(),
      rating,
      comment: message.trim(),
      status: "APPROVED",
      createdAt: new Date().toISOString(),
    };
    setLocalReviews((prev) => [created, ...prev]);
    setAddOpen(false);
    setProductTitle("");
    setReviewerName("");
    setPhotoPreview("");
    setRating(5);
    setMessage("");
    toast.success("Review added successfully!");
  };

  return (
    <div className="space-y-4">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-slate-700 text-xs font-bold cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Dashboard</span>
        </button>
      ) : null}

      {/* Header */}
      <div className="px-1">
        <h2 className="text-xl sm:text-2xl font-black text-[#DC2626] tracking-tight flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-[#DC2626]" />
          <span>Reviews Management</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Approve, manage and add product reviews
        </p>
      </div>

      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-rose-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") setAppliedSearch(searchInput);
            }}
            placeholder="Filter by product slug..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs focus:outline-none focus:border-red-400"
          />
        </div>

        <button
          type="button"
          onClick={() => setAppliedSearch(searchInput)}
          className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold cursor-pointer transition"
        >
          Search
        </button>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(
              e.target.value as "ALL" | AdminReviewRecord["status"]
            )
          }
          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Status</option>
          <option value="APPROVED">Active</option>
          <option value="PENDING">Pending</option>
          <option value="HIDDEN">Hidden</option>
        </select>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20 cursor-pointer transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Review</span>
        </button>
      </section>

      {/* Reviews Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {reviewsQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No reviews found</p>
            <p className="text-xs text-slate-400">
              Try adjusting your filter or add a new product review.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[11px] font-bold text-slate-500">
                  <th className="py-3 pl-5 pr-3">Reviewer</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3">Rating</th>
                  <th className="py-3 px-3">Message</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredReviews.map((r) => {
                  const isApproved = r.status === "APPROVED";
                  return (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-rose-50 border border-rose-100 text-[#DC2626] font-extrabold text-xs flex items-center justify-center shrink-0">
                            {(r.customerName || "U")[0].toUpperCase()}
                          </span>
                          <span className="font-bold text-slate-900">
                            {r.customerName}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px]">
                          {toSlug(r.productTitle)}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-3.5 h-3.5 ${
                                n <= r.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-200"
                              }`}
                            />
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-slate-700 max-w-[260px] truncate">
                        {r.comment}
                      </td>

                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                            isApproved
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : r.status === "PENDING"
                                ? "bg-amber-50 border-amber-200 text-amber-700"
                                : "bg-slate-100 border-slate-200 text-slate-500"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {isApproved
                            ? "Active"
                            : r.status === "PENDING"
                              ? "Pending"
                              : "Hidden"}
                        </span>
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title={isApproved ? "Hide review" : "Approve review"}
                            onClick={() => handleToggleStatus(r)}
                            className="w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 flex items-center justify-center cursor-pointer"
                          >
                            {isApproved ? (
                              <XCircle className="w-4 h-4" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Delete review"
                            onClick={() => {
                              setDeletedIds((prev) => ({
                                ...prev,
                                [r._id]: true,
                              }));
                              toast.info("Review removed from view");
                            }}
                            className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#DC2626] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Review Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="text-base font-extrabold text-slate-900">
              Add Review
            </DialogTitle>
            <DialogDescription className="sr-only">
              Create a new product review
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateReview} className="space-y-4 text-xs pt-1">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Product <span className="text-[#DC2626]">*</span>
              </label>
              <select
                required
                value={productTitle}
                onChange={(e) => setProductTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-rose-200 bg-white text-xs text-slate-700"
              >
                <option value="">Search and select a product...</option>
                {(productsQuery.data ?? []).map((p) => (
                  <option key={p._id} value={p.title}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Reviewer Name <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Customer name"
                className="h-10 rounded-xl border-rose-200"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Reviewer Photo (Optional)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-28 rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/20 hover:bg-rose-50/50 flex flex-col items-center justify-center gap-1 cursor-pointer transition overflow-hidden"
              >
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoPreview}
                    alt="Reviewer"
                    className="h-full object-contain p-2"
                  />
                ) : (
                  <>
                    <UploadCloud className="w-5 h-5 text-[#DC2626]" />
                    <span className="font-bold text-[#DC2626]">
                      Click to upload
                    </span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Rating <span className="text-[#DC2626]">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 transition ${
                        n <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Review Message <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write the review message..."
                className="w-full rounded-xl border border-rose-200 px-3 py-2 text-xs resize-none focus:outline-none focus:border-red-400"
              />
            </div>

            <DialogFooter className="grid grid-cols-2 gap-2.5 pt-2 sm:space-x-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-10 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                + Create Review
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
