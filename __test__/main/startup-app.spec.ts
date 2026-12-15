import { EventEmitter } from "node:events";
import { setImmediate } from "node:timers/promises";
import type { FrameCreatedDetails } from "electron";
import { expect, it, vi } from "vitest";
import { onFrameCreated } from "@main/startup/app";

vi.mock("electron", () => ({ session: {} }));

it.each([
  ["https://mp.music.163.com/600948c936c13f4d09752e73/index/index.html?appBizName=pc_kefu", true],
  ["https://mp.music.163.com/other/index.html", false],
])("only shims window.parent for customer service: %s", async (url, support) => {
  const frame = Object.assign(new EventEmitter(), {
    url,
    isDestroyed: () => false,
    executeJavaScript: vi.fn(),
    parent: { url: "orpheus://orpheus/", executeJavaScript: vi.fn().mockResolvedValue([]) },
  });
  onFrameCreated(null, { frame } as unknown as FrameCreatedDetails);
  frame.emit("dom-ready");
  await setImmediate();

  expect(frame.executeJavaScript).toHaveBeenCalledWith(expect.stringContaining("window.channel"));
  expect(frame.executeJavaScript).toHaveBeenCalledTimes(support ? 2 : 1);
});
