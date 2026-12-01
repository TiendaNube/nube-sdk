/**
 * - `invalid_input`: malformed call, a path that leaves the app's proxy, or a
 *   missing or unknown `prefix`.
 * - `not_supported`: the app has no App Proxy on this store.
 * - `redirected`: the store redirected instead of reaching the proxy
 *   (password-protected store, another domain).
 * - `network_error`: no response, including the time limit.
 * - `bridge_error`: the command never reached a handler.
 */
export type AppProxyFailureCode =
	| "invalid_input"
	| "not_supported"
	| "redirected"
	| "network_error"
	| "bridge_error";

export type AppProxyFailure = {
	ok: false;
	code: AppProxyFailureCode;
	reason: string;
	/** Only on `bridge_error`. */
	error?: Error;
};

export type AppProxyMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Headers and body are plain strings because they cross the bridge as JSON.
 * The store forwards only `Content-Type` to the app.
 */
export type AppProxyRequestInit = {
	/**
	 * Which of the app's proxies to use. Required only when the app has more
	 * than one.
	 */
	prefix?: string;
	method?: AppProxyMethod;
	headers?: Record<string, string>;
	body?: string;
};

export type AppProxyResponse = {
	status: number;
	statusText: string;
	/** Lower-case names. */
	headers: Record<string, string>;
	body: string;
};

/** `ok: true` for any HTTP status: check `response.status`. */
export type AppProxyFetchResult =
	| { ok: true; response: AppProxyResponse }
	| AppProxyFailure;

/**
 * Requests to the app's own App Proxy, reached as `nube.api.getAppProxy()`.
 * The store signs them with the store and the logged-in customer
 * (`X-Linkedstore-HMAC-SHA256`), so the app's backend can trust who the
 * customer is.
 */
export type AppProxyCommands = {
	/**
	 * `path` is relative to the proxy: `/customer/login` goes to
	 * `/apps/{prefix}/customer/login` on the store. Never rejects.
	 *
	 * @example
	 * ```typescript
	 * const result = await nube.api.getAppProxy().fetch("/customer/login", {
	 *   method: "POST",
	 *   headers: { "Content-Type": "application/json" },
	 *   body: JSON.stringify({ points: 100 }),
	 * });
	 * if (result.ok && result.response.status === 200) {
	 *   const data = JSON.parse(result.response.body);
	 * }
	 * ```
	 */
	fetch(
		path: `/${string}`,
		init?: AppProxyRequestInit,
	): Promise<AppProxyFetchResult>;
};
