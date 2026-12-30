export interface GoogleRuntime {
  maps: any;
}

declare global {
  interface Window {
    google?: GoogleRuntime;
    __domyGoogleMapsPromise?: Promise<GoogleRuntime>;
  }
}

const GOOGLE_MAPS_SCRIPT_ID = "domy-google-maps-script";
const GOOGLE_MAPS_TIMEOUT_MS = 20000;

function getApiKey(): string {
  return String(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ""
  ).trim();
}

function getExistingMapsScript(): HTMLScriptElement | null {
  const byId = document.getElementById(
    GOOGLE_MAPS_SCRIPT_ID
  ) as HTMLScriptElement | null;

  if (byId) {
    return byId;
  }

  return document.querySelector<HTMLScriptElement>(
    'script[src*="maps.googleapis.com/maps/api/js"]'
  );
}

export function loadGoogleMaps(): Promise<GoogleRuntime> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Google Maps can only be loaded in a browser.")
    );
  }

  if (window.google?.maps) {
    return Promise.resolve(window.google);
  }

  if (window.__domyGoogleMapsPromise) {
    return window.__domyGoogleMapsPromise;
  }

  const apiKey = getApiKey();

  if (!apiKey) {
    return Promise.reject(
      new Error(
        "Google Maps API key is missing. Configure VITE_GOOGLE_MAPS_API_KEY in the frontend environment."
      )
    );
  }

  window.__domyGoogleMapsPromise = new Promise<GoogleRuntime>(
    (resolve, reject) => {
      let settled = false;
      let timeoutId: ReturnType<typeof setTimeout>;

      let script = getExistingMapsScript();
      let createdScript = false;

      const cleanup = () => {
        clearTimeout(timeoutId);

        script?.removeEventListener("load", handleLoad);
        script?.removeEventListener("error", handleError);
      };

      const fail = (message: string) => {
        if (settled) {
          return;
        }

        settled = true;
        cleanup();

        if (window.__domyGoogleMapsPromise) {
          window.__domyGoogleMapsPromise = undefined;
        }

        if (createdScript && script?.parentNode) {
          script.parentNode.removeChild(script);
        }

        reject(new Error(message));
      };

      const handleLoad = () => {
        if (window.google?.maps) {
          if (settled) {
            return;
          }

          settled = true;
          cleanup();
          resolve(window.google);
          return;
        }

        fail(
          "The Google Maps script loaded, but the Maps JavaScript runtime is unavailable. Check the browser console for Google's API errors."
        );
      };

      const handleError = () => {
        fail(
          "Google Maps could not load. Check VITE_GOOGLE_MAPS_API_KEY, the Maps JavaScript API, billing, API restrictions, and browser network errors."
        );
      };

      timeoutId = setTimeout(() => {
        fail(
          "Google Maps timed out after 20 seconds. Check your network connection, API key restrictions, billing, and the browser console."
        );
      }, GOOGLE_MAPS_TIMEOUT_MS);

      if (script) {
        script.id = GOOGLE_MAPS_SCRIPT_ID;

        script.addEventListener("load", handleLoad, {
          once: true,
        });

        script.addEventListener("error", handleError, {
          once: true,
        });

        // Handle a script that completed before listeners were attached.
        if (window.google?.maps) {
          handleLoad();
        }

        return;
      }

      script = document.createElement("script");
      createdScript = true;

      script.id = GOOGLE_MAPS_SCRIPT_ID;
      script.async = true;
      script.defer = true;

      script.src =
        "https://maps.googleapis.com/maps/api/js" +
        `?key=${encodeURIComponent(apiKey)}` +
        "&libraries=places&v=weekly";

      script.addEventListener("load", handleLoad, {
        once: true,
      });

      script.addEventListener("error", handleError, {
        once: true,
      });

      document.head.appendChild(script);
    }
  );

  return window.__domyGoogleMapsPromise;
}
