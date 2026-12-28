"use client";

import React from "react";
import Image from "next/image";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useStore } from "@/context/store-context";

export function CartSheet() {
  const {
    items,
    totalItems,
    totalPrice,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    clearCart,
    lang,
  } = useStore();

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent
        side="right"
        className="w-[92vw] sm:max-w-md p-0 flex flex-col gap-0 bg-white"
      >
        <SheetHeader className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-neutral-200">
          <SheetTitle className="flex items-center gap-2 text-base sm:text-lg font-bold text-neutral-900 pr-7">
            <ShoppingBag className="w-5 h-5 text-red-600" />
            <span>
              {lang === "bn" ? "আপনার শপিং ব্যাগ" : "Shopping Cart"} (
              {totalItems})
            </span>
          </SheetTitle>
          <SheetDescription className="text-xs text-neutral-500">
            {lang === "bn"
              ? "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি সুবিধা"
              : "Fast nationwide delivery & Cash on Delivery across Bangladesh"}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center mb-3">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <p className="text-base font-semibold text-neutral-800">
              {lang === "bn" ? "আপনার ব্যাগ খালি" : "Your cart is empty"}
            </p>
            <p className="text-xs text-neutral-500 mt-1 max-w-xs">
              {lang === "bn"
                ? "পছন্দের বাইক পার্টস বা এক্সেসরিজ যোগ করতে ব্রাউজ করুন।"
                : "Browse categories and add genuine motorcycle parts to your bag."}
            </p>
            <Button
              onClick={() => setIsCartOpen(false)}
              className="mt-5 bg-red-600 hover:bg-red-700 text-white rounded-xl px-6 cursor-pointer"
            >
              {lang === "bn" ? "শপিং শুরু করুন" : "Continue Shopping"}
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 overflow-y-auto px-5 py-3">
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item._id}
                    className="flex gap-3 p-3 rounded-xl border border-neutral-200 bg-neutral-50/50"
                  >
                    <div className="relative w-16 h-16 rounded-lg bg-white border border-neutral-200 shrink-0 overflow-hidden">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.title}
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs sm:text-sm font-semibold text-neutral-800 line-clamp-2 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-sm font-bold text-red-600 mt-1">
                        ৳{(item.price * item.quantity).toLocaleString("en-BD")}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item._id, item.quantity - 1)
                            }
                            className="w-6 h-6 flex items-center justify-center rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item._id, item.quantity + 1)
                            }
                            className="w-6 h-6 flex items-center justify-center rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item._id)}
                          className="p-1.5 text-neutral-400 hover:text-red-600 transition cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <SheetFooter className="p-5 border-t border-neutral-200 bg-neutral-50/70 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600 font-medium">
                  {lang === "bn" ? "সর্বমোট" : "Subtotal"}
                </span>
                <span className="text-lg font-black text-red-600">
                  ৳{totalPrice.toLocaleString("en-BD")}
                </span>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline"
                  onClick={clearCart}
                  className="rounded-xl border-neutral-300 cursor-pointer h-10"
                >
                  {lang === "bn" ? "ব্যাগ খালি করুন" : "Clear Bag"}
                </Button>
                <Button
                  onClick={() => {
                    toast.success(
                      lang === "bn"
                        ? "অর্ডার রিকোয়েস্ট গ্রহণ করা হয়েছে!"
                        : "Order checkout ready! Cash on Delivery available."
                    );
                    setIsCartOpen(false);
                  }}
                  className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer h-10"
                >
                  {lang === "bn" ? "অর্ডার করুন" : "Checkout"}
                </Button>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
