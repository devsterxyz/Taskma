import type { Request, Response } from "express";
import { oauthLogin } from "../services/auth.service.js";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../utils/token.utils.js";

const getFrontendUrl = () => {
  return (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
};

export const googleCallback = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.redirect(`${getFrontendUrl()}/?oauth=failed`);
    }

    const { accessToken, refreshToken, user } = await oauthLogin(req.user);

    // ✅ set tokens in HttpOnly cookies
    res.cookie("access_token", accessToken, ACCESS_TOKEN_COOKIE);
    res.cookie("refresh_token", refreshToken, REFRESH_TOKEN_COOKIE);

    // ✅ only pass safe user data in URL (no tokens!)
    const params = new URLSearchParams({
      user: JSON.stringify(user), // frontend stores this in localStorage
    });

    return res.redirect(`${getFrontendUrl()}/oauth-success?${params.toString()}`);
  } catch (error) {
    console.error("Google callback error:", error);
    return res.redirect(`${getFrontendUrl()}/?oauth=failed`);
  }
};