
import { TrustlessWorkClient } from "@trustless-work/escrow-js";

export const trustlessWork = new TrustlessWorkClient({
  baseURL: process.env.TRUSTLESS_WORK_API_URL!,
  apiKey: process.env.TRUSTLESS_WORK_API_KEY!,
});
