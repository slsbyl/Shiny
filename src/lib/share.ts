import { API_BASE_URL } from "@/lib/api";

/**
 * The link to paste in posts, stories, chats and ads. It opens the product page, and Facebook,
 * WhatsApp and Instagram show the product's photo, name and price in the preview.
 */
export const productShareUrl = (productId: string) => `${new URL(API_BASE_URL).origin}/share/product/${encodeURIComponent(productId)}`;

/** Copies text, falling back to the older copy command where the clipboard API is not allowed. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}

/** Uses the phone's share sheet when there is one, otherwise copies the link. */
export async function shareProduct(product: { _id: string; name: string }): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  const url = productShareUrl(product._id);
  if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: `${product.name} – Shiny`, url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  return (await copyText(url)) ? "copied" : "failed";
}
