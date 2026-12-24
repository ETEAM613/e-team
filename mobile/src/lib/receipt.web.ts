import { SITE } from "./api";

export async function openReceipt(_number: string, path: string) {
  window.open(SITE + path, "_blank");
}
