import { revokeBrowserPush, restoreBrowserPush } from "../../../notifications/browserPush";
import { unsupported } from "../unsupportedFeature";
import { client, request } from "../serverConnection";
import {
  clearMemberSession,
  storeMemberSession,
  isMemberRemembered,
  requireMemberId,
} from "../memberSession";
export async function accountRoutes({ path, route, method, body }) {
  if (route === "/device/token" && method === "POST") return request(route, { method, body });
  if (path === "/api/social/code" && method === "POST") {
    const { provider, token, code, redirectUri, state, rememberMe } = body ?? {};
    if (provider === "GOOGLE" && token)
      return storeMemberSession(await client.socialLogin({ provider, token }), rememberMe);
    if (["KAKAO", "NAVER"].includes(provider) && code && redirectUri && state)
      return storeMemberSession(
        await client.socialLogin({ provider, code, redirectUri, state }),
        rememberMe,
      );
    return unsupported(path);
  }
  if (path === "/api/signup" && method === "POST") return client.signup(body);
  if (path === "/api/login" && method === "POST") {
    const id = await client.login({ memberName: body.id, memberPassword: body.password });
    return storeMemberSession(id, body.rememberMe);
  }
  if (path === "/api/me" && method === "GET") {
    let profile;
    try {
      profile = await request("/users/me");
    } catch (error) {
      if ([400, 404].includes(error.status)) {
        clearMemberSession();
        window.dispatchEvent(new Event("routineslim:unauthorized"));
      }
      throw error;
    }
    restoreBrowserPush(profile.memberId).catch(() => {});
    return storeMemberSession(profile.memberId, isMemberRemembered());
  }
  if (path === "/api/logout" && method === "POST") {
    await revokeBrowserPush(requireMemberId(), (body) =>
      request("/device/token", { method: "POST", body }),
    );
    clearMemberSession();
    return null;
  }
  if (path === "/api/me" && method === "DELETE") {
    await revokeBrowserPush(requireMemberId(), (body) =>
      request("/device/token", { method: "POST", body }),
    );
    await request("/users/withdrawUser", { method: "DELETE" });
    clearMemberSession();
    return null;
  }
  if (path === "/api/v1/members/me") {
    if (method === "PUT") {
      const current = await request("/users/getMyInfo");
      await request("/users/updateMyInfo", {
        method: "PUT",
        body: {
          name: body.displayName ?? current.name,
          email: body.email ?? current.email,
          phone: body.phone ?? current.phone,
        },
      });
    } else if (method !== "GET") return unsupported(path);
    const profile = await request("/users/getMyInfo");
    return {
      ...profile,
      id: profile.memberName,
      displayName: profile.name,
      emailVerified: false,
      limitedProfile: true,
    };
  }
  if (path === "/api/v1/settings/notification-time") {
    const profile = await request("/users/getMyInfo");
    if (method === "GET") return { time: profile.notificationTime?.slice(0, 5) || "09:00" };
    if (method === "PUT") {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body?.time))
        throw new Error("알림 시간을 확인해주세요.");
      await request("/users/notification-settings", {
        method: "PUT",
        body: {
          defaultNotificationDays: profile.defaultNotificationDays,
          notificationTime: body.time + ":00",
        },
      });
      return { time: body.time };
    }
    return unsupported(path);
  }
  if (path.startsWith("/api/data/setting-")) {
    const name = path.slice("/api/data/setting-".length);
    if (!["budget", "reminder-days"].includes(name)) return unsupported(path);
    const profile = await request("/users/getMyInfo");
    if (method === "PUT") {
      const value = JSON.parse(body.json);
      if (name === "budget") {
        const amount = value === "" || value === null ? null : Number(value);
        if (amount !== null && (!Number.isSafeInteger(amount) || amount < 0 || amount > 2147483647))
          throw new Error("월 예산은 0~2,147,483,647원으로 입력해주세요.");
        await request("/users/monthly-budget", { method: "PUT", body: { monthlyBudget: amount } });
      } else {
        const days = Number(value);
        if (!Number.isInteger(days) || days < 0 || days > 30)
          throw new Error("알림 일수는 0~30일로 입력해주세요.");
        await request("/users/notification-settings", {
          method: "PUT",
          body: {
            defaultNotificationDays: days,
            notificationTime: profile.notificationTime || "09:00:00",
          },
        });
      }
      return { json: JSON.stringify(value) };
    }
    if (method !== "GET") return unsupported(path);
    return {
      json: JSON.stringify(
        name === "budget"
          ? profile.monthlyBudget == null
            ? ""
            : String(profile.monthlyBudget)
          : profile.defaultNotificationDays,
      ),
    };
  }
}
