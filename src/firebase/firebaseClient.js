import { firebaseConfig } from "./firebaseConfig.js";

const FIREBASE_SDK_VERSION = "13.5.0";
let appPromise;

export function connectFirebase() {
  if (!appPromise) {
    const sdkUrl = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`;
    appPromise = import(sdkUrl)
      .then(({ getApp, getApps, initializeApp }) =>
        getApps().length ? getApp() : initializeApp(firebaseConfig)
      )
      .catch((error) => {
        appPromise = null;
        throw error;
      });
  }
  return appPromise;
}
