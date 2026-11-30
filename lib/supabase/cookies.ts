export const REMEMBER_COOKIE = "vv_remember";
export const SAVED_EMAIL_COOKIE = "vv_saved_email";
export const PERSISTENT_MAX_AGE = 60 * 60 * 24 * 400;

export type CookieOption = {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: "lax" | "strict" | "none" | boolean;
  secure?: boolean;
};

export function normalizeAuthCookieOptions(options: CookieOption | undefined, remember: boolean): CookieOption {
  const isDelete = options?.maxAge === 0;
  if (isDelete) {
    return { ...options, path: options?.path ?? "/", sameSite: options?.sameSite ?? "lax", maxAge: 0 };
  }
  if (remember) {
    return { ...options, path: options?.path ?? "/", sameSite: options?.sameSite ?? "lax", maxAge: PERSISTENT_MAX_AGE };
  }
  const rest = { ...options };
  delete rest.maxAge;
  delete rest.expires;
  return { ...rest, path: rest.path ?? "/", sameSite: rest.sameSite ?? "lax" };
}
