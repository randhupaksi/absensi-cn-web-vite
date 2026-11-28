import { apiClient } from "@/services/api/client";
import { retryTransientRequest } from "@/services/api/transient-retry";
import { LoginSchema } from "@/lib/validations/login-schema";
import type { AuthSession } from "@/types/auth";
import { getUserErrorMessage } from "@/lib/user-error-message";
import axios from "axios";

export type AuthLoginResponse = AuthSession;

type ApiAuthSession = {
  access_token: string;
  user: AuthSession["user"];
};

type ChangePasswordPayload = {
  new_password: string;
};

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  code?: string;
  errors?: Record<string, string>;
};

export type LoginRateLimitKind = "throttled" | "busy" | "in_progress";

export class LoginRateLimitError extends Error {
  readonly kind: LoginRateLimitKind;
  readonly retryAfterSeconds: number;

  constructor(kind: LoginRateLimitKind, retryAfterSeconds: number) {
    super(
      kind === "throttled"
        ? "Terlalu banyak percobaan login."
        : kind === "in_progress"
          ? "Login untuk akun ini sedang diproses."
          : "Server sedang ramai menerima login.",
    );
    this.name = "LoginRateLimitError";
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class StudentUnitChoiceRequiredError extends Error {
  constructor() {
    super("Pilih unit sekolah untuk melanjutkan login.");
    this.name = "StudentUnitChoiceRequiredError";
  }
}

function getRetryAfterSeconds(error: unknown) {
  if (!axios.isAxiosError(error)) return 0;
  const value = Number(error.response?.headers?.["retry-after"]);
  return Number.isFinite(value) && value > 0 ? Math.ceil(value) : 0;
}

function getLoginRateLimitError(error: unknown) {
  if (!axios.isAxiosError<ApiEnvelope<unknown>>(error)) return null;
  const code = error.response?.data?.code;
  if (
    code !== "LOGIN_THROTTLED" &&
    code !== "LOGIN_LOCKED" &&
    code !== "LOGIN_IN_PROGRESS" &&
    code !== "SERVER_BUSY"
  ) return null;
  const retryAfterSeconds = getRetryAfterSeconds(error);
  return new LoginRateLimitError(
    code === "LOGIN_THROTTLED" || code === "LOGIN_LOCKED"
      ? "throttled"
      : code === "LOGIN_IN_PROGRESS"
        ? "in_progress"
        : "busy",
    retryAfterSeconds ||
      (code === "LOGIN_IN_PROGRESS" ? 1 : code === "LOGIN_LOCKED" ? 120 : 30),
  );
}

const AUTH_REQUEST_TIMEOUT = 20_000;
const AUTH_MAX_ATTEMPTS = 2;

export async function login(payload: LoginSchema) {
  try {
    const response = await retryTransientRequest(
      () =>
        apiClient.post<ApiEnvelope<ApiAuthSession>>("/auth/login", payload, {
          timeout: AUTH_REQUEST_TIMEOUT,
        }),
      AUTH_MAX_ATTEMPTS,
    );

    return {
      ...response.data,
      data: {
        accessToken: response.data.data.access_token,
        user: response.data.data.user,
      },
    };
  } catch (error) {
    const rateLimitError = getLoginRateLimitError(error);
    if (rateLimitError) throw rateLimitError;
    if (
      axios.isAxiosError<ApiEnvelope<unknown>>(error) &&
      error.response?.data?.code === "STUDENT_UNIT_CHOICE_REQUIRED"
    ) {
      throw new StudentUnitChoiceRequiredError();
    }
    throw new Error(
      getUserErrorMessage(
        error,
        payload.portal === "student" ? "student" : "login",
      ),
    );
  }
}

export async function changeInitialPassword(payload: ChangePasswordPayload) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<{ must_change_password: false }>
    >("/auth/change-password", payload, {
      timeout: AUTH_REQUEST_TIMEOUT,
    });
    return response.data.data;
  } catch (error) {
    throw new Error(getUserErrorMessage(error, "login"));
  }
}
