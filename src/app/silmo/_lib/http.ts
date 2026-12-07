/** JSON transport shared by guest policy requests and authenticated requests.
 * Never replay a write: registration, mail and token rotation are not idempotent.
 */
export async function requestJSON<T>(
  url: string,
  body?: unknown,
  method = "POST",
  token?: string,
  timeoutMs = 20000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      text = response.status === 204 ? "" : await response.text();
    } catch {
      // Network failures must not leak raw messages
      // into the account screen (including response-body failures).
      throw new Error(
        controller.signal.aborted
          ? "서버 연결이 지연되고 있습니다. 잠시 후 다시 시도해 주세요. 로그인 없이 학습은 계속할 수 있습니다."
          : "로그인 서버에 연결하지 못했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요. 학습 기록은 기기에 보관됩니다."
      );
    }
    let result;
    try {
      result = text ? JSON.parse(text) : undefined;
    } catch {
      /* A proxy may return HTML. */
    }
    if (!response.ok) {
      const message =
        typeof result?.error?.message === "string"
          ? result.error.message
          : response.status >= 500
          ? "계정 서버가 응답하지 않습니다. 잠시 후 다시 시도해 주세요. 학습은 계속 이용할 수 있습니다."
          : "요청을 처리하지 못했습니다. 입력 내용을 확인해 주세요.";
      throw Object.assign(new Error(message), {
        status: response.status,
        code:
          result?.error?.code === "MAIL_DELIVERY_FAILED"
            ? "MAIL_DELIVERY_FAILED"
            : undefined,
      });
    }
    if (response.status !== 204 && result === undefined)
      throw new Error(
        "서버 응답을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요."
      );
    return result as T;
  } finally {
    clearTimeout(timer);
  }
}
