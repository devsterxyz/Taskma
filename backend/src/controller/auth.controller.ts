import type { Request, Response } from "express";
import { oauthLogin } from "../services/auth.service.js";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../utils/token.utils.js";
import crypto from "crypto";

const getFrontendUrl = () => {
  return (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
};

// temporary in-memory store for short-lived oauth tokens
export const tempTokenStore = new Map<string, { accessToken: string, refreshToken: string }>();

export const googleCallback = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.redirect(`${getFrontendUrl()}/?oauth=failed`);
    }

    const { accessToken, refreshToken, user } = await oauthLogin(req.user);

    // ✅ store tokens server-side with a short-lived random key
    const tempToken = crypto.randomBytes(32).toString("hex");
    tempTokenStore.set(tempToken, { accessToken, refreshToken });

    // ✅ auto-delete after 60 seconds
    setTimeout(() => tempTokenStore.delete(tempToken), 60 * 1000);

    const params = new URLSearchParams({
      token: tempToken,
      user: JSON.stringify(user),
    });

    return res.redirect(`${getFrontendUrl()}/oauth-success?${params.toString()}`);
  } catch (error) {
    console.error("Google callback error:", error);
    return res.redirect(`${getFrontendUrl()}/?oauth=failed`);
  }
};

// called by frontend to exchange temp token for HttpOnly cookies
export const exchangeToken = (req: Request, res: Response) => {
  const { token } = req.query;

  if (!token || typeof token !== "string") {
    return res.status(400).json({ message: "Missing token" });
  }

  const tokens = tempTokenStore.get(token);
  if (!tokens) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  tempTokenStore.delete(token); // ✅ one-time use, delete immediately

  return res
    .cookie("access_token", tokens.accessToken, ACCESS_TOKEN_COOKIE)
    .cookie("refresh_token", tokens.refreshToken, REFRESH_TOKEN_COOKIE)
    .json({ message: "Session established" });
};