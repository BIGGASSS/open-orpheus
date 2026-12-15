import { isNCMUrl } from "@main/util/url";
import { session, type FrameCreatedDetails, type WebContents } from "electron";

export function onWebContentCreated(e: unknown, wc: WebContents) {
  if (wc.session !== session.defaultSession) return; // Only enable for default session

  wc.on("frame-created", onFrameCreated);
}

const SUPPORT_APP = "https://mp.music.163.com/600948c936c13f4d09752e73/";
const EXPOSED_PROPERTIES = ["DESKTOP_SOURCE"];

export function onFrameCreated(e: unknown, details: FrameCreatedDetails) {
  const frame = details.frame;
  if (!frame) return;

  frame.on("dom-ready", () => {
    if (frame.isDestroyed() || !frame.parent) return;
    const url = new URL(frame.url);

    // We want only secure, trusted pages
    if (url.protocol === "https:" || isNCMUrl(url)) {
      // Some pages need this to be present even they don't use it
      void frame.executeJavaScript("window.channel = window.channel ?? {};");

      // Only customer service needs cross-origin DESKTOP_SOURCE. Other frames
      // rely on the real window.parent to verify postMessage senders.
      if (url.href.startsWith(SUPPORT_APP) && url.origin !== new URL(frame.parent.url).origin)
        void frame.parent
          ?.executeJavaScript(`${JSON.stringify(EXPOSED_PROPERTIES)}.map((v) => [v, window[v]]);`)
          .then(async (value) => {
            if (frame.isDestroyed() || !frame.url.startsWith(SUPPORT_APP)) return;
            const entries = (value as [string, unknown][]).filter((v) => v[1] !== undefined);
            await frame.executeJavaScript(
              `Object.defineProperty(window, "parent", { value: {...${JSON.stringify(Object.fromEntries(entries))}, postMessage: window.parent.postMessage.bind(window.parent)}, writable: false, configurable: false })`
            );
          })
          .catch(() =>
            LOGGER.warn(
              { frame: frame.frameTreeNodeId },
              "Failed to inject parent properties into frame"
            )
          );
    }
  });
}
